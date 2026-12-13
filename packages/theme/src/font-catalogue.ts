import type { TypePersonality } from './axes'
import type { FallbackClass } from './seeds'

/**
 * The font catalogue: the families the theme knows by name, each with the
 * fallback class it falls back to, the type personality it suits and the words
 * of type it answers to.
 *
 * It holds every family a house system names and the faces a product is
 * likely to ask for that no house system wears, such as the rounded faces.
 * `font-metrics.gen.ts` has a row for each family here, read from the font
 * file a page loads, so a family named from the catalogue gets a fallback face
 * scaled to it (`fallbackFace`). `propose_theme` reads a family's name and a
 * word of type ("rounded type") from it. A system may still name any other
 * family on Fontsource, with its metrics in the slot when it wants a fallback
 * face (`fontSpecSchema`).
 *
 * The families are in the order a word of type picks from: the first family
 * that lists the word is the one it names, so each mood's text face comes
 * before its display faces.
 */

/** The words of type a family answers to, as a proposal reads them before `type` or `font`. */
export const FONT_MOODS = [
  'rounded',
  'geometric',
  'grotesque',
  'humanist',
  'serif',
  'mono',
] as const
export type FontMood = (typeof FONT_MOODS)[number]

export interface CatalogueFont {
  /** The family as a system file names it: Fontsource's family, ` Variable` for a variable one. */
  readonly family: string
  /** The class its stack falls back to before the web font arrives. */
  readonly fallback: FallbackClass
  /** The type personality the family suits when it is the body face. */
  readonly personality: TypePersonality
  /** The words of type that name the family. */
  readonly moods: readonly FontMood[]
}

export const FONT_CATALOGUE: readonly CatalogueFont[] = [
  { family: 'Inter Variable', fallback: 'sans', personality: 'grotesque', moods: ['grotesque'] },
  { family: 'Geist Variable', fallback: 'sans', personality: 'grotesque', moods: ['grotesque'] },
  {
    family: 'Public Sans Variable',
    fallback: 'sans',
    personality: 'grotesque',
    moods: ['grotesque'],
  },
  {
    family: 'Space Grotesk Variable',
    fallback: 'sans',
    personality: 'grotesque',
    moods: ['grotesque'],
  },
  {
    family: 'Bricolage Grotesque Variable',
    fallback: 'sans',
    personality: 'grotesque',
    moods: ['grotesque'],
  },
  { family: 'Outfit Variable', fallback: 'sans', personality: 'grotesque', moods: ['geometric'] },
  {
    family: 'Source Sans 3 Variable',
    fallback: 'sans',
    personality: 'humanist',
    moods: ['humanist'],
  },
  {
    family: 'Plus Jakarta Sans Variable',
    fallback: 'sans',
    personality: 'humanist',
    moods: ['humanist', 'geometric'],
  },
  { family: 'Nunito Variable', fallback: 'sans', personality: 'rounded', moods: ['rounded'] },
  { family: 'Baloo 2 Variable', fallback: 'sans', personality: 'rounded', moods: ['rounded'] },
  {
    family: 'Source Serif 4 Variable',
    fallback: 'serif',
    personality: 'editorial',
    moods: ['serif'],
  },
  { family: 'Lora Variable', fallback: 'serif', personality: 'editorial', moods: ['serif'] },
  { family: 'Fraunces Variable', fallback: 'serif', personality: 'editorial', moods: ['serif'] },
  { family: 'JetBrains Mono Variable', fallback: 'mono', personality: 'mono', moods: ['mono'] },
  { family: 'Fira Code Variable', fallback: 'mono', personality: 'mono', moods: ['mono'] },
  { family: 'Geist Mono Variable', fallback: 'mono', personality: 'mono', moods: ['mono'] },
]

/** A catalogue family by its name as a system file writes it, or `undefined`. */
export function catalogueFont(family: string): CatalogueFont | undefined {
  return FONT_CATALOGUE.find((entry) => entry.family === family)
}
