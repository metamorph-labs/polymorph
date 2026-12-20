/**
 * The messages by which a page gives the specimen frame (`frame.html`, `frame.tsx`) a look of its
 * own: a pairing's theme sheet, the fonts it names, a product's icons, a mode, and how the
 * gallery is drawn. Studio's system sheet sends them, so a member's states are drawn under a
 * design project's system, which the site does not ship.
 *
 * A frame opened with `look=1` in its address draws nothing until a `look` arrives, and draws
 * again in place for each one after it. It answers `ready` once it listens, `drawn` once a look
 * has settled, and `refused` for a message it does not take. Each side reads every message with
 * the readers here, and takes one only from the window at the other end: the frame from its
 * parent, the page from the frame's own window. A message is structured-cloned on its way, so it
 * holds data and bytes and never a function.
 */

/** The protocol's version. A message that names another is refused with both versions. */
export const LOOK_PROTOCOL = 1

/** How large what a frame is sent may be, in bytes: the design project's own limits. */
export const LOOK_LIMITS = {
  /** A theme sheet. A pairing's sheet is a few tens of kilobytes. */
  css: 2 * 1024 * 1024,
  /** One font file. */
  font: 2 * 1024 * 1024,
  /** Every font's bytes together. */
  fonts: 20 * 1024 * 1024,
  /** How many icons one look carries. */
  icons: 2000,
} as const

/** The interaction states a gallery can be drawn in, beside its states at rest. */
export const FORCED_STATES = ['hover', 'focus', 'pressed'] as const
export type ForcedState = (typeof FORCED_STATES)[number]

/**
 * The entries of a gallery a look can ask for by their names: those in a disabled state, and
 * those that show an error. A fixture names each entry after the state its spec's States table
 * gives it, so the name is what says it.
 */
export const ENTRY_MATCHES = {
  disabled: /disabled/i,
  error: /error|invalid|reject/i,
} as const
export type EntryMatch = keyof typeof ENTRY_MATCHES

/** The places of the entries whose names match, in order. */
export const matchingEntries = (names: readonly string[], match: EntryMatch): number[] =>
  names
    .map((name, index) => (ENTRY_MATCHES[match].test(name) ? index : -1))
    .filter((index) => index >= 0)

/** The tags an icon's drawing is made of, as the icon compiler writes it (`design/icons.md`). */
export const DRAWING_TAGS = ['path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon']

/** One icon: its elements, each a tag and its attributes, on the 24 by 24 grid. */
export type LookDrawing = readonly (readonly [string, Readonly<Record<string, string | number>>])[]

/**
 * A font the frame loads: a family the site ships, by its name, or a design project's font file,
 * whose bytes it is given and which it adds under the family name.
 */
export interface LookFont {
  family: string
  bytes?: Uint8Array
  /** The weights the file covers, as `@font-face` writes them (`400` or `100 900`). */
  weight?: string
  style?: 'normal' | 'italic'
}

/** A look: what the frame wears, and how it draws the gallery. */
export interface LookMessage {
  protocol: typeof LOOK_PROTOCOL
  kind: 'look'
  id: number
  /** The names the theme sheet's selectors use. */
  pairing: { system: string; palette: string }
  /** The pairing's theme sheet, as the engine emits it. */
  themeCSS: string
  mode: 'light' | 'dark'
  fonts: LookFont[]
  /** The product's icons, by role or by a name of its own. */
  icons: Record<string, LookDrawing>
  /** The entries of the gallery to draw, by what their names say. Every entry when absent. */
  match?: EntryMatch
  /** The state every control of the gallery is drawn in. At rest when absent. */
  force?: ForcedState
}

export interface LookReady {
  protocol: typeof LOOK_PROTOCOL
  kind: 'ready'
}

/** A look has settled: its fonts loaded and its layout done. */
export interface LookDrawn {
  protocol: typeof LOOK_PROTOCOL
  kind: 'drawn'
  /** The look this answers. */
  id: number
  /** The page's whole height, in CSS pixels. */
  height: number
}

export interface LookRefused {
  protocol: typeof LOOK_PROTOCOL
  kind: 'refused'
  id: number | null
  reason: string
}

export type LookAnswer = LookReady | LookDrawn | LookRefused

/** What a reader returns: the message, or why it is not one. */
export type LookRead<T> = { message: T } | { refusal: string; id: number | null }

type Fields = Record<string, unknown>

const isRecord = (value: unknown): value is Fields =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  !(value instanceof Uint8Array)

/** A field the object holds as its own, so a name on `Object.prototype` reads as absent. */
const field = (record: Fields, name: string): unknown =>
  Object.hasOwn(record, name) ? record[name] : undefined

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0

/** The kind and id of a message that has the protocol's envelope, or why it has not. */
function envelope(data: unknown): { kind: string; id: number | null } | { refusal: string } {
  if (!isRecord(data)) return { refusal: 'a message is an object' }
  const protocol = field(data, 'protocol')
  if (protocol !== LOOK_PROTOCOL) {
    return {
      refusal: `the message is of protocol ${String(protocol)}, and this side speaks protocol ${LOOK_PROTOCOL}`,
    }
  }
  const kind = field(data, 'kind')
  if (typeof kind !== 'string') return { refusal: 'a message names its kind' }
  const id = field(data, 'id')
  return { kind, id: isCount(id) ? id : null }
}

function readFonts(value: unknown): LookFont[] | string {
  if (!Array.isArray(value)) return '`fonts` is a list'
  const fonts: LookFont[] = []
  let total = 0
  for (const [index, item] of value.entries()) {
    if (!isRecord(item)) return `fonts[${index}] is an object`
    const family = field(item, 'family')
    if (typeof family !== 'string' || family.trim() === '' || family.length > 200) {
      return `fonts[${index}] names its family in at most 200 characters`
    }
    const font: LookFont = { family }
    const bytes = field(item, 'bytes')
    if (bytes !== undefined) {
      if (!(bytes instanceof Uint8Array)) return `fonts[${index}].bytes are bytes`
      if (bytes.byteLength > LOOK_LIMITS.font) return `fonts[${index}] is larger than a font may be`
      total += bytes.byteLength
      font.bytes = bytes
    }
    const weight = field(item, 'weight')
    if (weight !== undefined) {
      if (typeof weight !== 'string' || !/^\d{1,4}( \d{1,4})?$/.test(weight)) {
        return `fonts[${index}].weight is a weight or a range of two, as \`400\` or \`100 900\``
      }
      font.weight = weight
    }
    const style = field(item, 'style')
    if (style !== undefined) {
      if (style !== 'normal' && style !== 'italic') {
        return `fonts[${index}].style is \`normal\` or \`italic\``
      }
      font.style = style
    }
    fonts.push(font)
  }
  if (total > LOOK_LIMITS.fonts) return 'the fonts together are larger than a look may carry'
  return fonts
}

function readDrawing(value: unknown, name: string): LookDrawing | string {
  if (!Array.isArray(value)) return `the icon \`${name}\` is a list of elements`
  const drawing: [string, Record<string, string | number>][] = []
  for (const element of value) {
    if (!Array.isArray(element) || element.length !== 2) {
      return `an element of the icon \`${name}\` is a tag and its attributes`
    }
    const [tag, attributes] = element as unknown[]
    if (typeof tag !== 'string' || !DRAWING_TAGS.includes(tag)) {
      return `the icon \`${name}\` draws with ${DRAWING_TAGS.map((each) => `\`${each}\``).join(', ')}`
    }
    if (!isRecord(attributes)) return `an element of the icon \`${name}\` has its attributes`
    const kept: Record<string, string | number> = {}
    for (const [key, item] of Object.entries(attributes)) {
      // An attribute that can run or fetch never reaches the frame's document.
      if (/^on/i.test(key) || /href$/i.test(key) || key === 'style') {
        return `the icon \`${name}\` has an attribute an icon may not have: \`${key}\``
      }
      if (typeof item !== 'string' && typeof item !== 'number') {
        return `an attribute of the icon \`${name}\` is text or a number`
      }
      kept[key] = item
    }
    drawing.push([tag, kept])
  }
  return drawing
}

function readIcons(value: unknown): Record<string, LookDrawing> | string {
  if (!isRecord(value)) return '`icons` is an object of drawings by name'
  const names = Object.keys(value)
  if (names.length > LOOK_LIMITS.icons) return 'the look carries more icons than it may'
  const icons: Record<string, LookDrawing> = {}
  for (const name of names) {
    if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name)) {
      return `\`${name}\` is no icon name: an icon is named in lower kebab case`
    }
    const drawing = readDrawing(value[name], name)
    if (typeof drawing === 'string') return drawing
    icons[name] = drawing
  }
  return icons
}

/** Reads a message the page sends the frame: a `look`, checked field by field. */
export function readLook(data: unknown): LookRead<LookMessage> {
  const head = envelope(data)
  if ('refusal' in head) return { refusal: head.refusal, id: null }
  const { kind, id } = head
  const fields = data as Fields
  const refuse = (refusal: string) => ({ refusal, id })
  if (kind !== 'look') return refuse(`the frame takes a \`look\`, and this is a \`${kind}\``)
  if (id === null) return refuse('a look has an id: a whole number from zero')
  const pairing = field(fields, 'pairing')
  const names = isRecord(pairing) ? [field(pairing, 'system'), field(pairing, 'palette')] : []
  if (!names.every((name) => typeof name === 'string' && /^[a-z][a-z0-9-]{0,79}$/.test(name))) {
    return refuse('`pairing` names a system and a palette in lower kebab case')
  }
  const themeCSS = field(fields, 'themeCSS')
  if (typeof themeCSS !== 'string') return refuse('`themeCSS` is the theme sheet’s text')
  if (themeCSS.length > LOOK_LIMITS.css) return refuse('the theme sheet is larger than it may be')
  const mode = field(fields, 'mode')
  if (mode !== 'light' && mode !== 'dark') return refuse('`mode` is `light` or `dark`')
  const fonts = readFonts(field(fields, 'fonts'))
  if (typeof fonts === 'string') return refuse(fonts)
  const icons = readIcons(field(fields, 'icons'))
  if (typeof icons === 'string') return refuse(icons)
  const message: LookMessage = {
    protocol: LOOK_PROTOCOL,
    kind: 'look',
    id,
    pairing: { system: names[0] as string, palette: names[1] as string },
    themeCSS,
    mode,
    fonts,
    icons,
  }
  const match = field(fields, 'match')
  if (match !== undefined) {
    if (typeof match !== 'string' || !Object.hasOwn(ENTRY_MATCHES, match)) {
      return refuse(
        `\`match\` is ${Object.keys(ENTRY_MATCHES)
          .map((each) => `\`${each}\``)
          .join(' or ')}`,
      )
    }
    message.match = match as EntryMatch
  }
  const force = field(fields, 'force')
  if (force !== undefined) {
    if (!FORCED_STATES.includes(force as ForcedState)) {
      return refuse(`\`force\` is ${FORCED_STATES.map((state) => `\`${state}\``).join(', ')}`)
    }
    message.force = force as ForcedState
  }
  return { message }
}

/** Reads a message the frame sends its page: `ready`, `drawn` or `refused`. */
export function readAnswer(data: unknown): LookRead<LookAnswer> {
  const head = envelope(data)
  if ('refusal' in head) return { refusal: head.refusal, id: null }
  const { kind, id } = head
  const fields = data as Fields
  if (kind === 'ready') return { message: { protocol: LOOK_PROTOCOL, kind: 'ready' } }
  if (kind === 'drawn') {
    const height = field(fields, 'height')
    if (id === null || typeof height !== 'number' || !Number.isFinite(height) || height < 0) {
      return { refusal: 'a drawing names the look it answers and the page’s height', id }
    }
    return { message: { protocol: LOOK_PROTOCOL, kind: 'drawn', id, height } }
  }
  if (kind === 'refused') {
    const reason = field(fields, 'reason')
    if (typeof reason !== 'string') return { refusal: 'a refusal says why', id }
    return { message: { protocol: LOOK_PROTOCOL, kind: 'refused', id, reason } }
  }
  return {
    refusal: `the page takes \`ready\`, \`drawn\` or \`refused\`, and this is a \`${kind}\``,
    id,
  }
}
