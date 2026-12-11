/**
 * The metrics a fallback face is matched to, read from a font file: a TrueType or OpenType file
 * (`sfnt`), or a WOFF2 file once its table stream is decompressed. Nothing in the published
 * packages reads a font file: `scripts/font-metrics.mjs` writes `font-metrics.gen.ts` with this
 * module, and the font metrics law re-reads each file with it. It touches no DOM and imports no
 * Node module, so the caller hands it the Brotli decompressor WOFF2 needs.
 */

import type { FontMetrics } from './seeds'

/**
 * How often each character occurs in English text, out of 1. The letters are the usual corpus
 * frequencies, scaled so the space, about one character in six, takes the rest.
 */
const LETTER_SHARE: Readonly<Record<string, number>> = {
  e: 12.7,
  t: 9.06,
  a: 8.17,
  o: 7.51,
  i: 6.97,
  n: 6.75,
  s: 6.33,
  h: 6.09,
  r: 5.99,
  d: 4.25,
  l: 4.03,
  c: 2.78,
  u: 2.76,
  m: 2.41,
  w: 2.36,
  f: 2.23,
  g: 2.02,
  y: 1.97,
  p: 1.93,
  b: 1.29,
  v: 0.98,
  k: 0.77,
  j: 0.15,
  x: 0.15,
  q: 0.1,
  z: 0.07,
}
const SPACE_SHARE = 0.18

/** Each character and its weight in the mean advance. */
export const WIDTH_WEIGHTS: ReadonlyMap<string, number> = (() => {
  const letters = Object.values(LETTER_SHARE).reduce((sum, share) => sum + share, 0)
  const weights = new Map<string, number>([[' ', SPACE_SHARE]])
  for (const [letter, share] of Object.entries(LETTER_SHARE)) {
    weights.set(letter, ((1 - SPACE_SHARE) * share) / letters)
  }
  return weights
})()

/** The 63 tags a WOFF2 table directory names by index. */
const WOFF2_TAGS = [
  'cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca',
  'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea',
  'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL',
  'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar',
  'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat',
  'Gloc', 'Feat', 'Sill',
] // prettier-ignore

interface Table {
  readonly view: DataView
  /** Whether WOFF2 stored the table transformed. Of the tables read, only `hmtx` can be. */
  readonly transformed: boolean
}

const tagOf = (view: DataView, at: number): string =>
  String.fromCharCode(
    view.getUint8(at),
    view.getUint8(at + 1),
    view.getUint8(at + 2),
    view.getUint8(at + 3),
  )

const viewOf = (bytes: Uint8Array, offset = 0, length = bytes.length - offset): DataView =>
  new DataView(bytes.buffer, bytes.byteOffset + offset, length)

/** The tables of an `sfnt` file (TrueType or OpenType outlines). */
function sfntTables(bytes: Uint8Array): Map<string, Table> {
  const view = viewOf(bytes)
  const count = view.getUint16(4)
  const tables = new Map<string, Table>()
  for (let i = 0; i < count; i++) {
    const record = 12 + i * 16
    tables.set(tagOf(view, record), {
      view: viewOf(bytes, view.getUint32(record + 8), view.getUint32(record + 12)),
      transformed: false,
    })
  }
  return tables
}

/** The tables of a WOFF2 file, its stream decompressed by `decompress`. */
function woff2Tables(
  bytes: Uint8Array,
  decompress: (compressed: Uint8Array) => Uint8Array,
): Map<string, Table> {
  const view = viewOf(bytes)
  if (view.getUint32(4) === 0x74746366) throw new Error('font file: a WOFF2 collection is not read')
  const count = view.getUint16(12)
  const compressedLength = view.getUint32(20)
  let at = 48
  const base128 = (): number => {
    let value = 0
    for (let i = 0; i < 5; i++) {
      const byte = view.getUint8(at++)
      value = value * 128 + (byte & 0x7f)
      if ((byte & 0x80) === 0) return value
    }
    throw new Error('font file: a WOFF2 length runs past five bytes')
  }
  const entries: { tag: string; length: number; transformed: boolean }[] = []
  for (let i = 0; i < count; i++) {
    const flags = view.getUint8(at++)
    const index = flags & 0x3f
    let tag: string
    if (index === 63) {
      tag = tagOf(view, at)
      at += 4
    } else {
      tag = WOFF2_TAGS[index] ?? `#${index}`
    }
    const version = flags >> 6
    const original = base128()
    // `glyf` and `loca` are transformed at version 0; every other table at a version above 0.
    const transformed = tag === 'glyf' || tag === 'loca' ? version === 0 : version !== 0
    const length = transformed ? base128() : original
    entries.push({ tag, length, transformed })
  }
  const stream = decompress(bytes.subarray(at, at + compressedLength))
  const tables = new Map<string, Table>()
  let offset = 0
  for (const { tag, length, transformed } of entries) {
    tables.set(tag, { view: viewOf(stream, offset, length), transformed })
    offset += length
  }
  return tables
}

/** The glyph each character maps to, from a Unicode subtable of `cmap` (format 4 or 12). */
function glyphFinder(cmap: DataView): (code: number) => number {
  const count = cmap.getUint16(2)
  let best: { offset: number; format: number } | undefined
  for (let i = 0; i < count; i++) {
    const record = 4 + i * 8
    const platform = cmap.getUint16(record)
    const encoding = cmap.getUint16(record + 2)
    const offset = cmap.getUint32(record + 4)
    const format = cmap.getUint16(offset)
    const unicode = platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10))
    if (!unicode || (format !== 4 && format !== 12)) continue
    if (best === undefined || format > best.format) best = { offset, format }
  }
  if (best === undefined) throw new Error('font file: no Unicode cmap subtable')
  const { offset, format } = best
  if (format === 12) {
    const groups = cmap.getUint32(offset + 12)
    return (code) => {
      for (let i = 0; i < groups; i++) {
        const group = offset + 16 + i * 12
        const start = cmap.getUint32(group)
        if (code >= start && code <= cmap.getUint32(group + 4)) {
          return cmap.getUint32(group + 8) + code - start
        }
      }
      return 0
    }
  }
  const segments = cmap.getUint16(offset + 6) / 2
  const ends = offset + 14
  const starts = ends + segments * 2 + 2
  const deltas = starts + segments * 2
  const ranges = deltas + segments * 2
  return (code) => {
    for (let i = 0; i < segments; i++) {
      if (code > cmap.getUint16(ends + i * 2)) continue
      const start = cmap.getUint16(starts + i * 2)
      if (code < start) return 0
      const delta = cmap.getInt16(deltas + i * 2)
      const range = cmap.getUint16(ranges + i * 2)
      if (range === 0) return (code + delta) & 0xffff
      const glyph = cmap.getUint16(ranges + i * 2 + range + (code - start) * 2)
      return glyph === 0 ? 0 : (glyph + delta) & 0xffff
    }
    return 0
  }
}

/**
 * Reads a font file's metrics. `bytes` is a TrueType, OpenType or WOFF2 file; a WOFF2 file
 * needs `decompress`, which takes its Brotli stream and returns the tables.
 */
export function readFontFile(
  bytes: Uint8Array,
  decompress?: (compressed: Uint8Array) => Uint8Array,
): FontMetrics {
  const signature = viewOf(bytes).getUint32(0)
  let tables: Map<string, Table>
  if (signature === 0x774f4632) {
    if (decompress === undefined) throw new Error('font file: a WOFF2 file needs `decompress`')
    tables = woff2Tables(bytes, decompress)
  } else {
    tables = sfntTables(bytes)
  }
  const table = (tag: string): Table => {
    const found = tables.get(tag)
    if (found === undefined) throw new Error(`font file: no ${tag} table`)
    return found
  }

  const head = table('head').view
  const hhea = table('hhea').view
  const hmtx = table('hmtx')
  const unitsPerEm = head.getUint16(18)

  const metricsCount = hhea.getUint16(34)
  // A transformed `hmtx` starts with a byte of flags before the advances.
  const advancesAt = hmtx.transformed ? 1 : 0
  const step = hmtx.transformed ? 2 : 4
  const advance = (glyph: number): number =>
    hmtx.view.getUint16(advancesAt + Math.min(glyph, metricsCount - 1) * step)
  const glyphOf = glyphFinder(table('cmap').view)
  let xWidthAvg = 0
  for (const [character, weight] of WIDTH_WEIGHTS) {
    xWidthAvg += advance(glyphOf(character.codePointAt(0) ?? 0)) * weight
  }

  return {
    unitsPerEm,
    ascent: hhea.getInt16(4),
    descent: hhea.getInt16(6),
    lineGap: hhea.getInt16(8),
    xWidthAvg: Math.round(xWidthAvg),
  }
}
