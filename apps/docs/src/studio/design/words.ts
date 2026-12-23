import type {
  ChromaBudget,
  ChipOnFill,
  ColorStrategy,
  ContrastTemperament,
  Density,
  Depth,
  FieldFocusStyle,
  Geometry,
  ModePreference,
  MotionTemperament,
  NavCurrentFill,
  NumericAlign,
  Ornament,
  OverlineCase,
  PinRole,
  ShellRail,
  TypePersonality,
  UnfilledHover,
} from '@polymorph/theme'

/**
 * The words the design panel shows for the engine's values. A designer reads "Round" and
 * "Roomy", and the system file keeps `round` and `comfortable`. The advanced groups name the
 * engine's field beside these words, so the two stay linked.
 */

/** A value's words: a short label, and a line that says what it does. */
export interface Worded {
  label: string
  description?: string
}

export const CORNERS: Record<Geometry, Worded> = {
  sharp: { label: 'Square' },
  crisp: { label: 'Slight' },
  soft: { label: 'Soft' },
  round: { label: 'Round' },
}

export const SPACING: Record<Density, Worded> = {
  compact: { label: 'Compact' },
  standard: { label: 'Standard' },
  comfortable: { label: 'Roomy' },
}

export const DEPTH: Record<Depth, Worded> = {
  flat: { label: 'Flat', description: 'Colour only, no lines or shadows.' },
  borders: { label: 'Lines', description: 'Thin lines around cards and fields.' },
  outlined: { label: 'Outlined', description: 'Heavy lines and hard shadows.' },
  elevated: { label: 'Shadows', description: 'Soft shadows under cards.' },
  glass: { label: 'Glass', description: 'Frosted, see-through panels.' },
}

export const CONTRAST: Record<ContrastTemperament, Worded> = {
  soft: { label: 'Soft' },
  standard: { label: 'Standard' },
  stark: { label: 'Strong' },
}

export const MOTION: Record<MotionTemperament, Worded> = {
  none: { label: 'None' },
  subtle: { label: 'Subtle' },
  standard: { label: 'Standard' },
  expressive: { label: 'Lively' },
}

export const TYPE_STYLE: Record<TypePersonality, Worded> = {
  grotesque: { label: 'Clean', description: 'Plain and neutral.' },
  humanist: { label: 'Friendly', description: 'Warm and open.' },
  mono: { label: 'Technical', description: 'Monospaced, like code.' },
  editorial: { label: 'Editorial', description: 'Bookish, with strong titles.' },
  rounded: { label: 'Rounded', description: 'Soft letters, heavier titles.' },
}

export const MODE: Record<ModePreference, Worded> = {
  light: { label: 'Light' },
  dark: { label: 'Dark' },
  system: { label: 'Match device' },
}

export const STRATEGY: Record<ColorStrategy, Worded> = {
  quiet: { label: 'Quiet', description: 'Colour only on things you can click.' },
  tinted: { label: 'Tinted', description: 'Hints of colour on backgrounds.' },
}

export const TEXTURE: Record<Ornament, Worded> = {
  none: { label: 'None' },
  minimal: { label: 'Minimal', description: 'Small touches only.' },
  grain: { label: 'Paper grain', description: 'A fine grain.' },
  grid: { label: 'Grid', description: 'A faint grid.' },
}

export const STRENGTH: Record<ChromaBudget, Worded> = {
  none: { label: 'None', description: 'Greys only.' },
  ink: { label: 'Ink', description: 'Warm and almost neutral.' },
  low: { label: 'Low', description: 'Muted.' },
  medium: { label: 'Medium', description: 'Clear.' },
  high: { label: 'High', description: 'As bright as readable text allows.' },
}

export const FIELD_FOCUS: Record<FieldFocusStyle, Worded> = {
  ring: { label: 'Ring' },
  border: { label: 'Border' },
}

export const HOVER: Record<UnfilledHover, Worded> = {
  wash: { label: 'Light fill' },
  none: { label: 'None' },
}

export const CHIP: Record<ChipOnFill, Worded> = {
  wash: { label: 'Tinted' },
  solid: { label: 'Solid accent' },
}

export const NAV: Record<NavCurrentFill, Worded> = {
  selection: { label: 'Selection colour' },
  neutral: { label: 'Grey' },
  solid: { label: 'Solid accent' },
}

export const RAIL: Record<ShellRail, Worded> = {
  subtle: { label: 'Subtle background' },
  surface: { label: 'Card background' },
  inverse: { label: 'Dark' },
}

export const NUMERIC: Record<NumericAlign, Worded> = {
  end: { label: 'End' },
  start: { label: 'Start' },
}

export const OVERLINE: Record<OverlineCase, Worded> = {
  uppercase: { label: 'CAPITALS' },
  none: { label: 'As typed' },
}

/** Each colour a palette may pin, in a designer's words. */
export const PIN_WORDS: Record<PinRole | 'accent.gradientTo', string> = {
  'accent.bg': 'Accent fill',
  'accent.bgHover': 'Accent fill, hover',
  'accent.bgActive': 'Accent fill, pressed',
  'accent.contrast': 'Text on the accent',
  'border.focus': 'Focus outline',
  'border.focusSolid': 'Focus line',
  'accent.text': 'Links',
  'bg.app': 'Page',
  'bg.subtle': 'Subtle background',
  'bg.surface': 'Cards and panels',
  'bg.raised': 'Raised surfaces',
  'bg.overlay': 'Menus and dialogs',
  'bg.inverse': 'Inverse background',
  'neutral.subtle': 'Grey tint',
  'text.primary': 'Text',
  'text.secondary': 'Secondary text',
  'text.muted': 'Faint text',
  'text.disabled': 'Disabled text',
  'text.inverse': 'Text on the inverse background',
  'border.subtle': 'Faint lines',
  'border.default': 'Lines',
  'border.strong': 'Strong lines',
  'border.field': 'Field borders',
  'accent.gradientTo': 'Gradient end',
}

/** The other colours a contrast check reads, in a designer's words. */
const SEEN_WORDS: Record<string, string> = {
  'accent.underline': 'Link underline',
  'accent.gradient': 'Accent gradient',
  'bg.wash': 'Page gradient',
  'selection.surface': 'Selected row',
}

/** The tones, as the names of their fills. */
const TONE_WORDS: Record<string, string> = {
  accent: 'accent',
  neutral: 'grey',
  info: 'info',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
}

/** A colour role in a designer's words: `warning.subtleHover` is "Soft warning fill". */
export function colourWords(role: string): string {
  const pinned = (PIN_WORDS as Record<string, string>)[role] ?? SEEN_WORDS[role]
  if (pinned !== undefined) return pinned
  const rest = role.replace(/(Hover|Active)$/, '')
  if (rest !== role) return colourWords(rest)
  const [group = '', part = ''] = role.split('.')
  const tone = TONE_WORDS[group]
  if (tone === undefined) return `${group} ${part}`.trim()
  if (part === 'subtle') return `Soft ${tone} fill`
  if (part === 'text') return `${tone.charAt(0).toUpperCase()}${tone.slice(1)} text`
  if (part === 'contrast') return `Text on the ${tone} fill`
  return `${tone.charAt(0).toUpperCase()}${tone.slice(1)} fill`
}

/**
 * The colour name of an OKLCH hue, so the slider says "Blue" as well as the angle. The bands are
 * where each name's colour sits on the OKLCH wheel: CSS's `red` is near 29°, `orange` near 70°,
 * `yellow` near 110°, `lime` near 142°, `cyan` near 195° and `blue` near 264°.
 */
const HUE_NAMES: readonly [number, string][] = [
  [15, 'Pink'],
  [45, 'Red'],
  [75, 'Orange'],
  [100, 'Amber'],
  [125, 'Yellow'],
  [165, 'Green'],
  [185, 'Teal'],
  [225, 'Cyan'],
  [280, 'Blue'],
  [305, 'Violet'],
  [335, 'Purple'],
  [360, 'Pink'],
]

export function hueName(hue: number): string {
  const turned = ((hue % 360) + 360) % 360
  return HUE_NAMES.find(([end]) => turned < end)?.[1] ?? 'Pink'
}

/** A hue as the slider reads it out: its name and its angle. */
export function hueWords(hue: number): string {
  return `${hueName(hue)}, ${String(Math.round(hue))}°`
}

/** A tint as a share of the most the greys may carry. */
export function tintWords(tint: number, most: number): string {
  return tint === 0 ? 'None' : `${String(Math.round((tint / most) * 100))}%`
}

/** The options of a choice, from its words, in the engine's order. */
export function optionsOf<T extends string>(
  values: readonly T[],
  words: Record<T, Worded>,
): { value: T; label: string; description?: string }[] {
  return values.map((value) => ({
    value,
    label: words[value].label,
    ...(words[value].description === undefined ? {} : { description: words[value].description }),
  }))
}

/** The member classes an assignment or an exception names, in a designer's words. */
export const CLASS_WORDS: Record<string, string> = {
  'radius/control': 'Buttons and fields',
  'radius/detail': 'Small details',
  'radius/surface': 'Cards and panels',
  'shadow/seat': 'Buttons and fields',
  'shadow/resting': 'Cards',
  'shadow/transient': 'Menus and dialogs',
  'inset/surface': 'Cards and dialogs',
  'inset/pane': 'Small panels',
  'inset/list': 'Menus and lists',
}

/** The families an exception re-points. */
export const FAMILY_WORDS = { radius: 'Corners', shadow: 'Shadow', inset: 'Padding' } as const

export const RADIUS_STEP_WORDS: Record<string, string> = {
  none: 'Square',
  sm: 'Small',
  md: 'Medium',
  lg: 'Large',
  pill: 'Fully round',
}

export const SHADOW_STEP_WORDS: Record<string, string> = {
  control: 'Faint',
  raised: 'Soft',
  overlay: 'Strong',
}

/**
 * Each family of the token table, in a designer's words. The keys are the families the core
 * groups tokens by (`familyOf` in `@polymorph/project`): the registry's colour families, the
 * scales, and the first word of a token no family or scale lists. The registry names the families
 * and says nothing more of each, so the words are written here.
 */
export const TOKEN_FAMILY_WORDS: Record<string, string> = {
  accent: 'Accent',
  axis: 'Style axes',
  background: 'Background',
  bg: 'Background wash',
  border: 'Border',
  chart: 'Charts',
  chip: 'Chips',
  control: 'Control heights',
  focus: 'Focus',
  font: 'Fonts',
  glow: 'Glow',
  gradient: 'Gradients',
  hit: 'Touch targets',
  hover: 'Hover',
  icon: 'Icons',
  inset: 'Padding',
  material: 'Glass material',
  motion: 'Motion',
  nav: 'Navigation',
  neutral: 'Neutral',
  numeric: 'Numbers',
  overline: 'Overlines',
  radius: 'Corners',
  selection: 'Selection',
  shadow: 'Shadows',
  shell: 'App shell',
  space: 'Spacing',
  status: 'Status',
  text: 'Text',
  texture: 'Texture',
  type: 'Type',
  z: 'Layers',
}

/** A family's name in words: its own words, or its key with a capital for a family not listed. */
export function familyName(family: string): string {
  return TOKEN_FAMILY_WORDS[family] ?? `${family.charAt(0).toUpperCase()}${family.slice(1)}`
}
