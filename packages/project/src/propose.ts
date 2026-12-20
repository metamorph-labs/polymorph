import {
  admitTheme,
  type Axes,
  type CatalogueFont,
  CHROMA_BUDGETS,
  deriveNonColorTokens,
  type FallbackClass,
  FONT_CATALOGUE,
  type FontMood,
  HEADING_WEIGHT_RANGE,
  MAX_NEUTRAL_TINT,
  oklchOf,
  pinsSchema,
  type Pins,
  RADIUS_ASSIGNMENT_DEFAULT,
} from '@polymorph/theme'

import {
  ACHROMATIC_NAMES,
  COLOUR_MODIFIERS,
  COLOUR_NAMES,
  colourLiterals,
  type ColourReading,
  PAGE_NOUNS,
  readColour,
} from './propose-colours'

export { COLOUR_NAMES } from './propose-colours'

/**
 * The theme proposer: takes an intent and returns a checked candidate theme. The MCP server's
 * `propose_theme`, the command line's `theme propose` and a design tool's mood words all call it.
 *
 * There is no embedded model. The connected agent supplies the intelligence,
 * and this module supplies **a vocabulary in which every word can be
 * checked**. An agent says "calmer, more editorial, warmer paper" and gets
 * back two complete JSON documents, a rationale that names which word moved
 * which axis, and a verdict from running the real engine over the pair, not
 * from trusting the table.
 *
 * Three properties hold, and each is tested:
 *
 *  1. **Schema-valid by construction.** Every move is a step along an enum the
 *     registry publishes, a seed clamped into the range the schema allows, or
 *     an override set to a step or weight the engine's own constants bound,
 *     and the candidates go through `parseSystem`/`parsePalette` before they
 *     are returned. A proposal that failed its own schema could not be saved,
 *     which is worse than no proposal.
 *  2. **The verdict is measured.** `resolveTheme` is called on the composed
 *     pair, coherence is audited over the derived tokens, and every lawful
 *     contrast pairing is measured against the emitted values in both modes.
 *     `lawful: false` comes back with the laws' own messages.
 *  3. **Nothing is guessed.** A word the table does not have comes back in
 *     `unmapped`. So does a word of degree, which no move expresses, and an
 *     exact value (`geometry=soft`) whose axis or value the catalogue does not
 *     have, each with why in `unread`. The tool never invents a move for a word
 *     it cannot apply, and it never writes a file. Saving a proposal is the job
 *     of `save_theme` or the studio. `words` lists every piece of the intent in
 *     the order written with what the proposal made of it, so a person sees
 *     which words it used and which it did not understand.
 *
 * Besides the table's words, an intent may name colours (`propose-colours.ts`),
 * which seed the palette's hues, and fonts: a family the font catalogue
 * measures (`FONT_CATALOGUE`), or a mood of type ("rounded type"), which
 * fills the font slots and sets the type personality. Without a named system,
 * the proposal starts from the house system the words move least, so a
 * playful brief starts from a playful register.
 *
 * The house systems and palettes come in as an argument (`HouseCatalogue`): the registry's
 * `theme` catalogue on a server, or the same fields a page loaded. Nothing here reads a file, so
 * the proposer runs in a page, a worker and a server alike.
 *
 * **What the catalogue can and cannot carry.** A `basedOn` system is rebuilt
 * from the catalogue's systems, which publish each font slot's *family*,
 * because that is what an install needs. It does not publish a slot's fallback
 * class or font-style. So a proposal based on a system with an italic display
 * carries the family and lets the slot's other properties default. That is a
 * small, known loss. Fixing it means adding to the registry, not to the
 * proposer.
 */

/* -------------------------------------------------------------------------- */
/* The projection table                                                       */
/* -------------------------------------------------------------------------- */

/** A font slot as a system file writes it: the family, and its fallback class once a word set it. */
interface FontSlot {
  family: string
  fallback?: FallbackClass
}

/** The font slots a word may fill. */
type SlotName = 'body' | 'display' | 'mono' | 'heading'

/** A candidate pair, mid-projection. Axis values stay strings until the schema runs. */
interface Candidate {
  axes: Record<string, string>
  /** `heading` only where the system states a heading face of its own, or a word set one. */
  fonts: Record<'body' | 'display' | 'mono', FontSlot> & { heading?: FontSlot }
  defaultMode: string
  accentHue: number
  gradientHue?: number
  neutralHue?: number
  neutralTint: number
  chromaBudget: string
  /** The corner classes a word pointed at another step (`overrides.assign.radius`). */
  corners: Partial<Record<CornerClass, string>>
  /** The title steps' weight, once a word set it (`overrides.type.titleWeight`). */
  titleWeight?: number
  /** A colour named the gradient's partner hue, which `gradient` then keeps. */
  gradientNamed?: boolean
}

/** The corner classes a word may point at another radius step. */
type CornerClass = 'control' | 'detail'

/** What the catalogue is, in the shape the moves need it. */
interface Catalogue {
  /** Axis name -> its values, in the registry's published order. */
  ladders: Record<string, string[]>
  /** The display family of the catalogue's editorial system, when it has one. */
  editorialDisplay: string | null
}

export interface Move {
  /** `axes.density`, `palette.neutralTint`, `fonts.display`, `overrides.type.titleWeight`. */
  field: string
  from: string
  to: string
}

export interface Projection {
  /** The canonical word, and every spelling that selects it. */
  words: readonly string[]
  /**
   * Nouns the word may qualify, read with it when written straight after it ("pill buttons",
   * "pill-shaped"), so they are not reported as words the table lacks.
   */
  nouns?: readonly string[]
  /** Why this word means these moves: one sentence, kept in the table, not in a doc. */
  why: string
  apply: (candidate: Candidate, catalogue: Catalogue) => Move[]
}

/**
 * Two words that mean something together that neither means alone: a word, then straight after
 * it a noun it names ("bold headings"). A phrase is read before its first word's own entry, so
 * "bold headings" sets the title weight and "bold" alone stays the loudness word.
 */
export interface Phrase {
  /** The words that open it, each spelling. The first is published with the first noun. */
  words: readonly string[]
  /** The nouns that close it, each spelling. */
  nouns: readonly string[]
  why: string
  apply: (candidate: Candidate, catalogue: Catalogue) => Move[]
}

/** One step along an axis's published order, clamped at the ends. */
function step(candidate: Candidate, catalogue: Catalogue, axis: string, direction: 1 | -1): Move[] {
  const ladder = catalogue.ladders[axis] ?? []
  const from = candidate.axes[axis] ?? ''
  const index = ladder.indexOf(from)
  if (index < 0) return []
  const next = ladder[Math.min(ladder.length - 1, Math.max(0, index + direction))]
  if (next === undefined || next === from) return []
  candidate.axes[axis] = next
  return [{ field: `axes.${axis}`, from, to: next }]
}

/** A named axis value, when the word is about a position rather than a direction. */
function set(candidate: Candidate, axis: string, to: string): Move[] {
  const from = candidate.axes[axis] ?? ''
  if (from === to) return []
  candidate.axes[axis] = to
  return [{ field: `axes.${axis}`, from, to }]
}

/** One step along the loudness scale the engine documents: none < ink < low < medium < high. */
function budget(candidate: Candidate, direction: 1 | -1): Move[] {
  const from = candidate.chromaBudget
  const index = CHROMA_BUDGETS.indexOf(from as (typeof CHROMA_BUDGETS)[number])
  if (index < 0) return []
  const next = CHROMA_BUDGETS[Math.min(CHROMA_BUDGETS.length - 1, Math.max(0, index + direction))]
  if (next === undefined || next === from) return []
  candidate.chromaBudget = next
  return [{ field: 'palette.chromaBudget', from, to: next }]
}

/** The hue bands that the two temperature words, warm and cool, refer to. */
const WARM_BAND = 45
const COOL_BAND = 225

/** Half-way to the band centre along the shorter arc, so the move is bounded and reversible. */
function towards(hue: number, band: number): number {
  const delta = ((band - hue + 540) % 360) - 180
  return Math.round((hue + delta / 2 + 360) % 360)
}

function temperature(candidate: Candidate, band: number, tintStep: number): Move[] {
  const moves: Move[] = []

  const hue = towards(candidate.accentHue, band)
  if (hue !== candidate.accentHue) {
    moves.push({ field: 'palette.accentHue', from: String(candidate.accentHue), to: String(hue) })
    candidate.accentHue = hue
  }

  const tint = Math.min(
    MAX_NEUTRAL_TINT,
    Math.max(0, Number((candidate.neutralTint + tintStep).toFixed(3))),
  )
  if (tint !== candidate.neutralTint) {
    moves.push({
      field: 'palette.neutralTint',
      from: String(candidate.neutralTint),
      to: String(tint),
    })
    candidate.neutralTint = tint
  }

  return moves
}

function font(
  candidate: Candidate,
  slot: SlotName,
  family: string,
  fallback?: FallbackClass,
): Move[] {
  const from = candidate.fonts[slot]?.family ?? 'unset'
  candidate.fonts[slot] = fallback === undefined ? { family } : { family, fallback }
  return from === family ? [] : [{ field: `fonts.${slot}`, from, to: family }]
}

/** A corner class pointed at a radius step, from the step the assignment map gives it. */
function corner(candidate: Candidate, cls: CornerClass, to: string): Move[] {
  const from = candidate.corners[cls] ?? RADIUS_ASSIGNMENT_DEFAULT[cls]
  if (from === to) return []
  candidate.corners[cls] = to
  return [{ field: `overrides.assign.radius.${cls}`, from, to }]
}

/**
 * The title steps one hundred heavier, up to the heaviest weight a heading takes. The weight
 * they start from is the one a word already set, or the one the type personality derives.
 */
function heavierTitles(candidate: Candidate): Move[] {
  const from =
    candidate.titleWeight ?? deriveNonColorTokens(candidate.axes as Axes).text['2xl'].weight
  const to = Math.min(HEADING_WEIGHT_RANGE.max, from + 100)
  if (to === from) return []
  candidate.titleWeight = to
  return [{ field: 'overrides.type.titleWeight', from: String(from), to: String(to) }]
}

/** Why a pill is a corner class's step and not the geometry axis. */
const PILL_WHY =
  'A pill is the controls’ corner, not the geometry: every control’s corner class points at the ' +
  'pill step, and cards, dialogs and badges keep the corners the geometry gives them.'

/** The spellings of a pill, which open the corner words and phrases alike. */
const PILL_WORDS = ['pill', 'pills', 'capsule', 'capsules'] as const

/**
 * The table. **This is the tool's whole vocabulary**, with `PHRASES` below: every
 * word an intent may contain and exactly what it does. It is data instead of a chain of `if`s
 * because it is published. The tool's description is built from it, so an
 * agent is told which words it may use, and a word not on this list can only
 * come back `unmapped`.
 *
 * Moves are applied **in the order the words appear in the intent**, so a
 * contradiction resolves the way a sentence does: "calmer but bolder" ends
 * bolder. Every move is a bounded step, not a jump, so "calmer, and calmer
 * again" has an effect.
 */
export const PROJECTIONS: readonly Projection[] = [
  {
    words: ['calm', 'calmer', 'quiet', 'quieter', 'restrained', 'understated', 'subtle'],
    why: 'Calm is less of three things at once: less movement, less decoration, less colour.',
    apply: (candidate, catalogue) => [
      ...step(candidate, catalogue, 'motionTemperament', -1),
      ...step(candidate, catalogue, 'ornament', -1),
      ...budget(candidate, -1),
      ...set(candidate, 'colorStrategy', 'quiet'),
    ],
  },
  {
    words: ['bold', 'bolder', 'loud', 'louder', 'vivid', 'energetic', 'expressive'],
    why: 'The inverse of calm, along the same three scales.',
    apply: (candidate, catalogue) => [
      ...step(candidate, catalogue, 'motionTemperament', 1),
      ...budget(candidate, 1),
      ...set(candidate, 'colorStrategy', 'tinted'),
    ],
  },
  {
    words: ['editorial', 'magazine', 'literary', 'bookish'],
    why: 'An editorial voice is a type decision first: the editorial personality, and the display slot in the catalogue’s own editorial face.',
    apply: (candidate, catalogue) => [
      ...set(candidate, 'typePersonality', 'editorial'),
      ...(catalogue.editorialDisplay === null
        ? []
        : font(candidate, 'display', catalogue.editorialDisplay)),
    ],
  },
  {
    words: ['technical', 'developer', 'terminal', 'engineering'],
    why: 'A technical voice sets the mono personality and puts the mono face in the display slot; sharp geometry goes with it.',
    apply: (candidate) => [
      ...set(candidate, 'typePersonality', 'mono'),
      ...font(candidate, 'display', candidate.fonts.mono.family),
      ...set(candidate, 'geometry', 'sharp'),
    ],
  },
  {
    words: ['friendly', 'friendlier', 'playful', 'approachable'],
    why: 'Friendliness is shape and movement rather than colour: rounder corners, more motion.',
    apply: (candidate, catalogue) => [
      ...set(candidate, 'geometry', 'round'),
      ...step(candidate, catalogue, 'motionTemperament', 1),
    ],
  },
  {
    words: ['serious', 'formal', 'corporate', 'institutional'],
    why: 'Crisp geometry and the minimum ornament a system can have while still having one.',
    apply: (candidate) => [
      ...set(candidate, 'geometry', 'crisp'),
      ...set(candidate, 'ornament', 'minimal'),
    ],
  },
  {
    words: ['warm', 'warmer', 'paper', 'amber', 'cosy'],
    why: 'Warmth is a hue band plus a warmer neutral: the accent moves toward the amber band and the neutral ramp takes more of it.',
    apply: (candidate) => temperature(candidate, WARM_BAND, 0.005),
  },
  {
    words: ['cool', 'cooler', 'icy', 'glacial'],
    why: 'The same move toward the blue band, with the neutral tint eased back.',
    apply: (candidate) => temperature(candidate, COOL_BAND, -0.005),
  },
  {
    words: ['dense', 'denser', 'compact', 'efficient'],
    why: 'Density is space and control size, never the type scale.',
    apply: (candidate, catalogue) => step(candidate, catalogue, 'density', -1),
  },
  {
    words: ['spacious', 'airy', 'airier', 'roomy', 'generous'],
    why: 'The other direction along the same axis.',
    apply: (candidate, catalogue) => step(candidate, catalogue, 'density', 1),
  },
  {
    words: ['flat', 'flatter'],
    why: 'A flat system separates resting surfaces with borders rather than with shadow.',
    apply: (candidate) => set(candidate, 'depth', 'flat'),
  },
  {
    words: ['layered', 'elevated', 'lifted'],
    why: 'The depth axis at its other end — surfaces that rest on the page rather than in it.',
    apply: (candidate) => set(candidate, 'depth', 'elevated'),
  },
  {
    words: ['glass', 'glassy', 'glassmorphic', 'frosted', 'translucent'],
    why:
      'Depth as material: transient panes go translucent and blur their backdrop, with the ' +
      'glass law holding text over worst-case backdrops.',
    apply: (candidate) => set(candidate, 'depth', 'glass'),
  },
  {
    words: ['outlined', 'sticker', 'stickers', 'cartoon', 'cartoony', 'comic', 'brutalist'],
    why:
      'Depth as an outline: every surface and control takes a 2px outline, and a raised ' +
      'surface casts a hard copy of itself, offset with no blur.',
    apply: (candidate) => set(candidate, 'depth', 'outlined'),
  },
  {
    words: ['sharp', 'sharper', 'angular', 'geometric'],
    nouns: ['corners', 'corner', 'edges'],
    why: 'Geometry at zero radius.',
    apply: (candidate) => set(candidate, 'geometry', 'sharp'),
  },
  {
    words: ['rounded', 'round', 'rounder'],
    nouns: ['corners', 'corner', 'edges'],
    /*
     * `soft` is deliberately absent. It names a value on *two* axes (geometry
     * and contrast temperament), so it would have to be guessed, and this
     * table's rule is that such a word stays unmapped.
     */
    why: 'Geometry at its roundest.',
    apply: (candidate) => set(candidate, 'geometry', 'round'),
  },
  {
    // The roundest geometry is a 12px control corner, not a capsule, so a pill is not geometry.
    words: PILL_WORDS,
    nouns: [
      'button',
      'buttons',
      'control',
      'controls',
      'field',
      'fields',
      'input',
      'inputs',
      'shaped',
    ],
    why: PILL_WHY,
    apply: (candidate) => corner(candidate, 'control', 'pill'),
  },
  {
    words: ['stark', 'starker', 'contrasty', 'punchy'],
    why: 'Contrast temperament decides how far the text and border families sit from their surfaces.',
    apply: (candidate) => set(candidate, 'contrastTemperament', 'stark'),
  },
  {
    words: ['gentle', 'gentler', 'hazy'],
    why: 'The soft end of the same axis. Still lawful — the contrast floors are enforced under every temperament.',
    apply: (candidate) => set(candidate, 'contrastTemperament', 'soft'),
  },
  {
    words: ['monochrome', 'achromatic', 'greyscale', 'colourless', 'colorless'],
    why: 'The zero budget: the accent family derives from the neutral ramp, and the status lamps stay lit anyway.',
    apply: (candidate) => {
      const from = candidate.chromaBudget
      candidate.chromaBudget = 'none'
      return from === 'none' ? [] : [{ field: 'palette.chromaBudget', from, to: 'none' }]
    },
  },
  {
    words: ['ink', 'inky', 'newsprint'],
    why: 'A hue held to a whisper rather than the absence of one.',
    apply: (candidate) => {
      const from = candidate.chromaBudget
      candidate.chromaBudget = 'ink'
      return from === 'ink' ? [] : [{ field: 'palette.chromaBudget', from, to: 'ink' }]
    },
  },
  {
    words: ['grain', 'grainy', 'textured'],
    why: 'Texture is ornament, so it is that axis and not a ninth one.',
    apply: (candidate) => set(candidate, 'ornament', 'grain'),
  },
  {
    words: ['grid', 'gridded', 'blueprint'],
    why: 'The other textured position on the ornament axis.',
    apply: (candidate) => set(candidate, 'ornament', 'grid'),
  },
  {
    words: ['still', 'motionless', 'static'],
    why: '“None” means none, including the delays a stagger is made of.',
    apply: (candidate) => set(candidate, 'motionTemperament', 'none'),
  },
  {
    words: ['bouncy', 'springy', 'lively', 'peppy'],
    why: 'Bounce is movement, so the motion temperament goes to its most expressive value.',
    apply: (candidate) => set(candidate, 'motionTemperament', 'expressive'),
  },
  {
    words: ['dark', 'darker', 'night', 'nocturnal'],
    why: 'The mode a first visit opens in, whatever the device’s mode. Both modes are always emitted; this is the default.',
    apply: (candidate) => {
      const from = candidate.defaultMode
      candidate.defaultMode = 'dark'
      return from === 'dark' ? [] : [{ field: 'defaultMode', from, to: 'dark' }]
    },
  },
  {
    // Not `light`, which can mean a weight, a mode or a tint. `daylight` has one
    // meaning.
    words: ['daylight', 'daytime'],
    why: 'The other fixed default mode. Without either word the proposal keeps its starting system’s, which may follow the device.',
    apply: (candidate) => {
      const from = candidate.defaultMode
      candidate.defaultMode = 'light'
      return from === 'light' ? [] : [{ field: 'defaultMode', from, to: 'light' }]
    },
  },
  {
    words: ['gradient', 'duotone', 'blended'],
    why:
      'Seeds the partner hue gradient roles run to, 40° on from the accent, unless a colour ' +
      'named before it already did. Without one every gradient role resolves to its own solid.',
    apply: (candidate) => {
      if (candidate.gradientNamed === true) return []
      const to = (candidate.accentHue + 40) % 360
      const from = candidate.gradientHue
      candidate.gradientHue = to
      return from === to
        ? []
        : [
            {
              field: 'palette.gradientHue',
              from: from === undefined ? 'none' : String(from),
              to: String(to),
            },
          ]
    },
  },
] as const

/**
 * The phrases, read before the table above. Each word and noun pair selects one phrase at most,
 * and a phrase's first word may also be a word of the table: alone, it keeps the table's meaning.
 */
export const PHRASES: readonly Phrase[] = [
  {
    words: ['bold', 'bolder', 'heavy', 'heavier'],
    nouns: ['headings', 'heading', 'titles', 'title', 'headlines', 'headline'],
    why:
      'How heavy headings are is the system’s title weight, not loudness: each time it is written ' +
      `the title steps are drawn one hundred heavier, up to ${HEADING_WEIGHT_RANGE.max}, and the ` +
      'heading slot’s family must ship the weight.',
    apply: (candidate) => heavierTitles(candidate),
  },
  {
    words: PILL_WORDS,
    nouns: ['badges', 'badge', 'tags', 'tag'],
    why:
      'Badges and tags take the detail corner class, so pill badges point that class at the pill ' +
      'step and leave the controls’ corners as they are.',
    apply: (candidate) => corner(candidate, 'detail', 'pill'),
  },
] as const

/**
 * Words that carry no design decision, so they are neither mapped nor
 * reported. Listing them avoids guessing at them, and avoids hiding a real miss
 * such as "zesty" among articles. "More" is here because every word in the
 * table already means more of itself: "more editorial" is "editorial".
 */
export const IGNORED: readonly string[] = [
  'a',
  'an',
  'and',
  'the',
  'but',
  'or',
  'with',
  'without',
  'more',
  'make',
  'made',
  'making',
  'it',
  'this',
  'that',
  'feel',
  'feels',
  'feeling',
  'look',
  'looks',
  'looking',
  'like',
  'want',
  'should',
  'be',
  'is',
  'to',
  'of',
  'for',
  'in',
  'on',
  'something',
  'please',
  'i',
  'we',
  'my',
  'our',
  'system',
  'theme',
  'palette',
  'design',
]

/** Why a word that asks for part of a move moves nothing. */
const SMALLER =
  'a degree: a word here moves its axis one whole step or sets one value, never part of one, ' +
  'so name the value meant as <axis>=<value>'

/** Why a word that asks for more than one move moves nothing. */
const LARGER =
  'a degree: a word here moves its axis one step each time it is written or sets one value, ' +
  'so write the word again, or name the value meant as <axis>=<value>'

/**
 * Words of degree, each with why the table cannot express it. A word in the
 * table moves its axis one step or sets it to one value, so "slightly rounded"
 * reads as "rounded", the roundest geometry, and "less calm" as "calm". A
 * degree word is reported in `unmapped`, and its reason in `unread`, so a
 * reader knows that it moved nothing.
 */
export const DEGREES: Readonly<Record<string, string>> = {
  less:
    'a degree: it does not turn the word after it around, which still moves its own way, so ' +
    'use the opposite word, or name the value meant as <axis>=<value>',
  slightly: SMALLER,
  somewhat: SMALLER,
  bit: SMALLER,
  little: SMALLER,
  very: LARGER,
  much: LARGER,
}

/**
 * An exact value, `<axis>=<value>`: an axis's name, then the value, to the
 * next space, comma or semicolon. Every other word is a run of letters, as
 * the table reads words, so punctuation and digits split rather than hide one.
 */
const TOKEN = /([A-Za-z][A-Za-z0-9]*)=([^\s,;]*)|[A-Za-z]+/g

const IGNORED_SET = new Set(IGNORED)
const BY_WORD = new Map<string, Projection>(
  PROJECTIONS.flatMap((projection) => projection.words.map((word) => [word, projection] as const)),
)

/** A piece of the intent: a word, an exact value, or a colour written as CSS writes one. */
interface Token {
  /** As written. */
  text: string
  /** Where it starts in the intent. */
  index: number
  /** For `<axis>=<value>`: the axis and the value, as written. */
  exact?: { axis: string; value: string }
  /** For a colour literal: its `#rrggbb`. */
  hex?: string
}

/**
 * The intent's tokens in the order written. A colour literal is read first and blanked, so
 * `#ff69b4` is one colour and not the words `ff` and `b`.
 */
function tokensOf(intent: string): Token[] {
  const literals = colourLiterals(intent)
  let blanked = intent
  for (const { start, end } of literals) {
    blanked = blanked.slice(0, start) + ' '.repeat(end - start) + blanked.slice(end)
  }
  const words: Token[] = [...blanked.matchAll(TOKEN)].map((match) => ({
    text: match[0],
    index: match.index ?? 0,
    ...(match[1] === undefined ? {} : { exact: { axis: match[1], value: match[2] ?? '' } }),
  }))
  const colours: Token[] = literals.map(({ start, written, hex }) => ({
    text: written,
    index: start,
    hex,
  }))
  return [...words, ...colours].sort((a, b) => a.index - b.index)
}

/**
 * `<axis>=<value>` applied: the axis set to the value, when the catalogue has
 * both, or why it moved nothing. The axis and its values are the registry's
 * (`catalogue.ladders`), matched without regard to case, so `polymorph axes`
 * and `get_theme_axes` list every lawful one.
 */
function exact(
  candidate: Candidate,
  catalogue: Catalogue,
  axisWritten: string,
  valueWritten: string,
): { entry: RationaleEntry; value: string } | { why: string } {
  const axes = Object.keys(catalogue.ladders)
  const axis = axes.find((name) => name.toLowerCase() === axisWritten.toLowerCase())
  if (axis === undefined)
    return { why: `no axis is called ${axisWritten} — the axes are ${axes.join(', ')}` }
  const ladder = catalogue.ladders[axis] ?? []
  const value = ladder.find((entry) => entry.toLowerCase() === valueWritten.toLowerCase())
  if (value === undefined) return { why: `${axis} takes ${ladder.join(', ')}` }
  return {
    value,
    entry: {
      word: `${axis}=${value}`,
      why: `A value named exactly, from the ones ${axis} takes: ${ladder.join(', ')}.`,
      moves: set(candidate, axis, value),
    },
  }
}

/** A phrase as the tool's description publishes it: its first word, then its first noun. */
export function phraseHead(phrase: Phrase): string {
  return `${phrase.words[0] ?? ''} ${phrase.nouns[0] ?? ''}`
}

/** The canonical word of each entry, then each phrase, which the tool's description publishes. */
export function vocabulary(): string[] {
  return [
    ...PROJECTIONS.map((projection) => projection.words[0] as string),
    ...PHRASES.map(phraseHead),
  ]
}

/** The phrase a word and the noun after it make, if any. */
function phraseOf(word: string, noun: string): Phrase | undefined {
  return PHRASES.find((phrase) => phrase.words.includes(word) && phrase.nouns.includes(noun))
}

/**
 * A word token straight after another, with nothing between them but spaces or a hyphen. `end`
 * is where the first ends when it is longer than its token, as "Baloo 2" is.
 */
function besideNext(
  tokens: readonly Token[],
  at: number,
  intent: string,
  end?: number,
): string | undefined {
  const current = tokens[at]
  const next = tokens[at + 1]
  if (current === undefined || next === undefined) return undefined
  if (next.exact !== undefined || next.hex !== undefined) return undefined
  const from = end ?? current.index + current.text.length
  return /^[\s-]+$/.test(intent.slice(from, next.index)) ? next.text.toLowerCase() : undefined
}

/** A value of a record keyed by words, for its own keys only: "constructor" is a word. */
function own<T>(record: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined
}

/* -------------------------------------------------------------------------- */
/* Colours                                                                    */
/* -------------------------------------------------------------------------- */

/** Under this chroma a colour has no hue worth seeding a palette from. */
const SEEDABLE_ACCENT_CHROMA = 0.02

/** What the words have seeded so far: the accent and the gradient's partner take one colour each. */
interface Seeding {
  colours: number
  /** Families written alone: the first fills the body, the second the headings. */
  families: number
  /** A word gave the headings a face, which a later family alone keeps. */
  headingNamed: boolean
}

/** A palette seed set to a value, and the move, if it changed. */
function seed(
  candidate: Candidate,
  field: 'accentHue' | 'gradientHue' | 'neutralHue' | 'neutralTint',
  to: number,
): Move[] {
  const from = candidate[field]
  if (from === to) return []
  candidate[field] = to
  return [
    {
      field: `palette.${field}`,
      from: from === undefined ? 'unset' : String(from),
      to: String(to),
    },
  ]
}

/** The colour that starts at `at`: a literal, a two-word name, a modifier and a name, or a name. */
function colourAt(
  tokens: readonly Token[],
  at: number,
  intent: string,
): { hex: string; last: number } | undefined {
  const token = tokens[at]
  if (token === undefined || token.exact !== undefined) return undefined
  if (token.hex !== undefined) return { hex: token.hex, last: at }
  const word = token.text.toLowerCase()
  const next = besideNext(tokens, at, intent)
  if (next !== undefined) {
    const pair = own(COLOUR_NAMES, `${word} ${next}`)
    if (pair !== undefined) return { hex: pair, last: at + 1 }
    const qualified = own(COLOUR_NAMES, next)
    if (qualified !== undefined && COLOUR_MODIFIERS.includes(word)) {
      return { hex: qualified, last: at + 1 }
    }
  }
  const named = own(COLOUR_NAMES, word)
  return named === undefined ? undefined : { hex: named, last: at }
}

/** Why a colour after the accent and the partner moves nothing. */
const THIRD_COLOUR =
  'a palette seeds two brand hues, the accent and the gradient’s partner, and both are named: ' +
  'pin a third colour to a role (`pins`), or name it before a page noun ("cream background") ' +
  'for the neutrals'

/** What a colour with no hue can still say, which a word for it moves nothing toward. */
const NO_HUE =
  'a palette with no hue is chromaBudget none (`monochrome`), and a page with none is a ' +
  'neutral ramp with no tint ("white background")'

/**
 * A colour read into the palette. A colour named before a page noun, or one too pale to carry a
 * fill with a label on it, seeds the neutrals. Otherwise the first colour seeds the accent, and
 * neutrals that took the accent's hue keep taking it; the second seeds the gradient's partner;
 * a third has no seed left. A budget with no colour to show a hue (none, ink) is raised to
 * medium.
 */
function colourMoves(
  candidate: Candidate,
  reading: ColourReading,
  label: string,
  page: boolean,
  seeding: Seeding,
): { moves: Move[]; why: string } | { unread: string } {
  const named = `${label} is hue ${reading.hue}°`
  if (page || reading.pale) {
    const tint = Math.min(MAX_NEUTRAL_TINT, Number(reading.chroma.toFixed(3)))
    return {
      moves: [
        ...seed(candidate, 'neutralHue', reading.hue),
        ...seed(candidate, 'neutralTint', tint),
      ],
      why:
        `${named}, read as the page: the neutral ramp takes its hue, and its chroma up to the ` +
        `most a neutral carries (${MAX_NEUTRAL_TINT}).` +
        (page
          ? ''
          : ' It is too pale to carry a fill with a label on it, so it is the page and not the accent.'),
    }
  }
  if (reading.chroma < SEEDABLE_ACCENT_CHROMA) {
    return { unread: `${label} is almost grey, so it has no hue to seed: ${NO_HUE}` }
  }
  if (seeding.colours >= 2) return { unread: THIRD_COLOUR }

  const first = seeding.colours === 0
  seeding.colours += 1
  const moves: Move[] = []
  if (first) {
    const before = candidate.accentHue
    moves.push(...seed(candidate, 'accentHue', reading.hue))
    if (candidate.neutralHue === before) moves.push(...seed(candidate, 'neutralHue', reading.hue))
  } else {
    moves.push(...seed(candidate, 'gradientHue', reading.hue))
    candidate.gradientNamed = true
  }
  const raised = candidate.chromaBudget === 'none' || candidate.chromaBudget === 'ink'
  if (raised) {
    moves.push({ field: 'palette.chromaBudget', from: candidate.chromaBudget, to: 'medium' })
    candidate.chromaBudget = 'medium'
  }
  const why = first
    ? `${named}. The first colour named seeds the accent. The accent fill takes the lightness ` +
      'and chroma its label’s contrast floor allows, so a light colour such as yellow is drawn ' +
      'darker; to keep the colour itself, pin it (`pins`).'
    : `${named}. The second colour named seeds the partner hue gradient roles run to from the ` +
      'accent (`gradientHue`).'
  return {
    moves,
    why: raised
      ? `${why} The budget had no colour to show a hue with, so it is raised to medium.`
      : why,
  }
}

/* -------------------------------------------------------------------------- */
/* Fonts                                                                      */
/* -------------------------------------------------------------------------- */

/** The nouns that name a font slot, and the slots each fills. */
const SLOT_NOUNS: Readonly<Record<string, readonly SlotName[]>> = {
  body: ['body'],
  heading: ['heading', 'display'],
  headings: ['heading', 'display'],
  title: ['heading', 'display'],
  titles: ['heading', 'display'],
  headline: ['heading', 'display'],
  headlines: ['heading', 'display'],
  display: ['display'],
}

/** The slot nouns a family may take, the mono slot's included. */
const FAMILY_SLOT_NOUNS: Readonly<Record<string, readonly SlotName[]>> = {
  ...SLOT_NOUNS,
  mono: ['mono'],
  code: ['mono'],
}

/** Nouns that name type as a whole: a face named before one is read as written alone. */
const TYPE_NOUNS: readonly string[] = [
  'type',
  'typeface',
  'typefaces',
  'font',
  'fonts',
  'lettering',
  'letters',
  'letterforms',
  'typography',
]

/** The nouns after which a capitalised word is a family's name. */
const FAMILY_HINTS: readonly string[] = [...TYPE_NOUNS, 'heading', 'headings', 'body']

/** The words of a mood of type, and the catalogue's mood each reads as. */
const MOODS: Readonly<Record<string, FontMood>> = {
  rounded: 'rounded',
  geometric: 'geometric',
  grotesque: 'grotesque',
  grotesk: 'grotesque',
  humanist: 'humanist',
  serif: 'serif',
  mono: 'mono',
  monospace: 'mono',
  monospaced: 'mono',
}

/** Moods of type the font catalogue has no family for. */
const FACELESS: readonly string[] = ['handwritten', 'script', 'cursive', 'calligraphic']

/** Why a family the catalogue lacks, or a mood it has no face for, moves nothing. */
const UNMEASURED =
  `the font catalogue measures ${FONT_CATALOGUE.map((font) => font.family.replace(/ Variable$/, '')).join(', ')}; ` +
  'a system file may name any other family, with its metrics (`fonts.body.metrics`) for the ' +
  'fallback face'

/**
 * Each family of the font catalogue as an intent writes it: its name without "Variable", with
 * the number after it optional ("Baloo" or "Baloo 2"). Longest first, so "Geist Mono" is not
 * read as "Geist".
 */
const FAMILIES = FONT_CATALOGUE.map((font) => {
  const words = font.family.replace(/ Variable$/, '').split(' ')
  const last = words.at(-1) ?? ''
  const numbered = /^\d+$/.test(last)
  const stem = (numbered ? words.slice(0, -1) : words).join('[\\s-]+')
  const number = numbered ? `(?:[\\s-]*${last})?` : ''
  return { font, pattern: new RegExp(`^${stem}${number}(?:[\\s-]+variable)?\\b`, 'i') }
}).sort((a, b) => b.font.family.length - a.font.family.length)

/**
 * The catalogue family written at `at`, with a capital as its name is spelled, its last token,
 * and where its name ends: a number in a name ("Baloo 2") is not a token.
 */
function familyAt(
  tokens: readonly Token[],
  at: number,
  intent: string,
): { font: CatalogueFont; last: number; end: number } | undefined {
  const token = tokens[at]
  if (token === undefined || token.exact !== undefined || token.hex !== undefined) return undefined
  if (!/^[A-Z]/.test(token.text)) return undefined
  const rest = intent.slice(token.index)
  for (const { font, pattern } of FAMILIES) {
    const match = pattern.exec(rest)
    if (match === null) continue
    const end = token.index + match[0].length
    let last = at
    while ((tokens[last + 1]?.index ?? end) < end) last += 1
    return { font, last, end }
  }
  return undefined
}

/**
 * A family put in the slots a noun after it names. Written alone, the first family takes the
 * body and display slots and the headings follow the body; a second takes the headings and the
 * display steps; a monospaced family takes the mono slot. A family in the body slot sets the type
 * personality to the family's, so the weights and the tracking suit the face.
 */
function faceMoves(
  candidate: Candidate,
  face: CatalogueFont,
  asked: readonly SlotName[] | null,
  seeding: Seeding,
): { moves: Move[]; why: string } {
  const written = face.family.replace(/ Variable$/, '')
  let slots: readonly SlotName[]
  let why: string
  if (asked !== null) {
    slots = asked
    why = `${written}, a family the font catalogue measures, in the ${slots.join(' and ')} ${slots.length === 1 ? 'slot' : 'slots'}.`
  } else if (face.personality === 'mono') {
    slots = ['mono']
    why = `${written} is monospaced, so it takes the mono slot.`
  } else if (seeding.families === 0) {
    slots = ['body', 'display']
    why = `${written}, the first family named, takes the body and display slots, and the headings follow the body.`
  } else {
    slots = ['heading', 'display']
    why = `${written}, a second family, takes the headings and the display steps, and the first keeps the body.`
  }
  if (asked === null && face.personality !== 'mono') seeding.families += 1

  const moves: Move[] = []
  for (const slot of slots) moves.push(...font(candidate, slot, face.family, face.fallback))
  if (slots.includes('heading')) seeding.headingNamed = true
  const heading = candidate.fonts.heading
  if (asked === null && slots.includes('body') && heading !== undefined && !seeding.headingNamed) {
    moves.push({ field: 'fonts.heading', from: heading.family, to: 'unset' })
    delete candidate.fonts.heading
  }
  if (slots.includes('body')) {
    moves.push(...set(candidate, 'typePersonality', face.personality))
    why += ` A family in the body slot sets the type personality to its own (${face.personality}).`
  }
  return { moves, why }
}

/** A mood of type read into the font slots: the catalogue's first family with the mood. */
function moodMoves(
  candidate: Candidate,
  mood: FontMood,
  noun: string,
  seeding: Seeding,
): { moves: Move[]; why: string } {
  const slots = own(SLOT_NOUNS, noun) ?? null
  if (mood === 'mono' && slots === null) {
    return {
      moves: [
        ...set(candidate, 'typePersonality', 'mono'),
        ...font(candidate, 'display', candidate.fonts.mono.family, 'mono'),
      ],
      why:
        'Monospaced type is the mono personality with the mono face in the display slot; the ' +
        'body keeps its face, which is set for reading.',
    }
  }
  const face = FONT_CATALOGUE.find((entry) => entry.moods.includes(mood)) as CatalogueFont
  const applied = faceMoves(candidate, face, slots, seeding)
  return {
    moves: applied.moves,
    why: `Type that is ${mood}: the font catalogue’s first ${mood} family. ${applied.why}`,
  }
}

/**
 * The noun of type a mood word governs: within the next three words, with only spaces or
 * hyphens between, so "rounded friendly type" is rounded type and "rounded corners" is not.
 */
function typeNounAfter(
  tokens: readonly Token[],
  at: number,
  intent: string,
): { noun: string; at: number } | undefined {
  for (let next = at; next < at + 3; next += 1) {
    const noun = besideNext(tokens, next, intent)
    if (noun === undefined) return undefined
    if (TYPE_NOUNS.includes(noun) || own(SLOT_NOUNS, noun) !== undefined) {
      return { noun, at: next + 1 }
    }
  }
  return undefined
}

/* -------------------------------------------------------------------------- */
/* The product's name                                                         */
/* -------------------------------------------------------------------------- */

/** The product's name as a system file takes it: kebab-case, from its first letter. */
export function productSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^[^a-z]+|-+$/g, '')
}

/** A capitalised word, and the capitalised words after it: a proper name. */
const PROPER = String.raw`[A-Z][\w'’-]*(?:[ \t]+[A-Z][\w'’-]*)*`

/**
 * Where an intent names its product: after "called" or "named", in quotes after "for", or after
 * "for" as capitalised words that end the phrase ("for Classmates,"). "For Indian schools" names
 * no product, because a lowercase word follows the capitalised one.
 */
const NAMINGS: readonly RegExp[] = [
  new RegExp(String.raw`\b(?:called|named)\s+["“‘']?(${PROPER})["”’']?`),
  /\bfor\s+["“‘]([^"”’]+)["”’]/,
  new RegExp(String.raw`\bfor\s+(${PROPER})(?=[ \t]*(?:[,.;:!?]|$))`),
]

/** The product's name an intent gives, and where it is written, its introducing word included. */
function nameIn(intent: string): { name: string; start: number; end: number } | undefined {
  for (const pattern of NAMINGS) {
    const match = pattern.exec(intent)
    if (match?.[1] !== undefined) {
      return { name: match[1], start: match.index, end: match.index + match[0].length }
    }
  }
  return undefined
}

/* -------------------------------------------------------------------------- */
/* The tool                                                                   */
/* -------------------------------------------------------------------------- */

/** A house system as the catalogue publishes it: the fields a proposal starts from. */
export interface HouseSystem {
  name: string
  /** Every axis, by name, as its value's string. */
  axes: Readonly<Record<string, string>>
  /** The webfonts its font slots need, one entry per family, with the slots each serves. */
  fonts: readonly { family: string; roles: readonly string[] }[]
  /** The palette the system wears unless another is named. */
  defaultPalette: string
  defaultMode: string
  /** `designed` for a system made to be worn as it is. */
  kind: string
}

/** A house palette as the catalogue publishes it: its seeds. */
export interface HousePalette {
  name: string
  accentHue: number
  gradientHue?: number
  neutralHue?: number
  neutralTint: number
  chromaBudget: string
}

/**
 * What a proposal reads: the axes and their values, and the house systems and palettes. The
 * registry's `theme` catalogue has these fields, so a server passes `registry.theme`, and a page
 * passes the same fields from the registry it loaded.
 */
export interface HouseCatalogue {
  axes: readonly { name: string; values: readonly string[] }[]
  systems: readonly HouseSystem[]
  palettes: readonly HousePalette[]
}

export interface ProposeArgs {
  intent: string
  basedOn?: { system?: string; palette?: string }
  /**
   * A brand's exact colours, as a palette's `pins`: per mode, a colour for each
   * role the brand states. They are written into the proposed palette as given,
   * and the accent and neutral seeds are read from them (`seedFromPins`).
   */
  pins?: unknown
  /**
   * The product's name, which the system and the palette take in kebab-case.
   * Omitted, a name the intent gives ("for Classmates", "called Classmates"),
   * or else the starting system's name and the first two words.
   */
  name?: string
}

export interface RationaleEntry {
  /**
   * The word as the caller wrote it (lowercased), or an exact value as
   * `<axis>=<value>` in the catalogue's spelling.
   */
  word: string
  /** The table's sentence for it. */
  why: string
  /** What it changed. Empty means the draft already had those values. */
  moves: Move[]
}

/** A word that moved nothing although the table read it, and why. */
export interface UnreadEntry {
  /** The word as the caller wrote it: a word of degree, or `<axis>=<value>`. */
  word: string
  why: string
}

/**
 * What a proposal made of a piece of its intent:
 *
 * - `read`: it moved the proposal, or named values the proposal already had (`rationale`).
 * - `unread`: the table knows it, and it moved nothing (`unread` says why).
 * - `unknown`: the table does not have it.
 * - `ignored`: it carries no design decision ("and", "the", "more").
 * - `name`: the product's name, which both documents take.
 */
export type WordReading = 'read' | 'unread' | 'unknown' | 'ignored' | 'name'

/** A piece of the intent as written, where it is, and what the proposal made of it. */
export interface ReadWord {
  /**
   * As written: a word, words read as one ("bold headings", "hot pink", "Baloo 2"), a colour
   * literal or `<axis>=<value>`.
   */
  text: string
  /** Where it starts in the intent, and where it ends. */
  start: number
  end: number
  reading: WordReading
}

export interface ProposeAnswer {
  /** A complete `design/systems/<name>.json`, schema-valid. */
  system: unknown
  /** A complete `design/palettes/<name>.json`, schema-valid. */
  palette: unknown
  /** Which system and palette the proposal started from, and why that system. */
  basedOn: { system: string; palette: string; why: string }
  rationale: RationaleEntry[]
  /**
   * Words that moved nothing: words the table does not have, words of degree,
   * and exact values whose axis or value the catalogue does not have. Never
   * guessed at.
   */
  unmapped: string[]
  /** The words in `unmapped` that the table read and could not apply, each with why. */
  unread: UnreadEntry[]
  /**
   * Every piece of the intent in the order written, with what the proposal made of it: which
   * words it used, which it knows and could not apply, and which it does not understand.
   */
  words: ReadWord[]
  lawful: boolean
  /** Every reason this pair was refused, in the words of whatever refused it. */
  faults: string[]
  /**
   * What the pair does that its author may not have meant, such as neutrals
   * that take the accent's hue because `neutralHue` is unset. Never a refusal.
   */
  warnings: string[]
}

function catalogueOf(house: HouseCatalogue): Catalogue {
  return {
    ladders: Object.fromEntries(house.axes.map((axis) => [axis.name, [...axis.values]])),
    editorialDisplay:
      house.systems
        .find((system) => system.axes['typePersonality'] === 'editorial')
        ?.fonts.find((requirement) => requirement.roles.includes('display'))?.family ?? null,
  }
}

/**
 * The catalogue publishes a family per *package*, listing the roles it serves.
 * The body family lists `heading` when the system states no heading slot, so a
 * heading family is carried only when it is another family than the body's,
 * and a proposal from a system without the slot has none either.
 */
function fontsOf(system: HouseSystem): Candidate['fonts'] {
  const slots: Candidate['fonts'] = {
    body: { family: '' },
    display: { family: '' },
    mono: { family: '' },
  }
  let heading: string | undefined
  for (const requirement of system.fonts) {
    for (const role of requirement.roles) {
      if (role === 'body' || role === 'display' || role === 'mono') {
        slots[role] = { family: requirement.family }
      }
      if (role === 'heading') heading = requirement.family
    }
  }
  if (heading !== undefined && heading !== slots.body.family) slots.heading = { family: heading }
  return slots
}

/**
 * Where a proposal starts when a system the caller names is not in the catalogue.
 *
 * The first *designed* system in the catalogue, with the palette it declares.
 * It is deliberately not called "the product default". The system a product
 * opens in is set in `design/defaults.json`, which is a decision, not a
 * registry fact, and a front that read it would reach past the catalogue for
 * its answer.
 */
function baseSystem(house: HouseCatalogue): HouseSystem | undefined {
  return house.systems.find((system) => system.kind === 'designed') ?? house.systems[0]
}

function named<T extends { name: string }>(list: readonly T[], name: string): T | undefined {
  return list.find((entry) => entry.name === name)
}

/** `pop` + [calm, editorial] -> `pop-calm-editorial`; both files take the name. */
function proposalName(base: string, words: readonly string[]): string {
  const suffix = words.slice(0, 2).join('-')
  return suffix === '' ? `${base}-variant` : `${base}-${suffix}`
}

/** What the words made of one starting pair. */
interface Projected {
  candidate: Candidate
  rationale: RationaleEntry[]
  unmapped: string[]
  unread: UnreadEntry[]
  /** The canonical word of each table entry and phrase read, for the proposal's name. */
  canonical: string[]
  /** Each piece of the intent and what the words made of it, in the order written. */
  words: ReadWord[]
}

/**
 * The words applied to one starting pair, in the order written, so a later word wins as it does
 * in a sentence. The tokens of a product's name (`skipped`) are not read as words.
 */
function project(
  system: HouseSystem,
  palette: HousePalette,
  intent: string,
  tokens: readonly Token[],
  skipped: ReadonlySet<number>,
  catalogue: Catalogue,
): Projected {
  const candidate: Candidate = {
    axes: { ...system.axes },
    fonts: fontsOf(system),
    defaultMode: system.defaultMode,
    accentHue: palette.accentHue,
    ...(palette.gradientHue === undefined ? {} : { gradientHue: palette.gradientHue }),
    ...(palette.neutralHue === undefined ? {} : { neutralHue: palette.neutralHue }),
    neutralTint: palette.neutralTint,
    chromaBudget: palette.chromaBudget,
    corners: {},
  }

  const rationale: RationaleEntry[] = []
  const unmapped: string[] = []
  const unread: UnreadEntry[] = []
  const canonical: string[] = []
  const seeding: Seeding = { colours: 0, families: 0, headingNamed: false }
  const consumed = new Set(skipped)
  const words: ReadWord[] = []
  const notRead = (word: string, why: string | null) => {
    if (unmapped.includes(word)) return
    unmapped.push(word)
    if (why !== null) unread.push({ word, why })
  }

  // What the words made of the tokens from `first` to `last`, as the caller wrote them. `end` is
  // where they end when the last is shorter than what was read, as "Baloo 2" is.
  const mark = (first: number, last: number, reading: WordReading, end?: number) => {
    const start = tokens[first]?.index ?? 0
    const stop = end ?? (tokens[last]?.index ?? 0) + (tokens[last]?.text.length ?? 0)
    words.push({ text: intent.slice(start, stop), start, end: stop, reading })
  }

  // The words as the caller wrote them, from the first token read to the last.
  const spoken = (first: number, last: number) => {
    const start = tokens[first]?.index ?? 0
    const end = (tokens[last]?.index ?? 0) + (tokens[last]?.text.length ?? 0)
    return intent.slice(start, end).toLowerCase()
  }

  for (let at = 0; at < tokens.length; at += 1) {
    if (consumed.has(at)) {
      if (skipped.has(at)) mark(at, at, 'name')
      continue
    }
    const token = tokens[at] as Token
    if (token.exact !== undefined) {
      // A value written in quotes, or at the end of a sentence, is the value.
      const value = token.exact.value.replace(/[.!?]+$/, '').replace(/^(["'])(.*)\1$/, '$2')
      const applied = exact(candidate, catalogue, token.exact.axis, value)
      if ('why' in applied) {
        notRead(token.text, applied.why)
        mark(at, at, 'unread')
      } else {
        rationale.push(applied.entry)
        if (!canonical.includes(applied.value)) canonical.push(applied.value)
        mark(at, at, 'read')
      }
      continue
    }
    const word = token.text.toLowerCase()
    if (IGNORED_SET.has(word)) {
      mark(at, at, 'ignored')
      continue
    }
    const degree = own(DEGREES, word)
    if (degree !== undefined) {
      notRead(word, degree)
      mark(at, at, 'unread')
      continue
    }

    // A colour, and the page noun after it when there is one.
    const colour = colourAt(tokens, at, intent)
    if (colour !== undefined) {
      const reading = readColour(colour.hex)
      let last = colour.last
      const noun = besideNext(tokens, last, intent)
      const page = noun !== undefined && PAGE_NOUNS.includes(noun)
      if (page) last += 1
      const written = spoken(at, colour.last)
      const label = token.hex === undefined ? `${written} (${colour.hex})` : colour.hex
      const applied =
        reading === null
          ? { unread: `${label} has no hue: ${NO_HUE}` }
          : colourMoves(candidate, reading, label, page, seeding)
      if ('unread' in applied) notRead(spoken(at, last), applied.unread)
      else rationale.push({ word: spoken(at, last), ...applied })
      mark(at, last, 'unread' in applied ? 'unread' : 'read')
      at = last
      continue
    }
    if (ACHROMATIC_NAMES.includes(word)) {
      const noun = besideNext(tokens, at, intent)
      if (noun !== undefined && PAGE_NOUNS.includes(noun)) {
        rationale.push({
          word: spoken(at, at + 1),
          why: 'A page with no hue: the neutral ramp takes no tint.',
          moves: seed(candidate, 'neutralTint', 0),
        })
        mark(at, at + 1, 'read')
        at += 1
      } else {
        notRead(word, `${word} has no hue: ${NO_HUE}`)
        mark(at, at, 'unread')
      }
      continue
    }

    // A family the font catalogue measures, and the slot noun after it when there is one.
    const family = familyAt(tokens, at, intent)
    if (family !== undefined) {
      const noun = besideNext(tokens, family.last, intent, family.end)
      const slots = noun === undefined ? undefined : own(FAMILY_SLOT_NOUNS, noun)
      // Only a monospaced family goes in the mono slot.
      const fits =
        slots !== undefined && (!slots.includes('mono') || family.font.personality === 'mono')
      const read = fits || (noun !== undefined && TYPE_NOUNS.includes(noun))
      const last = read ? family.last + 1 : family.last
      const end = read ? (tokens[last]?.index ?? 0) + (tokens[last]?.text.length ?? 0) : family.end
      rationale.push({
        word: intent.slice(token.index, end).toLowerCase(),
        ...faceMoves(candidate, family.font, fits ? (slots ?? null) : null, seeding),
      })
      mark(at, last, 'read', end)
      at = last
      continue
    }

    // A mood of type: "rounded type", "serif headings".
    const mood = own(MOODS, word)
    if (mood !== undefined || FACELESS.includes(word)) {
      const governed = typeNounAfter(tokens, at, intent)
      if (governed !== undefined) {
        consumed.add(governed.at)
        const phrase = `${word} ${governed.noun}`
        if (mood === undefined)
          notRead(phrase, `the font catalogue has no ${word} face — ${UNMEASURED}`)
        else rationale.push({ word: phrase, ...moodMoves(candidate, mood, governed.noun, seeding) })
        // The noun may stand a word or two after the mood, and each is marked where it stands.
        mark(at, at, mood === undefined ? 'unread' : 'read')
        mark(governed.at, governed.at, mood === undefined ? 'unread' : 'read')
        continue
      }
    }

    // A phrase before the word alone: "bold headings" is a weight, "bold" loudness.
    const noun = besideNext(tokens, at, intent)
    const phrase = noun === undefined ? undefined : phraseOf(word, noun)
    if (phrase !== undefined) {
      rationale.push({
        word: spoken(at, at + 1),
        why: phrase.why,
        moves: phrase.apply(candidate, catalogue),
      })
      const head = phraseHead(phrase).replace(' ', '-')
      if (!canonical.includes(head)) canonical.push(head)
      mark(at, at + 1, 'read')
      at += 1
      continue
    }
    const projection = BY_WORD.get(word)
    if (!projection) {
      // A capitalised word before a noun of type names a family the catalogue does not measure.
      if (/^[A-Z]/.test(token.text) && noun !== undefined && FAMILY_HINTS.includes(noun)) {
        notRead(word, `${token.text} is not a family the font catalogue measures — ${UNMEASURED}`)
        mark(at, at + 1, 'unread')
        at += 1
        continue
      }
      notRead(word, null)
      mark(at, at, 'unknown')
      continue
    }
    // The nouns the word qualifies, written straight after it, are read with it.
    const first = at
    let next = besideNext(tokens, at, intent)
    while (next !== undefined && (projection.nouns ?? []).includes(next)) {
      at += 1
      next = besideNext(tokens, at, intent)
    }
    rationale.push({
      word: spoken(first, at),
      why: projection.why,
      moves: projection.apply(candidate, catalogue),
    })
    const head = projection.words[0] as string
    if (!canonical.includes(head)) canonical.push(head)
    mark(first, at, 'read')
  }

  words.sort((a, b) => a.start - b.start)
  return { candidate, rationale, unmapped, unread, canonical, words: joinedNames(words, intent) }
}

/**
 * The product's name as one piece, with the word that introduces it ("for Classmates", "called
 * Classmates"): the intent names one product, in one run of words.
 */
function joinedNames(words: readonly ReadWord[], intent: string): ReadWord[] {
  const joined: ReadWord[] = []
  for (const word of words) {
    const before = joined.at(-1)
    if (before?.reading === 'name' && word.reading === 'name') {
      joined[joined.length - 1] = {
        ...before,
        text: intent.slice(before.start, word.end),
        end: word.end,
      }
    } else joined.push(word)
  }
  return joined
}

/** The axes whose values are a scale, along which a move counts its steps. */
const SCALES: ReadonlySet<string> = new Set([
  'geometry',
  'depth',
  'density',
  'contrastTemperament',
  'motionTemperament',
])

/** A register's place: its axes and its palette's chroma budget. */
interface Register {
  axes: Readonly<Record<string, string>>
  chromaBudget: string
}

/**
 * How far apart two registers are: the steps along each axis that is a scale, one for each
 * other axis that differs, and the steps along the chroma budget.
 */
function distance(from: Register, to: Register, catalogue: Catalogue): number {
  let steps = 0
  for (const [axis, ladder] of Object.entries(catalogue.ladders)) {
    const a = from.axes[axis] ?? ''
    const b = to.axes[axis] ?? ''
    if (a === b) continue
    steps += SCALES.has(axis) ? Math.abs(ladder.indexOf(b) - ladder.indexOf(a)) : 1
  }
  const budget = (value: string) => CHROMA_BUDGETS.indexOf(value as (typeof CHROMA_BUDGETS)[number])
  return steps + Math.abs(budget(to.chromaBudget) - budget(from.chromaBudget))
}

/**
 * A proposal: the words projected onto a house pair, and the engine's verdict on the result.
 * Nothing here reads a file. A proposal is a projection of the catalogue it is handed plus the
 * engine's verdict on it, so the same words give the same answer in a page and on a server.
 */
export function proposeTheme(house: HouseCatalogue, args: ProposeArgs): ProposeAnswer {
  const faults: string[] = []
  const warnings: string[] = []

  const fallbackSystem = baseSystem(house)
  if (!fallbackSystem) throw new Error('polymorph: the catalogue has no systems to propose from')

  const askedSystem = args.basedOn?.system
  const foundSystem = askedSystem === undefined ? undefined : named(house.systems, askedSystem)
  if (askedSystem !== undefined && foundSystem === undefined) {
    faults.push(
      `no system called "${askedSystem}" — the catalogue has ` +
        `${house.systems.map((entry) => entry.name).join(', ')}`,
    )
  }

  let namedPalette: HousePalette | undefined
  if (args.basedOn?.palette !== undefined) {
    namedPalette = named(house.palettes, args.basedOn.palette)
    if (!namedPalette) {
      faults.push(
        `no palette called "${args.basedOn.palette}" — the catalogue has ` +
          `${house.palettes.map((entry) => entry.name).join(', ')}`,
      )
    }
  }
  const paletteOf = (system: HouseSystem) =>
    namedPalette ?? named(house.palettes, system.defaultPalette)

  const catalogue = catalogueOf(house)
  const tokens = tokensOf(args.intent)
  // The words of a product's name are its name, not design words.
  const given = nameIn(args.intent)
  const skipped = new Set(
    tokens.flatMap((token, at) =>
      given !== undefined && token.index >= given.start && token.index < given.end ? [at] : [],
    ),
  )
  const run = (system: HouseSystem) => {
    const palette = paletteOf(system)
    if (!palette)
      throw new Error('polymorph: the catalogue has no palettes to paint a proposal with')
    return {
      system,
      palette,
      projected: project(system, palette, args.intent, tokens, skipped, catalogue),
    }
  }

  let start: ReturnType<typeof run>
  let why: string
  if (foundSystem !== undefined) {
    start = run(foundSystem)
    why = 'The system named.'
  } else if (askedSystem !== undefined) {
    start = run(fallbackSystem)
    why = `No system is called "${askedSystem}", so the proposal starts from the first designed system.`
  } else {
    // The house register the words move least. Of two the words move alike, the one nearer
    // the first designed system, so a tie brings in no choice a word did not ask for, such as
    // glass. A tie on both keeps the catalogue's order.
    const designed = house.systems.filter((system) => system.kind === 'designed')
    const plainest = {
      axes: fallbackSystem.axes,
      chromaBudget: paletteOf(fallbackSystem)?.chromaBudget ?? '',
    }
    const runs = (designed.length > 0 ? designed : house.systems).map((system) => {
      const tried = run(system)
      const register = { axes: system.axes, chromaBudget: tried.palette.chromaBudget }
      return {
        ...tried,
        steps: distance(register, tried.projected.candidate, catalogue),
        apart: distance(plainest, register, catalogue),
      }
    })
    const closest = runs.reduce((best, entry) =>
      entry.steps < best.steps || (entry.steps === best.steps && entry.apart < best.apart)
        ? entry
        : best,
    )
    start = closest
    why = runs.every((entry) => entry.steps === closest.steps)
      ? 'No system was named, and the words move every house system alike, so the proposal ' +
        'starts from the first designed system.'
      : closest.steps === 0
        ? 'No system was named, so the proposal starts from the house system that already has ' +
          'what the words ask of the axes and the budget.'
        : 'No system was named, so the proposal starts from the house system whose axes and ' +
          `budget the words move least (${closest.steps} ${closest.steps === 1 ? 'step' : 'steps'}).`
  }

  const { system, palette, projected } = start
  const { candidate, rationale, unmapped, unread, canonical, words } = projected

  // The brand's exact colours come last, so the seeds read from them are not
  // moved by a word. Pins the schema refuses are written as given, and
  // admission reports them.
  const pins = args.pins === undefined ? undefined : pinsSchema.safeParse(args.pins)
  if (pins?.success === true) {
    const moves = seedFromPins(candidate, pins.data)
    if (moves.length > 0) {
      rationale.push({
        word: 'pins',
        why:
          'The seeds are read from the pinned colours: the accent hue from the pinned fill, and ' +
          'the neutral hue and tint from the pinned page. The roles that stay derived (the ' +
          'washes, the link colour, the borders) then sit beside the brand’s own colours.',
        moves,
      })
    }
  }

  let name = proposalName(system.name, canonical)
  const asked = args.name ?? given?.name
  if (asked !== undefined) {
    const slug = productSlug(asked)
    if (slug === '') {
      faults.push(
        `the name "${asked}" has no letter to start a system’s name with — a system and a ` +
          'palette are named in kebab-case, such as "classmates"',
      )
    } else name = slug
  }
  const houseNames: [string, readonly { name: string }[]][] = [
    ['system', house.systems],
    ['palette', house.palettes],
  ]
  for (const [kind, list] of houseNames) {
    if (named(list, name)) {
      warnings.push(
        `"${name}" is already a house ${kind}’s name: give the product a name of its own (\`name\`)`,
      )
    }
  }

  const overrides = overridesOf(candidate)

  const systemDocument = {
    name,
    axes: candidate.axes,
    fonts: candidate.fonts,
    // The pair is proposed together, so the system declares its own palette. A
    // `defaultPalette` that named something else would record a decision nobody
    // made.
    defaultPalette: name,
    defaultMode: candidate.defaultMode,
    kind: 'designed',
    // Only what a word set, so a proposal no word moved this way has no `overrides`.
    ...(overrides === undefined ? {} : { overrides }),
  }

  const paletteDocument = {
    name,
    accentHue: candidate.accentHue,
    // Spread conditionally, so an absent seed is an absent key, in the document
    // and in the schema.
    ...(candidate.gradientHue === undefined ? {} : { gradientHue: candidate.gradientHue }),
    ...(candidate.neutralHue === undefined ? {} : { neutralHue: candidate.neutralHue }),
    neutralTint: candidate.neutralTint,
    chromaBudget: candidate.chromaBudget,
    ...(args.pins === undefined ? {} : { pins: args.pins }),
  }

  const judged = verdict(systemDocument, paletteDocument)
  faults.push(...judged.faults)

  return {
    system: systemDocument,
    palette: paletteDocument,
    basedOn: { system: system.name, palette: palette.name, why },
    rationale,
    unmapped,
    unread,
    words,
    lawful: faults.length === 0,
    faults,
    warnings: [...warnings, ...judged.warnings],
  }
}

/** The system's `overrides` the words set, in the document's shape, or `undefined` for none. */
function overridesOf(candidate: Candidate): Record<string, unknown> | undefined {
  const radius = Object.keys(candidate.corners).length === 0 ? undefined : { ...candidate.corners }
  const weight = candidate.titleWeight
  if (radius === undefined && weight === undefined) return undefined
  return {
    ...(radius === undefined ? {} : { assign: { radius } }),
    ...(weight === undefined ? {} : { type: { titleWeight: weight } }),
  }
}

/**
 * Reads the seeds a brand's pins imply, so the derived roles sit beside the
 * pinned ones. The accent hue is the hue of the pinned `accent.bg`, light mode
 * first. The neutral hue and tint are the hue and chroma of the pinned page
 * (`bg.app`, or else `bg.surface`), light mode first: a cream page gives warm
 * greys, and a grey page gives greys with no tint. Stating the neutral hue is
 * also what keeps the neutrals from taking the accent's.
 */
function seedFromPins(candidate: Candidate, pins: Pins): Move[] {
  const moves: Move[] = []

  const fill = pins.light?.['accent.bg'] ?? pins.dark?.['accent.bg']
  const accent = fill === undefined ? null : oklchOf(fill)
  if (accent !== null && accent.h !== null && accent.c >= SEEDABLE_ACCENT_CHROMA) {
    moves.push(...seed(candidate, 'accentHue', Math.round(accent.h) % 360))
  }

  const page =
    pins.light?.['bg.app'] ??
    pins.light?.['bg.surface'] ??
    pins.dark?.['bg.app'] ??
    pins.dark?.['bg.surface']
  const neutral = page === undefined ? null : oklchOf(page)
  if (neutral !== null) {
    const tint = Math.min(MAX_NEUTRAL_TINT, Number(neutral.c.toFixed(3)))
    if (neutral.h !== null && tint > 0) {
      moves.push(...seed(candidate, 'neutralHue', Math.round(neutral.h) % 360))
    }
    moves.push(...seed(candidate, 'neutralTint', tint))
  }
  return moves
}

/**
 * The verdict is measured, not asserted, and it is not measured *here*.
 *
 * The audit is in the engine, as `admitTheme` (`@polymorph/theme`). The agent
 * tool, the CLI and any guest application must give identical messages, so
 * this front calls `admitTheme` like any other engine function. Schema faults
 * name the offending document in the path. The rest are the laws' own
 * messages.
 */
function verdict(
  systemDocument: unknown,
  paletteDocument: unknown,
): { faults: string[]; warnings: string[] } {
  const admission = admitTheme({ system: systemDocument, palette: paletteDocument })
  return {
    faults: admission.faults.map((fault) => fault.message),
    warnings: admission.warnings.map((warning) => warning.message),
  }
}
