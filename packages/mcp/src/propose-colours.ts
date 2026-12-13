import { oklchOf } from '@polymorph/theme'

/**
 * The colours `propose_theme` reads in an intent: a colour's name ("teal", "hot pink"), or a
 * colour written as CSS writes one (`#rgb`, `#rrggbb`, `rgb()`, `hsl()`). Each is read into
 * OKLCH by the engine's own reading (`oklchOf`), the one `polymorph theme hue` prints, so a
 * name and the hex it stands for give one hue.
 */

/**
 * A name and the colour it stands for. A name CSS defines has CSS's value; a name CSS lacks has
 * the value it is commonly given. Two-word names are read before one-word names, so "hot pink"
 * is CSS's `hotpink` and not `pink`.
 */
export const COLOUR_NAMES: Readonly<Record<string, string>> = {
  'hot pink': '#ff69b4',
  'deep pink': '#ff1493',
  'baby pink': '#f4c2c2',
  'baby blue': '#89cff0',
  'sky blue': '#87ceeb',
  'light blue': '#add8e6',
  'royal blue': '#4169e1',
  'navy blue': '#000080',
  'dark blue': '#00008b',
  'midnight blue': '#191970',
  'forest green': '#228b22',
  'sea green': '#2e8b57',
  'lime green': '#32cd32',
  'olive green': '#6b8e23',
  'dark green': '#006400',
  'mint green': '#98ff98',
  'sunny yellow': '#ffcc33',
  'sunshine yellow': '#ffcc33',
  red: '#ff0000',
  crimson: '#dc143c',
  scarlet: '#ff2400',
  ruby: '#e0115f',
  cherry: '#d2042d',
  maroon: '#800000',
  burgundy: '#800020',
  wine: '#722f37',
  coral: '#ff7f50',
  salmon: '#fa8072',
  peach: '#ffe5b4',
  apricot: '#fbceb1',
  orange: '#ffa500',
  tangerine: '#f28500',
  rust: '#b7410e',
  terracotta: '#e2725b',
  copper: '#b87333',
  bronze: '#cd7f32',
  gold: '#ffd700',
  mustard: '#e1ad01',
  yellow: '#ffff00',
  lemon: '#fff44f',
  cream: '#fffdd0',
  ivory: '#fffff0',
  beige: '#f5f5dc',
  sand: '#c2b280',
  khaki: '#f0e68c',
  tan: '#d2b48c',
  brown: '#a52a2a',
  chocolate: '#d2691e',
  coffee: '#6f4e37',
  olive: '#808000',
  lime: '#00ff00',
  chartreuse: '#7fff00',
  green: '#008000',
  emerald: '#50c878',
  jade: '#00a86b',
  forest: '#228b22',
  sage: '#9caf88',
  mint: '#3eb489',
  teal: '#008080',
  turquoise: '#40e0d0',
  aqua: '#00ffff',
  cyan: '#00ffff',
  sky: '#87ceeb',
  blue: '#0000ff',
  cobalt: '#0047ab',
  sapphire: '#0f52ba',
  navy: '#000080',
  indigo: '#4b0082',
  violet: '#ee82ee',
  purple: '#800080',
  lavender: '#e6e6fa',
  lilac: '#c8a2c8',
  plum: '#dda0dd',
  orchid: '#da70d6',
  mauve: '#e0b0ff',
  magenta: '#ff00ff',
  fuchsia: '#ff00ff',
  pink: '#ffc0cb',
  rose: '#ff007f',
  blush: '#de5d83',
}

/**
 * Words that qualify a colour's lightness or chroma ("bright pink", "pastel blue"). Read only
 * straight before a colour's name, and with it, so "dark green" is a green and not the dark
 * mode. A palette takes a hue, so a modifier with no two-word name of its own gives the hue of
 * the colour it qualifies.
 */
export const COLOUR_MODIFIERS: readonly string[] = [
  'dark',
  'deep',
  'light',
  'pale',
  'bright',
  'hot',
  'neon',
  'electric',
  'dusty',
  'muted',
  'baby',
  'soft',
  'rich',
  'vibrant',
  'sunny',
  'pastel',
]

/** Names of colours with no hue, which no palette seed can take. */
export const ACHROMATIC_NAMES: readonly string[] = ['black', 'white', 'grey', 'gray']

/** Nouns that make the colour before them the page's ("cream background"): the neutral ramp. */
export const PAGE_NOUNS: readonly string[] = [
  'background',
  'backgrounds',
  'page',
  'pages',
  'paper',
  'canvas',
]

/**
 * A colour lighter and less chromatic than this cannot be a fill with a label on it, so it is
 * read as the page: cream, ivory, beige, peach, lavender.
 */
export const PAGE_LIGHTNESS = 0.9
export const PAGE_CHROMA = 0.08

/**
 * A colour as CSS writes one. A literal straight after `=` is part of an exact value
 * (`accent=#1f4fd8`), which the exact reading reports, so it is not a colour here.
 */
const LITERAL = /(?<![=\w])(#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\([^)]*\)|hsla?\([^)]*\))/g

/** `#rrggbb` from two hex digits per channel, or from channels 0–255. */
function hex(channels: readonly number[]): string {
  return `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`
}

/** A CSS colour literal as `#rrggbb`, or `null` when it is not one this reads. */
export function literalHex(written: string): string | null {
  const text = written.trim().toLowerCase()
  if (/^#[0-9a-f]{6}$/.test(text)) return text
  if (/^#[0-9a-f]{3}$/.test(text)) return `#${[...text.slice(1)].map((d) => d + d).join('')}`
  const numbers = (text.match(/-?[\d.]+/g) ?? []).map(Number)
  if (text.startsWith('rgb')) {
    const [r, g, b] = numbers
    if (r === undefined || g === undefined || b === undefined) return null
    if (![r, g, b].every((channel) => channel >= 0 && channel <= 255)) return null
    return hex([r, g, b])
  }
  if (text.startsWith('hsl')) {
    const [h, s, l] = numbers
    if (h === undefined || s === undefined || l === undefined) return null
    if (s < 0 || s > 100 || l < 0 || l > 100) return null
    // CSS Color 4's conversion from HSL to sRGB.
    const saturation = s / 100
    const lightness = l / 100
    const channel = (n: number) => {
      const k = (n + (((h % 360) + 360) % 360) / 30) % 12
      const a = saturation * Math.min(lightness, 1 - lightness)
      return 255 * (lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))
    }
    return hex([channel(0), channel(8), channel(4)])
  }
  return null
}

/** Each colour literal in a text, where it starts and ends, and its `#rrggbb`. */
export function colourLiterals(
  text: string,
): { start: number; end: number; written: string; hex: string }[] {
  return [...text.matchAll(LITERAL)].flatMap((match) => {
    const written = match[0]
    const value = literalHex(written)
    const start = match.index ?? 0
    return value === null ? [] : [{ start, end: start + written.length, written, hex: value }]
  })
}

/** A colour's reading: its hue in whole degrees, and whether it is pale enough to be a page. */
export interface ColourReading {
  hex: string
  hue: number
  chroma: number
  lightness: number
  pale: boolean
}

/** The reading of `#rrggbb`, or `null` for a grey, which has no hue to seed. */
export function readColour(value: string): ColourReading | null {
  const reading = oklchOf(value)
  if (reading === null || reading.h === null) return null
  return {
    hex: value,
    hue: Math.round(reading.h) % 360,
    chroma: reading.c,
    lightness: reading.l,
    pale: reading.l > PAGE_LIGHTNESS && reading.c < PAGE_CHROMA,
  }
}
