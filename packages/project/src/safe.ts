/**
 * What comes into a project from outside: the size each kind of file may have, what a file's
 * bytes say it is, and SVG with everything that can run, fetch or link taken out.
 *
 * Nothing opened is trusted. A project file, a folder, a link and an agent's operation all reach
 * a page that shows them, so an SVG icon must not carry a script or load a URL, and a file must
 * not be large enough to stall the page. The parser here is a small tokenizer of this module's
 * own: the core runs in a worker and in Node, where there is no DOM to parse with.
 */

const KB = 1024
const MB = 1024 * KB

/** The largest size of each thing that comes in, in bytes. */
export const LIMITS = {
  font: 2 * MB,
  image: 5 * MB,
  icon: 64 * KB,
  /** A single project file (`<name>.polymorph`), and a folder's files together. */
  project: 50 * MB,
  /** The text after `#` in a Studio link. */
  link: 32 * KB,
} as const

export type Limited = keyof typeof LIMITS

const WHAT: Record<Limited, string> = {
  font: 'a font',
  image: 'an image',
  icon: 'an icon',
  project: 'a project',
  link: 'a link’s payload',
}

/** A size in the unit a person reads: `64 KB`, `2 MB`. */
export function readableSize(bytes: number): string {
  if (bytes >= MB) return `${Math.round((bytes / MB) * 10) / 10} MB`
  if (bytes >= KB) return `${Math.round((bytes / KB) * 10) / 10} KB`
  return `${bytes} bytes`
}

/** Why a size is over its limit, naming the limit, or `null` when it is within it. */
export function sizeFault(kind: Limited, size: number): string | null {
  const limit = LIMITS[kind]
  if (size <= limit) return null
  // A size that rounds to the limit is given in bytes too, so the two never read the same.
  const said = readableSize(size)
  const exact = said === readableSize(limit) ? `${said} (${size} bytes)` : said
  return `${WHAT[kind]} may be at most ${readableSize(limit)}, and this one is ${exact}`
}

/* -------------------------------------------------------------------------- */
/* What a file is                                                             */
/* -------------------------------------------------------------------------- */

/** The file types a project's assets may be. */
export type FileType =
  'woff2' | 'woff' | 'ttf' | 'otf' | 'png' | 'jpeg' | 'gif' | 'webp' | 'avif' | 'svg'

/** The extensions each kind of asset may have, and the file type each extension is. */
export const EXTENSIONS: Record<'font' | 'icon' | 'image', Record<string, FileType>> = {
  font: { woff2: 'woff2', woff: 'woff', ttf: 'ttf', otf: 'otf' },
  icon: { svg: 'svg' },
  image: {
    png: 'png',
    jpg: 'jpeg',
    jpeg: 'jpeg',
    gif: 'gif',
    webp: 'webp',
    avif: 'avif',
    svg: 'svg',
  },
}

const startsWith = (bytes: Uint8Array, at: number, text: string): boolean =>
  bytes.length >= at + text.length &&
  [...text].every((char, index) => bytes[at + index] === char.charCodeAt(0))

/** What a file's first bytes say it is, or `null` for none of the types an asset may be. */
export function sniff(bytes: Uint8Array): FileType | null {
  if (startsWith(bytes, 0, 'wOF2')) return 'woff2'
  if (startsWith(bytes, 0, 'wOFF')) return 'woff'
  if (startsWith(bytes, 0, 'OTTO')) return 'otf'
  if (startsWith(bytes, 0, '\x00\x01\x00\x00') || startsWith(bytes, 0, 'true')) return 'ttf'
  if (startsWith(bytes, 0, '\x89PNG\r\n\x1a\n')) return 'png'
  if (startsWith(bytes, 0, '\xff\xd8\xff')) return 'jpeg'
  if (startsWith(bytes, 0, 'GIF87a') || startsWith(bytes, 0, 'GIF89a')) return 'gif'
  if (startsWith(bytes, 0, 'RIFF') && startsWith(bytes, 8, 'WEBP')) return 'webp'
  if (
    startsWith(bytes, 4, 'ftyp') &&
    (startsWith(bytes, 8, 'avif') || startsWith(bytes, 8, 'avis'))
  )
    return 'avif'
  const head = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, 1024))
    .replace(/^\uFEFF/, '')
    .trimStart()
  if (head.startsWith('<') && head.includes('<svg')) return 'svg'
  return null
}

/* -------------------------------------------------------------------------- */
/* SVG                                                                        */
/* -------------------------------------------------------------------------- */

/** The elements an SVG may keep. Anything else is removed with everything inside it. */
const ELEMENTS = new Set([
  'svg',
  'g',
  'defs',
  'symbol',
  'use',
  'title',
  'desc',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'text',
  'tspan',
  'linearGradient',
  'radialGradient',
  'stop',
  'clipPath',
  'mask',
  'pattern',
  'marker',
  'filter',
  'feBlend',
  'feColorMatrix',
  'feComponentTransfer',
  'feComposite',
  'feDropShadow',
  'feFlood',
  'feFuncA',
  'feFuncB',
  'feFuncG',
  'feFuncR',
  'feGaussianBlur',
  'feMerge',
  'feMergeNode',
  'feMorphology',
  'feOffset',
])

/** The attributes an SVG element may keep, on any element above. */
const ATTRIBUTES = new Set([
  'id',
  'class',
  'style',
  'xmlns',
  'xmlns:xlink',
  'version',
  'viewBox',
  'preserveAspectRatio',
  'width',
  'height',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'fx',
  'fy',
  'fr',
  'd',
  'points',
  'pathLength',
  'transform',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-opacity',
  'opacity',
  'color',
  'display',
  'visibility',
  'overflow',
  'clip-path',
  'clip-rule',
  'clipPathUnits',
  'mask',
  'maskUnits',
  'maskContentUnits',
  'filter',
  'filterUnits',
  'primitiveUnits',
  'marker-start',
  'marker-mid',
  'marker-end',
  'markerWidth',
  'markerHeight',
  'markerUnits',
  'refX',
  'refY',
  'orient',
  'patternUnits',
  'patternContentUnits',
  'patternTransform',
  'gradientUnits',
  'gradientTransform',
  'spreadMethod',
  'offset',
  'stop-color',
  'stop-opacity',
  'flood-color',
  'flood-opacity',
  'lighting-color',
  'in',
  'in2',
  'result',
  'mode',
  'operator',
  'k1',
  'k2',
  'k3',
  'k4',
  'stdDeviation',
  'dx',
  'dy',
  'radius',
  'values',
  'type',
  'tableValues',
  'slope',
  'intercept',
  'amplitude',
  'exponent',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'letter-spacing',
  'text-anchor',
  'dominant-baseline',
  'alignment-baseline',
  'vector-effect',
  'shape-rendering',
  'paint-order',
  'role',
  'focusable',
  'aria-hidden',
  'aria-label',
  'aria-labelledby',
  'aria-describedby',
])

/** The elements on which a reference to another part of the same file is kept. */
const REFERRING = new Set(['use', 'linearGradient', 'radialGradient', 'pattern', 'filter'])
const REFERENCE_ATTRIBUTES = new Set(['href', 'xlink:href'])
const LOCAL_REFERENCE = /^#[A-Za-z_][\w.:-]*$/

const NAMESPACES: Record<string, string> = {
  xmlns: 'http://www.w3.org/2000/svg',
  'xmlns:xlink': 'http://www.w3.org/1999/xlink',
}

/** How deep an SVG may nest, and how many elements it may hold. */
export const SVG_MAX_DEPTH = 64
export const SVG_MAX_ELEMENTS = 10_000

export type SvgResult =
  | {
      ok: true
      /** The SVG as this module writes it: kept elements and attributes, escaped, one form. */
      text: string
      /** What was taken out, each said once, in the order it was found. */
      removed: string[]
    }
  | { ok: false; fault: string }

interface Attribute {
  name: string
  value: string
}

type Token =
  | { kind: 'open'; name: string; attributes: Attribute[]; empty: boolean }
  | { kind: 'close'; name: string }
  | { kind: 'text'; text: string }
  | { kind: 'dropped'; what: string }

const PREDEFINED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

/** Text with its character references read, or `null` when one is not XML's. */
function decoded(text: string): string | null {
  let bad = false
  const out = text.replace(/&([^;&\s]*);?/g, (whole, name: string) => {
    if (!whole.endsWith(';')) {
      bad = true
      return whole
    }
    if (Object.hasOwn(PREDEFINED, name)) return PREDEFINED[name] as string
    const number = /^#(?:x([0-9a-fA-F]{1,6})|([0-9]{1,7}))$/.exec(name)
    const code = number === null ? NaN : parseInt(number[1] ?? number[2] ?? '', number[1] ? 16 : 10)
    const control = code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d
    if (
      !Number.isInteger(code) ||
      control ||
      code > 0x10ffff ||
      (code >= 0xd800 && code <= 0xdfff)
    ) {
      bad = true
      return whole
    }
    return String.fromCodePoint(code)
  })
  return bad ? null : out
}

const NAME = /^[A-Za-z_][\w:.-]*/

/** The tokens of an SVG document, or a fault naming where it stops being XML. */
function tokenize(source: string): { tokens: Token[] } | { fault: string } {
  const tokens: Token[] = []
  let at = 0
  const skip = (open: string, close: string, what: string): string | null => {
    const end = source.indexOf(close, at + open.length)
    if (end === -1) return `${what} is not closed`
    at = end + close.length
    return null
  }
  while (at < source.length) {
    if (source.startsWith('<!--', at)) {
      const fault = skip('<!--', '-->', 'a comment')
      if (fault !== null) return { fault }
    } else if (source.startsWith('<![CDATA[', at)) {
      const fault = skip('<![CDATA[', ']]>', 'a CDATA section')
      if (fault !== null) return { fault }
      tokens.push({ kind: 'dropped', what: 'a CDATA section' })
    } else if (source.startsWith('<!', at)) {
      const bracket = source.indexOf('[', at)
      const close = source.indexOf('>', at)
      const fault =
        bracket !== -1 && bracket < close
          ? skip('<!', ']>', 'a document type declaration')
          : skip('<!', '>', 'a declaration')
      if (fault !== null) return { fault }
      tokens.push({ kind: 'dropped', what: 'a document type declaration' })
    } else if (source.startsWith('<?', at)) {
      const declaration = /^<\?xml[\s?]/.test(source.slice(at, at + 6))
      const fault = skip('<?', '?>', 'a processing instruction')
      if (fault !== null) return { fault }
      if (!declaration) tokens.push({ kind: 'dropped', what: 'a processing instruction' })
    } else if (source.startsWith('</', at)) {
      const name = NAME.exec(source.slice(at + 2))?.[0]
      if (name === undefined) return { fault: `a closing tag at character ${at} has no name` }
      at += 2 + name.length
      while (/\s/.test(source[at] ?? '')) at += 1
      if (source[at] !== '>') return { fault: `the closing tag \`</${name}\` is not closed` }
      at += 1
      tokens.push({ kind: 'close', name })
    } else if (source[at] === '<') {
      const name = NAME.exec(source.slice(at + 1))?.[0]
      if (name === undefined) return { fault: `a \`<\` at character ${at} starts no tag` }
      at += 1 + name.length
      const attributes: Attribute[] = []
      for (;;) {
        const before = at
        while (/\s/.test(source[at] ?? '')) at += 1
        if (source.startsWith('/>', at)) {
          at += 2
          tokens.push({ kind: 'open', name, attributes, empty: true })
          break
        }
        if (source[at] === '>') {
          at += 1
          tokens.push({ kind: 'open', name, attributes, empty: false })
          break
        }
        if (at >= source.length) return { fault: `the tag \`<${name}\` is not closed` }
        if (at === before) return { fault: `the tag \`<${name}\` runs its attributes together` }
        const attribute = /^[^\s=/>"'<]+/.exec(source.slice(at))?.[0]
        if (attribute === undefined) return { fault: `the tag \`<${name}\` has a stray character` }
        at += attribute.length
        while (/\s/.test(source[at] ?? '')) at += 1
        if (source[at] !== '=') {
          return { fault: `the attribute \`${attribute}\` on \`<${name}\` has no value` }
        }
        at += 1
        while (/\s/.test(source[at] ?? '')) at += 1
        const quote = source[at]
        if (quote !== '"' && quote !== "'") {
          return { fault: `the attribute \`${attribute}\` on \`<${name}\` is not quoted` }
        }
        const end = source.indexOf(quote, at + 1)
        if (end === -1)
          return { fault: `the attribute \`${attribute}\` on \`<${name}\` is not closed` }
        const raw = source.slice(at + 1, end)
        at = end + 1
        if (raw.includes('<')) {
          return { fault: `the attribute \`${attribute}\` on \`<${name}\` holds a \`<\`` }
        }
        const value = decoded(raw)
        if (value === null) {
          return { fault: `the attribute \`${attribute}\` on \`<${name}\` holds an unknown entity` }
        }
        if (attributes.some((written) => written.name === attribute)) {
          return { fault: `the attribute \`${attribute}\` is written twice on \`<${name}\`` }
        }
        attributes.push({ name: attribute, value })
      }
    } else {
      const end = source.indexOf('<', at)
      const raw = source.slice(at, end === -1 ? source.length : end)
      at = end === -1 ? source.length : end
      const text = decoded(raw)
      if (text === null) return { fault: 'the text holds an unknown entity' }
      tokens.push({ kind: 'text', text })
    }
  }
  return { tokens }
}

/** Whether a character is one a browser skips inside a URL's scheme: a space or a control character. */
const skipped = (char: string): boolean => {
  const code = char.codePointAt(0) ?? 0
  return code <= 0x20 || (code >= 0x7f && code <= 0x9f) || /\s/.test(char)
}

/** A value with spaces and control characters left out, in lower case, for a test. */
const squeezed = (value: string): string =>
  [...value]
    .filter((char) => !skipped(char))
    .join('')
    .toLowerCase()

/** Why an attribute's value is not kept, or `null` when it is. */
function valueFault(element: string, name: string, value: string): string | null {
  const flat = squeezed(value)
  if (REFERENCE_ATTRIBUTES.has(name)) {
    if (!REFERRING.has(element)) return `the attribute \`${name}\` on \`${element}\``
    return LOCAL_REFERENCE.test(value.trim())
      ? null
      : `the attribute \`${name}\` on \`${element}\`, which pointed outside the file`
  }
  if (Object.hasOwn(NAMESPACES, name)) {
    return value === NAMESPACES[name] ? null : `the attribute \`${name}\` on \`${element}\``
  }
  if (name === 'style') {
    if (/url\(|expression|@import|javascript:|behavior|-moz-binding|\\|</.test(flat)) {
      return `the attribute \`style\` on \`${element}\`, which loaded or ran something`
    }
    return null
  }
  if (/javascript:|vbscript:|data:|expression\(/.test(flat)) {
    return `the attribute \`${name}\` on \`${element}\`, which held a script or an address`
  }
  // A paint or a clip may name a part of the same file, and nothing else.
  for (const match of flat.matchAll(/url\(/g)) {
    const after = flat.slice((match.index ?? 0) + 4)
    if (!/^['"]?#/.test(after)) {
      return `the attribute \`${name}\` on \`${element}\`, which pointed outside the file`
    }
  }
  return null
}

const escapeText = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const escapeAttribute = (text: string): string => escapeText(text).replace(/"/g, '&quot;')

/**
 * An SVG with only the elements and attributes a drawing needs: no script, no event handler,
 * no `foreignObject`, no link or reference outside the file, no `style` that loads or runs
 * anything, and no document type, whose entities can multiply a file's size. An element taken
 * out is taken out with everything inside it. The result is written in one form, whatever
 * quoting or spacing the source used, so two runs over it give the same text.
 *
 * A source that is not well-formed XML, whose root is not one `<svg>`, that nests deeper than
 * `SVG_MAX_DEPTH` or holds more than `SVG_MAX_ELEMENTS` elements is refused.
 */
export function sanitiseSvg(source: string): SvgResult {
  const read = tokenize(source.replace(/^\uFEFF/, ''))
  if ('fault' in read) return { ok: false, fault: `the SVG is not well formed: ${read.fault}` }
  const removed: string[] = []
  const remove = (what: string) => {
    if (!removed.includes(what)) removed.push(what)
  }
  const open: string[] = []
  let out = ''
  /** How many of the open elements are being taken out: everything inside one is. */
  let dropping = 0
  let roots = 0
  let elements = 0
  for (const token of read.tokens) {
    if (token.kind === 'dropped') {
      remove(token.what)
      continue
    }
    if (token.kind === 'text') {
      if (open.length === 0) {
        if (token.text.trim() !== '')
          return { ok: false, fault: 'the SVG has text outside `<svg>`' }
        continue
      }
      if (dropping === 0) out += escapeText(token.text)
      continue
    }
    if (token.kind === 'close') {
      const top = open.pop()
      if (top !== token.name) {
        return {
          ok: false,
          fault:
            top === undefined
              ? `the SVG is not well formed: \`</${token.name}>\` closes nothing`
              : `the SVG is not well formed: \`</${token.name}>\` closes \`<${top}>\``,
        }
      }
      if (dropping > 0) dropping -= 1
      else out += `</${token.name}>`
      continue
    }
    elements += 1
    if (elements > SVG_MAX_ELEMENTS) {
      return { ok: false, fault: `the SVG holds more than ${SVG_MAX_ELEMENTS} elements` }
    }
    if (open.length === 0) {
      roots += 1
      if (roots > 1) return { ok: false, fault: 'the SVG has more than one root element' }
      if (token.name !== 'svg') {
        return { ok: false, fault: `the SVG’s root element is \`<${token.name}>\`, not \`<svg>\`` }
      }
    }
    if (open.length >= SVG_MAX_DEPTH) {
      return { ok: false, fault: `the SVG nests deeper than ${SVG_MAX_DEPTH} elements` }
    }
    if (!token.empty) open.push(token.name)
    if (dropping > 0) {
      if (!token.empty) dropping += 1
      continue
    }
    if (!ELEMENTS.has(token.name)) {
      remove(`the element \`${token.name}\``)
      if (!token.empty) dropping = 1
      continue
    }
    let tag = `<${token.name}`
    for (const { name, value } of token.attributes) {
      if (/^on/i.test(name)) {
        remove(`the attribute \`${name}\` on \`${token.name}\``)
        continue
      }
      if (!ATTRIBUTES.has(name) && !REFERENCE_ATTRIBUTES.has(name)) {
        remove(`the attribute \`${name}\` on \`${token.name}\``)
        continue
      }
      const fault = valueFault(token.name, name, value)
      if (fault !== null) {
        remove(fault)
        continue
      }
      tag += ` ${name}="${escapeAttribute(value)}"`
    }
    out += token.empty ? `${tag}/>` : `${tag}>`
  }
  if (open.length > 0) {
    return { ok: false, fault: `the SVG is not well formed: \`<${open.at(-1)}>\` is not closed` }
  }
  if (roots === 0) return { ok: false, fault: 'the SVG has no `<svg>` element' }
  return { ok: true, text: out, removed }
}
