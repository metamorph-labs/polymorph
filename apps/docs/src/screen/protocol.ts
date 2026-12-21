/**
 * The messages between Studio and a screen frame: `screen.html` drawn in an
 * `<iframe sandbox="allow-scripts">`, whose document has an opaque origin.
 *
 * Studio sends `draw` with everything a drawing needs (the screen with the fields a design project
 * adds, its blocks, its assets as bytes, the pairing's theme sheet, the fonts, the mode, the
 * direction, the state and the views it is seen through), `patch` when only the look or the views
 * change (the sheet swaps and nothing is drawn again), `snapshot` for a still picture, `read` for computed values, and `edit` to let a
 * person edit an element's text where it is drawn. The frame answers `ready` once it listens,
 * `drawn` or `patched` with the page's size and where each element with a lasting id is, `faults`
 * with what the drawing could not draw, `snapshot`, `values`, `edited` once the person has
 * finished editing, and `refused` for a message it does not take. It also says `layout`, with the
 * same fields as `drawn`, whenever what it drew moves with no message from Studio: an image
 * loads, a panel of the screen opens, the frame is resized.
 *
 * Each side reads every message it receives with the reader here, and takes one only from the
 * window at the other end: the frame from its parent, Studio from the frame's own window. A
 * message is structured-cloned on its way, so it holds data and bytes, never a function.
 */

/** The protocol's version. A message that names another is refused with both versions. */
export const FRAME_PROTOCOL = 1

/** How large what a frame is sent may be, in bytes: the design project's own limits. */
export const FRAME_LIMITS = {
  /** A theme sheet. A pairing's sheet is a few tens of kilobytes. */
  css: 2 * 1024 * 1024,
  font: 2 * 1024 * 1024,
  image: 5 * 1024 * 1024,
  icon: 64 * 1024,
  /** A text a person edits in place, in characters. */
  text: 10_000,
  /** Everything one message carries as bytes. */
  total: 50 * 1024 * 1024,
} as const

export type FrameMode = 'light' | 'dark'
export type FrameDirection = 'ltr' | 'rtl'

/** The kinds of colour blindness a frame shows a screen as, each at its full strength. */
export const FRAME_VISIONS = ['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'] as const
export type FrameVision = (typeof FRAME_VISIONS)[number]

/** The words drawn longer than written, or in another script. */
export const FRAME_LANGUAGES = ['longer', 'thai'] as const
export type FrameLanguage = (typeof FRAME_LANGUAGES)[number]

/**
 * How a frame shows its screen besides how the screen is drawn (`views.ts`): as a person with a
 * kind of colour blindness sees it, with its text larger, with reduced motion asked for, in forced
 * colours, or with its words longer or in another script. A view changes nothing in the screen. A
 * field that is absent is off.
 */
export interface FrameViews {
  vision?: FrameVision
  /** The size of text, as a percentage of the size the system gives it: 200 doubles it. */
  textSize?: number
  reducedMotion?: boolean
  forcedColors?: boolean
  language?: FrameLanguage
}

/** The system and palette a drawing wears, by the names its theme sheet's selectors use. */
export interface FramePairing {
  system: string
  palette: string
}

/**
 * A font the frame loads: a family the site ships, by its name, or a font file of the design
 * project, whose bytes it is given.
 */
export interface FrameFont {
  family: string
  bytes?: Uint8Array
  /** The weights the file covers, as `@font-face` writes them (`400` or `100 900`). */
  weight?: string
  style?: 'normal' | 'italic'
}

/** An asset of the design project: its type (`image/png`, `image/svg+xml`) and its bytes. */
export interface FrameAsset {
  type: string
  bytes: Uint8Array
}

/** What a `patch` can change without drawing again. */
export interface FrameLook {
  pairing: FramePairing
  /** The pairing's theme sheet, as the engine emits it. */
  themeCSS: string
  fonts: FrameFont[]
  mode: FrameMode
  /** The views the screen is seen through. None when absent. */
  views?: FrameViews
}

/** Draws a screen, in place of what the frame drew before. */
export interface DrawMessage extends FrameLook {
  protocol: typeof FRAME_PROTOCOL
  kind: 'draw'
  id: number
  /** The screen spec, with the fields a design project adds (`id`, `states`, `$block`, `$asset`). */
  screen: Record<string, unknown>
  /** The design project's blocks the screen places, by id. */
  blocks: Record<string, { root: Record<string, unknown> }>
  /** The design project's assets the screen names, by id. */
  assets: Record<string, FrameAsset>
  dir: FrameDirection
  /** The state to draw, by its id: the screen's first when absent. */
  state?: string
  /** Values for the screen's inputs, over the state's data. An input with neither is sampled. */
  data?: Record<string, unknown>
}

/** Changes only the look: the sheet, the fonts, the pairing's names, the mode and the views. */
export interface PatchMessage extends FrameLook {
  protocol: typeof FRAME_PROTOCOL
  kind: 'patch'
  id: number
}

/** Asks for a still picture of what is drawn. */
export interface SnapshotRequest {
  protocol: typeof FRAME_PROTOCOL
  kind: 'snapshot'
  id: number
}

/**
 * Asks for computed values: custom properties (`--pm-radius-control`) or CSS properties
 * (`border-radius`), of the document's root or of the element with a lasting id.
 */
export interface ReadRequest {
  protocol: typeof FRAME_PROTOCOL
  kind: 'read'
  id: number
  properties: string[]
  element?: string
}

/**
 * Lets a person edit an element's text where it is drawn: the frame finds the text `text` among
 * what the element with the lasting id `element` draws, makes it editable, selects it and gives it
 * focus. Enter ends the edit and keeps the text; Shift and Enter starts a new line where
 * `multiline` allows one; Escape ends it and keeps nothing; leaving the text keeps it. The frame
 * answers `edited` then, or `refused` at once when it does not draw the text.
 */
export interface EditRequest {
  protocol: typeof FRAME_PROTOCOL
  kind: 'edit'
  id: number
  element: string
  text: string
  multiline: boolean
}

export type ParentMessage = DrawMessage | PatchMessage | SnapshotRequest | ReadRequest | EditRequest

/** Where an element is drawn, in CSS pixels of the frame's page, from its top left corner. */
export interface FrameRect {
  x: number
  y: number
  width: number
  height: number
}

export interface ReadyMessage {
  protocol: typeof FRAME_PROTOCOL
  kind: 'ready'
}

/**
 * Text that does not fit where it is drawn, as the frame measures it while a view makes the
 * screen's text larger or its words longer (`fit.ts`).
 */
export interface FrameFit {
  /**
   * `cut`: a box cuts the text, with no ellipsis. `spills`: the text is drawn past the box that
   * holds it. `broken`: a word of it breaks across two lines or more. `sideways`: the page scrolls
   * sideways. `shortened`: an ellipsis shortens it, as its member means to.
   */
  kind: 'cut' | 'spills' | 'broken' | 'sideways' | 'shortened'
  /** The lasting id of the nearest element that draws it, when one has an id. */
  element?: string
  /** The text as it is drawn, at most 80 characters. */
  text: string
  /** Where the text is drawn, in the page's pixels. */
  rect: FrameRect
}

/** The most text a `fit` list names. */
export const FIT_MOST = 50

/**
 * A drawing or a patch has settled: fonts loaded and layout done. `layout` says the same of a
 * drawing that moved with no message from Studio.
 */
export interface DrawnMessage {
  protocol: typeof FRAME_PROTOCOL
  kind: 'drawn' | 'patched' | 'layout'
  /** The last message this drawing answers. A `layout` names the drawing that moved. */
  id: number
  /** The page's width and its whole height, which may be more than the frame's. */
  width: number
  height: number
  /** Each drawn element with a lasting id, by that id. */
  layout: Record<string, FrameRect>
  /**
   * The text that does not fit, while a view makes text larger or words longer. Absent while no
   * such view is on.
   */
  fit?: FrameFit[]
}

/** Something the drawing could not draw, as the run-time walk words it. */
export interface FrameFault {
  path: string
  message: string
  component?: string
}

export interface FaultsMessage {
  protocol: typeof FRAME_PROTOCOL
  kind: 'faults'
  id: number
  faults: FrameFault[]
}

export interface SnapshotMessage {
  protocol: typeof FRAME_PROTOCOL
  kind: 'snapshot'
  id: number
  /** An SVG document whose `foreignObject` holds the drawn page with its styles and fonts. */
  svg: string
  width: number
  height: number
}

export interface ValuesMessage {
  protocol: typeof FRAME_PROTOCOL
  kind: 'values'
  id: number
  values: Record<string, string>
}

/** The person has finished editing a text: what it says now, or `null` when they kept nothing. */
export interface EditedMessage {
  protocol: typeof FRAME_PROTOCOL
  kind: 'edited'
  id: number
  text: string | null
}

/** A message the frame did not take, and why. */
export interface RefusedMessage {
  protocol: typeof FRAME_PROTOCOL
  kind: 'refused'
  id: number | null
  reason: string
}

export type FrameMessage =
  | ReadyMessage
  | DrawnMessage
  | FaultsMessage
  | SnapshotMessage
  | ValuesMessage
  | EditedMessage
  | RefusedMessage

/** What a reader returns: the message, or why it is not one. */
export type Read<T> = { message: T } | { refusal: string; id: number | null }

/* -------------------------------------------------------------------------- */
/* Reading                                                                    */
/* -------------------------------------------------------------------------- */

type Fields = Record<string, unknown>

const isRecord = (value: unknown): value is Fields =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  !(value instanceof Uint8Array)

/** A field the object holds as its own, so a name on `Object.prototype` reads as absent. */
const field = (record: Fields, name: string): unknown =>
  Object.hasOwn(record, name) ? record[name] : undefined

/** A name a theme sheet's selectors use: kebab case, as the theme's schemas hold it. */
const PAIRING_NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/

/** A custom property or a CSS property, as `getPropertyValue` takes it. */
const PROPERTY = /^(--[A-Za-z0-9_-]+|[a-z]+(-[a-z]+)*)$/

const isId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

const isText = (value: unknown, most: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= most

const isSize = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

/** Thrown inside a reader with the words of a refusal. */
class Refusal extends Error {}

function demand(condition: boolean, words: string): asserts condition {
  if (!condition) throw new Refusal(words)
}

/** The envelope every message has: the version, the kind and, for all but `ready`, an id. */
function envelope(data: unknown): { record: Fields; kind: string; id: number | null } {
  demand(isRecord(data), 'a message is an object')
  const protocol = field(data, 'protocol')
  demand(
    protocol === FRAME_PROTOCOL,
    `the message speaks protocol ${String(protocol)}, and this side speaks ${FRAME_PROTOCOL}`,
  )
  const kind = field(data, 'kind')
  demand(typeof kind === 'string', 'a message names its kind')
  const id = field(data, 'id')
  return { record: data, kind, id: isId(id) ? id : null }
}

function readPairing(value: unknown): FramePairing {
  demand(isRecord(value), '`pairing` is a system and a palette')
  const system = field(value, 'system')
  const palette = field(value, 'palette')
  demand(
    typeof system === 'string' && PAIRING_NAME.test(system),
    '`pairing.system` is a name in kebab case',
  )
  demand(
    typeof palette === 'string' && PAIRING_NAME.test(palette),
    '`pairing.palette` is a name in kebab case',
  )
  return { system, palette }
}

function readFonts(value: unknown, budget: { left: number }): FrameFont[] {
  demand(Array.isArray(value) && value.length <= 32, '`fonts` is a list of at most 32 fonts')
  return value.map((entry, index) => {
    demand(isRecord(entry), `\`fonts[${index}]\` is a font`)
    const family = field(entry, 'family')
    demand(isText(family, 200), `\`fonts[${index}].family\` names a family`)
    const font: FrameFont = { family }
    const bytes = field(entry, 'bytes')
    if (bytes !== undefined) {
      demand(bytes instanceof Uint8Array, `\`fonts[${index}].bytes\` is bytes`)
      demand(
        bytes.byteLength <= FRAME_LIMITS.font,
        `\`fonts[${index}]\` is larger than a font may be`,
      )
      budget.left -= bytes.byteLength
      font.bytes = bytes
    }
    const weight = field(entry, 'weight')
    if (weight !== undefined) {
      demand(
        typeof weight === 'string' && /^\d{1,3}( \d{1,3})?$/.test(weight),
        `\`fonts[${index}].weight\` is a weight or a range of weights`,
      )
      font.weight = weight
    }
    const style = field(entry, 'style')
    if (style !== undefined) {
      demand(
        style === 'normal' || style === 'italic',
        `\`fonts[${index}].style\` is normal or italic`,
      )
      font.style = style
    }
    return font
  })
}

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (list as readonly string[]).includes(value)

/**
 * Reads the views a screen is seen through. A view this frame does not know is left out, as any
 * field of a message it does not know is.
 */
function readViews(value: unknown): FrameViews {
  demand(isRecord(value), '`views` is an object of views')
  const views: FrameViews = {}
  const vision = field(value, 'vision')
  if (vision !== undefined) {
    demand(isOneOf(FRAME_VISIONS, vision), `\`views.vision\` is one of ${FRAME_VISIONS.join(', ')}`)
    views.vision = vision
  }
  const textSize = field(value, 'textSize')
  if (textSize !== undefined) {
    demand(
      typeof textSize === 'number' &&
        Number.isInteger(textSize) &&
        textSize >= 100 &&
        textSize <= 400,
      '`views.textSize` is a whole percentage from 100 to 400',
    )
    views.textSize = textSize
  }
  for (const name of ['reducedMotion', 'forcedColors'] as const) {
    const on = field(value, name)
    if (on === undefined) continue
    demand(typeof on === 'boolean', `\`views.${name}\` is true or false`)
    views[name] = on
  }
  const language = field(value, 'language')
  if (language !== undefined) {
    demand(
      isOneOf(FRAME_LANGUAGES, language),
      `\`views.language\` is one of ${FRAME_LANGUAGES.join(', ')}`,
    )
    views.language = language
  }
  return views
}

function readLook(record: Fields, budget: { left: number }): FrameLook {
  const themeCSS = field(record, 'themeCSS')
  demand(
    typeof themeCSS === 'string' && themeCSS.length <= FRAME_LIMITS.css,
    '`themeCSS` is a theme sheet of at most 2 MB',
  )
  const mode = field(record, 'mode')
  demand(mode === 'light' || mode === 'dark', '`mode` is light or dark')
  const look: FrameLook = {
    pairing: readPairing(field(record, 'pairing')),
    themeCSS,
    fonts: readFonts(field(record, 'fonts'), budget),
    mode,
  }
  const views = field(record, 'views')
  if (views !== undefined) look.views = readViews(views)
  return look
}

/** The largest an asset of a type may be. */
function assetLimit(type: string): number {
  if (type === 'image/svg+xml') return FRAME_LIMITS.icon
  if (type.startsWith('font/')) return FRAME_LIMITS.font
  return FRAME_LIMITS.image
}

function readAssets(value: unknown, budget: { left: number }): Record<string, FrameAsset> {
  demand(isRecord(value), '`assets` is an object of assets by id')
  const assets: Record<string, FrameAsset> = {}
  for (const [id, entry] of Object.entries(value)) {
    demand(isRecord(entry), `\`assets.${id}\` is an asset`)
    const type = field(entry, 'type')
    const bytes = field(entry, 'bytes')
    demand(
      typeof type === 'string' && /^(image|font)\/[a-z0-9.+-]+$/.test(type),
      `\`assets.${id}.type\` is an image or font type`,
    )
    demand(bytes instanceof Uint8Array, `\`assets.${id}.bytes\` is bytes`)
    demand(bytes.byteLength <= assetLimit(type), `\`assets.${id}\` is larger than a ${type} may be`)
    budget.left -= bytes.byteLength
    Object.defineProperty(assets, id, { value: { type, bytes }, enumerable: true })
  }
  return assets
}

function readBlocks(value: unknown): DrawMessage['blocks'] {
  demand(isRecord(value), '`blocks` is an object of blocks by id')
  const blocks: DrawMessage['blocks'] = {}
  for (const [id, block] of Object.entries(value)) {
    demand(
      isRecord(block) && isRecord(field(block, 'root')),
      `\`blocks.${id}\` is a block with a root`,
    )
    Object.defineProperty(blocks, id, {
      value: { root: field(block, 'root') as Fields },
      enumerable: true,
    })
  }
  return blocks
}

/** Reads a message the frame receives from Studio. */
export function readParentMessage(data: unknown): Read<ParentMessage> {
  let id: number | null = null
  try {
    const head = envelope(data)
    id = head.id
    const { record, kind } = head
    demand(id !== null, 'a message carries an id: a whole number, zero or more')
    const budget = { left: FRAME_LIMITS.total }
    let message: ParentMessage
    switch (kind) {
      case 'draw': {
        const screen = field(record, 'screen')
        demand(isRecord(screen), '`screen` is a screen spec')
        const dir = field(record, 'dir')
        demand(dir === 'ltr' || dir === 'rtl', '`dir` is ltr or rtl')
        const draw: DrawMessage = {
          protocol: FRAME_PROTOCOL,
          kind,
          id,
          ...readLook(record, budget),
          screen,
          blocks: readBlocks(field(record, 'blocks')),
          assets: readAssets(field(record, 'assets'), budget),
          dir,
        }
        const state = field(record, 'state')
        if (state !== undefined) {
          demand(isText(state, 64), '`state` is the id of a state')
          draw.state = state
        }
        const values = field(record, 'data')
        if (values !== undefined) {
          demand(isRecord(values), '`data` is an object of values by input name')
          draw.data = values
        }
        message = draw
        break
      }
      case 'patch':
        message = { protocol: FRAME_PROTOCOL, kind, id, ...readLook(record, budget) }
        break
      case 'snapshot':
        message = { protocol: FRAME_PROTOCOL, kind, id }
        break
      case 'read': {
        const properties = field(record, 'properties')
        demand(
          Array.isArray(properties) &&
            properties.length <= 64 &&
            properties.every((name) => typeof name === 'string' && PROPERTY.test(name)),
          '`properties` is a list of at most 64 property names',
        )
        const read: ReadRequest = { protocol: FRAME_PROTOCOL, kind, id, properties }
        const element = field(record, 'element')
        if (element !== undefined) {
          demand(isText(element, 200), '`element` is a lasting id')
          read.element = element
        }
        message = read
        break
      }
      case 'edit': {
        const element = field(record, 'element')
        const text = field(record, 'text')
        const multiline = field(record, 'multiline')
        demand(isText(element, 200), '`element` is a lasting id')
        demand(
          typeof text === 'string' && text.length <= FRAME_LIMITS.text,
          '`text` is the text to edit, of at most 10,000 characters',
        )
        demand(typeof multiline === 'boolean', '`multiline` says whether a new line is allowed')
        message = { protocol: FRAME_PROTOCOL, kind, id, element, text, multiline }
        break
      }
      default:
        throw new Refusal(`a frame takes draw, patch, snapshot, read and edit, and not ${kind}`)
    }
    demand(budget.left >= 0, 'the message carries more than 50 MB of bytes')
    return { message }
  } catch (error) {
    if (error instanceof Refusal) return { refusal: error.message, id }
    throw error
  }
}

function readRect(value: unknown, at: string): FrameRect {
  demand(isRecord(value), `\`${at}\` is a rectangle`)
  const rect = {
    x: field(value, 'x'),
    y: field(value, 'y'),
    width: field(value, 'width'),
    height: field(value, 'height'),
  }
  demand(
    typeof rect.x === 'number' &&
      typeof rect.y === 'number' &&
      Number.isFinite(rect.x) &&
      Number.isFinite(rect.y) &&
      isSize(rect.width) &&
      isSize(rect.height),
    `\`${at}\` has a finite place and a size`,
  )
  return rect as FrameRect
}

const FIT_KINDS = ['cut', 'spills', 'broken', 'sideways', 'shortened'] as const

/** Reads the text a drawing says does not fit. */
function readFit(value: unknown): FrameFit[] {
  demand(
    Array.isArray(value) && value.length <= FIT_MOST,
    `\`fit\` is a list of at most ${String(FIT_MOST)} texts`,
  )
  return value.map((entry, index) => {
    demand(isRecord(entry), `\`fit[${index}]\` is a text that does not fit`)
    const kind = field(entry, 'kind')
    const text = field(entry, 'text')
    demand(isOneOf(FIT_KINDS, kind), `\`fit[${index}].kind\` is one of ${FIT_KINDS.join(', ')}`)
    demand(
      typeof text === 'string' && text.length <= 80,
      `\`fit[${index}].text\` is a text of at most 80 characters`,
    )
    const fit: FrameFit = { kind, text, rect: readRect(field(entry, 'rect'), `fit[${index}].rect`) }
    const element = field(entry, 'element')
    if (element !== undefined) {
      demand(isText(element, 200), `\`fit[${index}].element\` is a lasting id`)
      fit.element = element
    }
    return fit
  })
}

/** Reads a message Studio receives from a frame. */
export function readFrameMessage(data: unknown): Read<FrameMessage> {
  let id: number | null = null
  try {
    const head = envelope(data)
    id = head.id
    const { record, kind } = head
    if (kind === 'ready') return { message: { protocol: FRAME_PROTOCOL, kind } }
    if (kind === 'refused') {
      const reason = field(record, 'reason')
      demand(typeof reason === 'string', '`reason` says why')
      return { message: { protocol: FRAME_PROTOCOL, kind, id, reason } }
    }
    demand(id !== null, 'a message carries an id: a whole number, zero or more')
    switch (kind) {
      case 'drawn':
      case 'patched':
      case 'layout': {
        const width = field(record, 'width')
        const height = field(record, 'height')
        demand(isSize(width) && isSize(height), 'a drawing has a width and a height')
        const layout = field(record, 'layout')
        demand(isRecord(layout), '`layout` is an object of rectangles by id')
        const rects: Record<string, FrameRect> = {}
        for (const [element, rect] of Object.entries(layout)) {
          Object.defineProperty(rects, element, {
            value: readRect(rect, `layout.${element}`),
            enumerable: true,
          })
        }
        const drawn: DrawnMessage = {
          protocol: FRAME_PROTOCOL,
          kind,
          id,
          width,
          height,
          layout: rects,
        }
        const fit = field(record, 'fit')
        if (fit !== undefined) drawn.fit = readFit(fit)
        return { message: drawn }
      }
      case 'faults': {
        const faults = field(record, 'faults')
        demand(Array.isArray(faults), '`faults` is a list')
        return {
          message: {
            protocol: FRAME_PROTOCOL,
            kind,
            id,
            faults: faults.map((fault, index) => {
              demand(isRecord(fault), `\`faults[${index}]\` is a fault`)
              const path = field(fault, 'path')
              const message = field(fault, 'message')
              const component = field(fault, 'component')
              demand(
                typeof path === 'string' && typeof message === 'string',
                `\`faults[${index}]\` has a path and a message`,
              )
              return typeof component === 'string'
                ? { path, message, component }
                : { path, message }
            }),
          },
        }
      }
      case 'snapshot': {
        const svg = field(record, 'svg')
        const width = field(record, 'width')
        const height = field(record, 'height')
        demand(typeof svg === 'string' && svg.startsWith('<svg'), '`svg` is an SVG document')
        demand(isSize(width) && isSize(height), 'a picture has a width and a height')
        return { message: { protocol: FRAME_PROTOCOL, kind, id, svg, width, height } }
      }
      case 'values': {
        const values = field(record, 'values')
        demand(
          isRecord(values) && Object.values(values).every((value) => typeof value === 'string'),
          '`values` is an object of texts by property',
        )
        return {
          message: { protocol: FRAME_PROTOCOL, kind, id, values: values as Record<string, string> },
        }
      }
      case 'edited': {
        const text = field(record, 'text')
        demand(
          text === null || (typeof text === 'string' && text.length <= FRAME_LIMITS.text),
          '`text` is the edited text, of at most 10,000 characters, or null',
        )
        return { message: { protocol: FRAME_PROTOCOL, kind, id, text } }
      }
      default:
        throw new Refusal(
          `a frame says ready, drawn, patched, layout, faults, snapshot, values, edited and refused, and not ${kind}`,
        )
    }
  } catch (error) {
    if (error instanceof Refusal) return { refusal: error.message, id }
    throw error
  }
}
