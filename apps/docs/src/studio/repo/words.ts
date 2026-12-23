import type { Project } from '@polymorph/project'

import {
  CONTRAST,
  CORNERS,
  DEPTH,
  hueWords,
  MODE,
  MOTION,
  SPACING,
  STRATEGY,
  STRENGTH,
  TEXTURE,
  TYPE_STYLE,
  type Worded,
} from '../design/words'
import { contentOf, propWords } from '../screen/layers'
import { memberWords, screenTitle } from '../screen/names'

/**
 * The words a change made outside Studio is told in: what an element is called, what a value
 * reads as, and what a field of a screen, a system or a palette is called. A designer reads
 * "Button “Start”", "Spacing" and "Roomy"; the files hold `n_start000`, `axes.density` and
 * `comfortable`.
 */

/** At most this many characters of a text are quoted. */
const QUOTED_LENGTH = 40

/** A text in quotes, on one line, cut short past a few words. */
export function quoted(text: string): string {
  const one = text.replace(/\s+/g, ' ').trim()
  return `“${one.length > QUOTED_LENGTH ? `${one.slice(0, QUOTED_LENGTH - 1).trimEnd()}…` : one}”`
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Whether a value is an element of a screen: a member with a lasting id. */
export const isElement = (value: unknown): value is { id: string; component: string } =>
  isRecord(value) && typeof value['id'] === 'string' && typeof value['component'] === 'string'

/** Whether a value is a block placed on a screen. */
export const isPlacement = (value: unknown): value is { id: string; $block: string } =>
  isRecord(value) && typeof value['id'] === 'string' && typeof value['$block'] === 'string'

/** Whether a value is a node of a tree: an element or a placed block. */
export const isTreeNode = (value: unknown): value is { id: string } =>
  isElement(value) || isPlacement(value)

/**
 * What a node is called: its member and the words it shows (`Button “Start”`), its member alone
 * when it shows none (`Stack`), or the block it places (`the block “Help footer”`).
 */
export function nodeWords(node: unknown, project: Project | null): string {
  if (isPlacement(node)) {
    const name = project?.blocks[node.$block]?.name
    return name === undefined ? 'a block' : `the block ${quoted(name)}`
  }
  if (!isElement(node)) return 'an element'
  const content = contentOf(node as Parameters<typeof contentOf>[0])
  return content === null
    ? memberWords(node.component)
    : `${memberWords(node.component)} ${quoted(content)}`
}

/** A screen's name as a designer reads it, in quotes. */
export const screenWords = (name: string): string => quoted(screenTitle(name))

/** How many of a thing: “a note”, “2 notes”. */
export const counted = (n: number, one: string, many = `${one}s`): string =>
  n === 1 ? `${/^[aeiou]/i.test(one) ? 'an' : 'a'} ${one}` : `${String(n)} ${many}`

/** Several words joined as a person lists them: “a, b and c”. */
export function listed(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1) ?? ''}`
}

/** A value of a screen or a system, as a person reads it. */
export function valueWords(value: unknown, project: Project | null): string {
  if (value === undefined) return 'Not set'
  if (value === null) return 'Empty'
  if (typeof value === 'string') return value.trim() === '' ? 'Empty' : quoted(value)
  if (typeof value === 'number') return String(value)
  if (typeof value === 'boolean') return value ? 'On' : 'Off'
  if (isTreeNode(value)) return nodeWords(value, project)
  if (Array.isArray(value)) {
    if (value.length === 0) return 'Empty'
    if (value.every((item) => typeof item === 'string')) {
      return listed((value as string[]).map((item) => quoted(item)))
    }
    if (value.every(isTreeNode)) return listed(value.map((node) => nodeWords(node, project)))
    return counted(value.length, 'item')
  }
  if (isRecord(value)) {
    if (typeof value['$'] === 'string' && Object.keys(value).length === 1) {
      return `Filled from ${quoted(value['$'])}`
    }
    if (typeof value['$asset'] === 'string') {
      const asset = project?.assets[value['$asset']]
      return asset === undefined ? 'An asset' : `The ${asset.kind} ${quoted(asset.name)}`
    }
    const entries = Object.entries(value)
    if (
      entries.length > 0 &&
      entries.length <= 3 &&
      entries.every(([, inner]) => !isRecord(inner))
    ) {
      return entries
        .map(([key, inner]) => `${propWords(key)} ${valueWords(inner, project)}`)
        .join(', ')
    }
    return counted(entries.length, 'value')
  }
  return 'A value'
}

/** A field's words, and how its values read when the field has words of its own. */
export interface FieldWords {
  what: string
  value?: (value: unknown) => string
}

/** A value read through a table of words, or as it is when the table lacks it. */
const through =
  (table: Readonly<Record<string, Worded>>) =>
  (value: unknown): string =>
    typeof value === 'string' && table[value] !== undefined
      ? (table[value] as Worded).label
      : valueWords(value, null)

/** A system's choices, by their key under `axes`, as the design panel names them. */
const AXES: Record<string, FieldWords> = {
  geometry: { what: 'Corners', value: through(CORNERS) },
  depth: { what: 'Depth', value: through(DEPTH) },
  density: { what: 'Spacing', value: through(SPACING) },
  contrastTemperament: { what: 'Contrast', value: through(CONTRAST) },
  typePersonality: { what: 'Type', value: through(TYPE_STYLE) },
  colorStrategy: { what: 'Colour', value: through(STRATEGY) },
  motionTemperament: { what: 'Motion', value: through(MOTION) },
  ornament: { what: 'Texture', value: through(TEXTURE) },
}

/** A system's other fields. */
const SYSTEM_FIELDS: Record<string, FieldWords> = {
  name: { what: 'Name' },
  register: { what: 'Description' },
  fonts: { what: 'Fonts', value: () => 'Other fonts' },
  defaultMode: { what: 'Mode', value: through(MODE) },
  defaultPalette: { what: 'Default palette' },
  overrides: { what: 'Exceptions', value: () => 'Other exceptions' },
}

/** A palette's fields, as the design panel names them. */
const PALETTE_FIELDS: Record<string, FieldWords> = {
  name: { what: 'Name' },
  accentHue: {
    what: 'Accent',
    value: (value) => (typeof value === 'number' ? hueWords(value) : valueWords(value, null)),
  },
  neutralTint: { what: 'Tint' },
  chromaBudget: { what: 'Colour strength', value: through(STRENGTH) },
  pins: { what: 'Brand colours', value: () => 'Other brand colours' },
  chartCaps: { what: 'Chart colours', value: () => 'Other chart colours' },
}

/** A screen's fields, other than its elements. */
const SCREEN_FIELDS: Record<string, FieldWords> = {
  name: { what: 'Name', value: (value) => (typeof value === 'string' ? screenWords(value) : '') },
  purpose: { what: 'Purpose' },
  inputs: { what: 'Inputs', value: () => 'Other inputs' },
  states: { what: 'States', value: () => 'Other states' },
  types: { what: 'Data types', value: () => 'Other data types' },
  platform: { what: 'Platform' },
  theme: { what: 'System and palette', value: (value) => mainWords(value) },
  data: { what: 'Data', value: () => 'Other data' },
}

/** An element's fields, other than its props. */
const ELEMENT_FIELDS: Record<string, FieldWords> = {
  component: { what: 'Member', value: (value) => (typeof value === 'string' ? value : '') },
  children: { what: 'What it holds' },
  states: { what: 'States it shows in' },
}

/** A frame's, a note's, a group's or an arrow's fields on the canvas. */
const CANVAS_FIELDS: Record<string, FieldWords> = {
  x: { what: 'X' },
  y: { what: 'Y' },
  width: { what: 'Width' },
  height: { what: 'Height' },
  text: { what: 'Text' },
  name: { what: 'Name' },
  frames: { what: 'Frames', value: () => 'Other frames' },
  state: { what: 'State' },
  mode: { what: 'Mode' },
}

/** The project's own fields. */
const MANIFEST_FIELDS: Record<string, FieldWords> = {
  name: { what: 'Name' },
  main: { what: 'Main look', value: (value) => mainWords(value) },
  screens: { what: 'Order of the screens', value: () => 'Another order' },
  blocks: { what: 'Order of the blocks', value: () => 'Another order' },
}

/** The main pairing in words: “plain” with “neutral”. */
function mainWords(value: unknown): string {
  if (!isRecord(value)) return valueWords(value, null)
  const { system, palette } = value
  return typeof system === 'string' && typeof palette === 'string'
    ? `${quoted(system)} with ${quoted(palette)}`
    : valueWords(value, null)
}

/** What kind of file a path is, for the words its fields take. */
export type FileKind =
  | 'manifest'
  | 'system'
  | 'palette'
  | 'screen'
  | 'block'
  | 'canvas'
  | 'comments'
  | 'assets'
  | 'other'

/** The kind of a file of a project, by its path. */
export function fileKind(path: string): FileKind {
  if (path === 'project.json') return 'manifest'
  if (path === 'canvas.json') return 'canvas'
  if (path === 'comments.json') return 'comments'
  if (path === 'assets/assets.json') return 'assets'
  const folder = path.split('/')[0]
  if (folder === 'systems') return 'system'
  if (folder === 'palettes') return 'palette'
  if (folder === 'screens') return 'screen'
  if (folder === 'blocks') return 'block'
  return 'other'
}

/**
 * A field's words, from the keys that lead to it in a file of a kind (`['axes', 'density']` in a
 * system is "Spacing"). In an element (`element`), the keys start inside it: `['props', 'label']`
 * is "Label".
 */
export function fieldWords(kind: FileKind | 'element', keys: readonly string[]): FieldWords {
  const [first = '', second] = keys
  const last = keys.at(-1) ?? ''
  const plain = (key: string): FieldWords => ({ what: propWords(key) })
  if (kind === 'element') {
    if (first === 'props' && second !== undefined) return plain(second)
    return ELEMENT_FIELDS[first] ?? plain(first)
  }
  if (kind === 'system') {
    if (first === 'axes' && second !== undefined) return AXES[second] ?? plain(second)
    return SYSTEM_FIELDS[first] ?? plain(last)
  }
  if (kind === 'palette') return PALETTE_FIELDS[first] ?? plain(last)
  if (kind === 'screen' || kind === 'block') return SCREEN_FIELDS[first] ?? plain(last)
  if (kind === 'canvas') return CANVAS_FIELDS[last] ?? plain(last)
  if (kind === 'manifest') return MANIFEST_FIELDS[first] ?? plain(last)
  return plain(last)
}
