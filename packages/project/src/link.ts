import { validate as validateShape } from '@polymorph/registry/shape'
import { paletteSchema, systemSchema, type Palette, type System } from '@polymorph/theme'

import { fromBase64Url, toBase64Url } from './base64'
import { checkScreen } from './check'
import { BLOCK_ORDER, jsonText, PALETTE_ORDER, SCREEN_ORDER, SYSTEM_ORDER } from './files'
import { assignScreenIds, idMaker, matchBlockIds } from './ids'
import type { Block, Fault, ProjectRegistry, Screen } from './model'
import { blockFile } from './names'
import { LIMITS, readableSize, sizeFault } from './safe'
import { BLOCK_SHAPE } from './shape'

/**
 * The payload of a Studio link: one theme (a system and a palette), or one screen with its
 * states, the blocks it places and, when it carries one, the theme it wears, after the link's `#`. A link is how an agent hands a
 * designer what it made: nothing is stored on a server, and the fragment never reaches one.
 *
 *   v1.<kind>.<the JSON, compressed with raw deflate, in URL-safe base64>
 *
 * Decoding checks everything: the payload's length (`LIMITS.link`), the size it inflates to, the
 * JSON, and the theme or the screen with the project's checker. A link carries no assets.
 */

export const LINK_VERSION = 1

/** How large a payload may inflate to, in bytes, so a small link cannot fill a page's memory. */
export const MAX_INFLATED = 1024 * 1024

export type LinkPayload =
  | { kind: 'theme'; system: System; palette: Palette }
  | {
      kind: 'screen'
      screen: Screen
      blocks: Block[]
      /** The system and palette the screen is drawn in, for a project that does not hold them. */
      theme?: { system: System; palette: Palette }
    }

type Linked = LinkPayload | { faults: Fault[] }

const fault = (path: string, message: string): { faults: Fault[] } => ({
  faults: [{ file: '', path, message }],
})

/** A stream that turns bytes into bytes: a `CompressionStream` or a `DecompressionStream`. */
interface ByteStream {
  readable: ReadableStream<Uint8Array>
  writable: WritableStream<BufferSource>
}

/** Bytes passed through a stream, or `null` once its output passes `limit` bytes. */
async function through(bytes: Uint8Array<ArrayBuffer>, stream: ByteStream, limit: number) {
  const writer = stream.writable.getWriter()
  void writer.write(bytes).catch(() => undefined)
  void writer.close().catch(() => undefined)
  const reader = stream.readable.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > limit) {
      await reader.cancel().catch(() => undefined)
      return null
    }
    chunks.push(value)
  }
  const out = new Uint8Array(new ArrayBuffer(total))
  let at = 0
  for (const chunk of chunks) {
    out.set(chunk, at)
    at += chunk.byteLength
  }
  return out
}

/**
 * The text after `#` for a payload, or why it cannot be one: a payload that compresses to more
 * than `LIMITS.link` is too large for a link, and goes in a project file instead.
 */
export async function encodeLink(
  payload: LinkPayload,
): Promise<{ text: string } | { fault: string }> {
  const theme = (pair: { system: System; palette: Palette }) =>
    `{"system":${jsonText(pair.system, SYSTEM_ORDER).trim()},"palette":${jsonText(pair.palette, PALETTE_ORDER).trim()}}`
  const document =
    payload.kind === 'theme'
      ? theme(payload)
      : `{"screen":${jsonText(payload.screen, SCREEN_ORDER).trim()},"blocks":[${payload.blocks.map((block) => jsonText(block, BLOCK_ORDER).trim()).join(',')}]${payload.theme === undefined ? '' : `,"theme":${theme(payload.theme)}`}}`
  const compact = JSON.stringify(JSON.parse(document))
  const deflated = await through(
    new TextEncoder().encode(compact),
    new CompressionStream('deflate-raw'),
    Infinity,
  )
  const text = `v${LINK_VERSION}.${payload.kind}.${toBase64Url(deflated ?? new Uint8Array())}`
  const size = sizeFault('link', text.length)
  return size === null ? { text } : { fault: `${size} — save the project as a file to share this` }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * The theme or screen a link's text carries, checked, or the faults that keep it from opening.
 * A leading `#` is allowed. A screen or block the link carries without ids is given new ones.
 */
export async function decodeLink(input: string, registry: ProjectRegistry): Promise<Linked> {
  const text = input.startsWith('#') ? input.slice(1) : input
  const size = sizeFault('link', text.length)
  if (size !== null) return fault('$', size)
  const match = /^v(\d+)\.([a-z]+)\.([A-Za-z0-9_-]*)$/.exec(text)
  if (match === null)
    return fault('$', 'this is not a Studio link’s payload — it reads `v1.<kind>.<data>`')
  const [, version = '', kind = '', data = ''] = match
  if (Number(version) !== LINK_VERSION) {
    return fault(
      '$',
      Number(version) > LINK_VERSION
        ? `the link is of version ${version}, which a newer Polymorph makes — open it with a newer Studio`
        : `no version of Polymorph makes links of version ${version}`,
    )
  }
  if (kind !== 'theme' && kind !== 'screen') {
    return fault('$', `a link carries a \`theme\` or a \`screen\`, and this one a \`${kind}\``)
  }
  const deflated = fromBase64Url(data)
  if (deflated === null) return fault('$', 'the link’s data is not URL-safe base64')
  let inflated: Uint8Array | null
  try {
    inflated = await through(deflated, new DecompressionStream('deflate-raw'), MAX_INFLATED)
  } catch {
    return fault('$', 'the link’s data is not compressed as a link’s is')
  }
  if (inflated === null) {
    return fault('$', `the link’s data inflates to more than ${readableSize(MAX_INFLATED)}`)
  }
  let document: unknown
  try {
    document = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(inflated))
  } catch {
    return fault('$', 'the link’s data is not JSON')
  }
  if (!isRecord(document)) return fault('$', 'the link’s data is an object')

  if (kind === 'theme') {
    const extra = Object.keys(document).filter((key) => key !== 'system' && key !== 'palette')
    if (extra.length > 0)
      return fault(`$.${extra[0]}`, 'a theme link holds `system` and `palette`, and nothing else')
    const theme = readTheme(document, '$')
    return 'faults' in theme ? theme : { kind: 'theme', ...theme }
  }

  const extra = Object.keys(document).filter(
    (key) => key !== 'screen' && key !== 'blocks' && key !== 'theme',
  )
  if (extra.length > 0) {
    return fault(
      `$.${extra[0]}`,
      'a screen link holds `screen`, `blocks` and `theme`, and nothing else',
    )
  }
  let theme: { system: System; palette: Palette } | undefined
  if (document['theme'] !== undefined) {
    const carried = document['theme']
    if (!isRecord(carried))
      return fault('$.theme', 'a theme is an object of `system` and `palette`')
    const extraTheme = Object.keys(carried).filter((key) => key !== 'system' && key !== 'palette')
    if (extraTheme.length > 0) {
      return fault(
        `$.theme.${extraTheme[0]}`,
        'a theme holds `system` and `palette`, and nothing else',
      )
    }
    const read = readTheme(carried, '$.theme')
    if ('faults' in read) return read
    theme = read
  }
  const listed = document['blocks'] ?? []
  if (!Array.isArray(listed)) return fault('$.blocks', 'expected a list of blocks')
  const make = idMaker(new Set())
  const blocks: Block[] = []
  const faults: Fault[] = []
  listed.forEach((raw, index) => {
    if (!isRecord(raw) || !isRecord(raw['root'])) {
      faults.push({
        file: '',
        path: `$.blocks[${index}]`,
        message: 'a block is an object with a `root`',
      })
      return
    }
    const block = matchBlockIds(undefined, raw as unknown as Block)
    const shaped = validateShape(BLOCK_SHAPE, block, `$.blocks[${index}]`)
    if (shaped.length > 0) {
      faults.push(
        ...shaped.map((line) => {
          const split = line.indexOf(': ')
          return { file: '', path: line.slice(0, split), message: line.slice(split + 2) }
        }),
      )
      return
    }
    blocks.push(block)
  })
  const raw = document['screen']
  if (!isRecord(raw) || !isRecord(raw['root'])) {
    return {
      faults: [
        ...faults,
        { file: '', path: '$.screen', message: 'a screen link holds a screen spec' },
      ],
    }
  }
  if (faults.length > 0) return { faults }
  const screen = assignScreenIds(raw as unknown as Screen, make)
  const checked = checkScreen(screen, registry, {
    blocks: Object.fromEntries(blocks.map((block) => [block.id, block])),
    assets: {},
  })
  if ('faults' in checked) {
    // The checker names a screen's or a block's file; a link names where it is in the payload.
    const at = new Map(blocks.map((block, index) => [blockFile(block), `$.blocks[${index}]`]))
    return {
      faults: checked.faults.map((fault) => ({
        ...fault,
        file: '',
        path: `${at.get(fault.file) ?? '$.screen'}${fault.path.slice(1)}`,
      })),
    }
  }
  return {
    kind: 'screen',
    screen: checked.screen,
    blocks,
    ...(theme === undefined ? {} : { theme }),
  }
}

/** A system and a palette read with the theme's schemas, or their faults at `at`. */
function readTheme(
  document: Record<string, unknown>,
  at: string,
): { system: System; palette: Palette } | { faults: Fault[] } {
  const system = systemSchema.safeParse(document['system'])
  const palette = paletteSchema.safeParse(document['palette'])
  const faults: Fault[] = []
  const add = (
    issues: readonly { path: readonly PropertyKey[]; message: string }[],
    where: string,
  ) =>
    faults.push(
      ...issues.map((issue) => ({
        file: '',
        path: [
          where,
          ...issue.path.map((key) => (typeof key === 'number' ? `[${key}]` : `.${String(key)}`)),
        ].join(''),
        message: issue.message,
      })),
    )
  if (!system.success) add(system.error.issues, `${at}.system`)
  if (!palette.success) add(palette.error.issues, `${at}.palette`)
  if (!system.success || !palette.success) return { faults }
  return { system: system.data, palette: palette.data }
}

/** The limit a link's payload is held to, for a page to say before it encodes. */
export const LINK_LIMIT = LIMITS.link
