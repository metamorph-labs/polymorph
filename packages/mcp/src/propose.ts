import {
  admitTheme,
  type Axes,
  CHROMA_BUDGETS,
  deriveNonColorTokens,
  HEADING_WEIGHT_RANGE,
  MAX_NEUTRAL_TINT,
  oklchOf,
  pinsSchema,
  type Pins,
  RADIUS_ASSIGNMENT_DEFAULT,
} from '@polymorph/theme'
import type { Registry, RegistryPalette, RegistrySystem } from '@polymorph/registry'

/**
 * `propose_theme`: takes an intent and returns a checked candidate theme.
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
 *     of `save_theme` or the studio.
 *
 * **What the catalogue can and cannot carry.** A `basedOn` system is rebuilt
 * from `registry.theme.systems`, which publishes each font slot's *family*,
 * because that is what an install needs. It does not publish a slot's fallback
 * class or font-style. So a proposal based on a system with an italic display
 * carries the family and lets the slot's other properties default. That is a
 * small, known loss. Fixing it means adding to the registry, not to this
 * front.
 */

/* -------------------------------------------------------------------------- */
/* The projection table                                                       */
/* -------------------------------------------------------------------------- */

/** A candidate pair, mid-projection. Axis values stay strings until the schema runs. */
interface Candidate {
  axes: Record<string, string>
  /** `heading` only where the system states a heading face of its own. */
  fonts: Record<'body' | 'display' | 'mono', { family: string }> & { heading?: { family: string } }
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

function font(candidate: Candidate, slot: 'body' | 'display' | 'mono', family: string): Move[] {
  const from = candidate.fonts[slot].family
  if (from === family) return []
  candidate.fonts[slot] = { family }
  return [{ field: `fonts.${slot}`, from, to: family }]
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
    words: ['sharp', 'sharper', 'angular', 'geometric'],
    why: 'Geometry at zero radius.',
    apply: (candidate) => set(candidate, 'geometry', 'sharp'),
  },
  {
    words: ['rounded', 'round', 'rounder'],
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
    why: 'Seeds the partner hue gradient roles run to. Without one every gradient role resolves to its own solid.',
    apply: (candidate) => {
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

/** A word token straight after another, with nothing between them but spaces or a hyphen. */
function besideNext(
  tokens: readonly RegExpMatchArray[],
  at: number,
  intent: string,
): string | undefined {
  const current = tokens[at]
  const next = tokens[at + 1]
  if (current === undefined || next === undefined || next[1] !== undefined) return undefined
  const end = (current.index ?? 0) + current[0].length
  return /^[\s-]+$/.test(intent.slice(end, next.index ?? 0)) ? next[0].toLowerCase() : undefined
}

/* -------------------------------------------------------------------------- */
/* The tool                                                                   */
/* -------------------------------------------------------------------------- */

export interface ProposeArgs {
  intent: string
  basedOn?: { system?: string; palette?: string }
  /**
   * A brand's exact colours, as a palette's `pins`: per mode, a colour for each
   * role the brand states. They are written into the proposed palette as given,
   * and the accent and neutral seeds are read from them (`seedFromPins`).
   */
  pins?: unknown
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

export interface ProposeAnswer {
  /** A complete `design/systems/<name>.json`, schema-valid. */
  system: unknown
  /** A complete `design/palettes/<name>.json`, schema-valid. */
  palette: unknown
  /** Which system and palette the proposal started from. */
  basedOn: { system: string; palette: string }
  rationale: RationaleEntry[]
  /**
   * Words that moved nothing: words the table does not have, words of degree,
   * and exact values whose axis or value the catalogue does not have. Never
   * guessed at.
   */
  unmapped: string[]
  /** The words in `unmapped` that the table read and could not apply, each with why. */
  unread: UnreadEntry[]
  lawful: boolean
  /** Every reason this pair was refused, in the words of whatever refused it. */
  faults: string[]
  /**
   * What the pair does that its author may not have meant, such as neutrals
   * that take the accent's hue because `neutralHue` is unset. Never a refusal.
   */
  warnings: string[]
}

function catalogueOf(registry: Registry): Catalogue {
  return {
    ladders: Object.fromEntries(registry.theme.axes.map((axis) => [axis.name, [...axis.values]])),
    editorialDisplay:
      registry.theme.systems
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
function fontsOf(system: RegistrySystem): Candidate['fonts'] {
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
 * Where a proposal starts when the caller names nothing.
 *
 * The first *designed* system in the catalogue, with the palette it declares.
 * It is deliberately not called "the product default". The system a product
 * opens in is set in `design/defaults.json`, which is a decision, not a
 * registry fact, and a front that read it would reach past the catalogue for
 * its answer.
 */
function baseSystem(registry: Registry): RegistrySystem | undefined {
  return (
    registry.theme.systems.find((system) => system.kind === 'designed') ?? registry.theme.systems[0]
  )
}

function named<T extends { name: string }>(list: readonly T[], name: string): T | undefined {
  return list.find((entry) => entry.name === name)
}

/** `pop` + [calm, editorial] -> `pop-calm-editorial`; both files take the name. */
function proposalName(base: string, words: readonly string[]): string {
  const suffix = words.slice(0, 2).join('-')
  return suffix === '' ? `${base}-variant` : `${base}-${suffix}`
}

/**
 * Takes the context structurally instead of importing `ToolContext`, which
 * would create an import cycle for a type this needs only one field of.
 * Nothing here reads the repository. A proposal is a projection of the
 * catalogue plus the engine's verdict on it, so there is no file to open.
 */
export function proposeTheme(context: { registry: Registry }, args: ProposeArgs): ProposeAnswer {
  const registry = context.registry
  const faults: string[] = []

  const fallbackSystem = baseSystem(registry)
  if (!fallbackSystem) throw new Error('polymorph: the catalogue has no systems to propose from')

  let system: RegistrySystem = fallbackSystem
  if (args.basedOn?.system !== undefined) {
    const found = named(registry.theme.systems, args.basedOn.system)
    if (found) system = found
    else {
      faults.push(
        `no system called "${args.basedOn.system}" — the catalogue has ` +
          `${registry.theme.systems.map((entry) => entry.name).join(', ')}`,
      )
    }
  }

  let palette: RegistryPalette | undefined = named(registry.theme.palettes, system.defaultPalette)
  if (args.basedOn?.palette !== undefined) {
    const found = named(registry.theme.palettes, args.basedOn.palette)
    if (found) palette = found
    else {
      faults.push(
        `no palette called "${args.basedOn.palette}" — the catalogue has ` +
          `${registry.theme.palettes.map((entry) => entry.name).join(', ')}`,
      )
    }
  }
  if (!palette) throw new Error('polymorph: the catalogue has no palettes to paint a proposal with')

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

  const catalogue = catalogueOf(registry)
  const rationale: RationaleEntry[] = []
  const unmapped: string[] = []
  const unread: UnreadEntry[] = []
  const canonical: string[] = []
  const notRead = (word: string, why: string | null) => {
    if (unmapped.includes(word)) return
    unmapped.push(word)
    if (why !== null) unread.push({ word, why })
  }

  // The words as the caller wrote them, from the first token read to the last.
  const tokens = [...args.intent.matchAll(TOKEN)]
  const spoken = (first: number, last: number) => {
    const start = tokens[first]?.index ?? 0
    const end = (tokens[last]?.index ?? 0) + (tokens[last]?.[0].length ?? 0)
    return args.intent.slice(start, end).toLowerCase()
  }

  // In the order written, so an exact value and a word that name one axis
  // resolve as two words do: the later one wins.
  for (let at = 0; at < tokens.length; at += 1) {
    const [token, axis, written] = tokens[at] as RegExpMatchArray
    if (axis !== undefined) {
      // A value written in quotes, or at the end of a sentence, is the value.
      const value = (written ?? '').replace(/[.!?]+$/, '').replace(/^(["'])(.*)\1$/, '$2')
      const applied = exact(candidate, catalogue, axis, value)
      if ('why' in applied) notRead(token, applied.why)
      else {
        rationale.push(applied.entry)
        if (!canonical.includes(applied.value)) canonical.push(applied.value)
      }
      continue
    }
    const word = token.toLowerCase()
    if (IGNORED_SET.has(word)) continue
    // Own keys only: "constructor" is a word, not a degree.
    const degree = Object.hasOwn(DEGREES, word) ? DEGREES[word] : undefined
    if (degree !== undefined) {
      notRead(word, degree)
      continue
    }
    // A phrase before the word alone: "bold headings" is a weight, "bold" loudness.
    const noun = besideNext(tokens, at, args.intent)
    const phrase = noun === undefined ? undefined : phraseOf(word, noun)
    if (phrase !== undefined) {
      rationale.push({
        word: spoken(at, at + 1),
        why: phrase.why,
        moves: phrase.apply(candidate, catalogue),
      })
      const head = phraseHead(phrase).replace(' ', '-')
      if (!canonical.includes(head)) canonical.push(head)
      at += 1
      continue
    }
    const projection = BY_WORD.get(word)
    if (!projection) {
      notRead(word, null)
      continue
    }
    // The nouns the word qualifies, written straight after it, are read with it.
    const first = at
    let next = besideNext(tokens, at, args.intent)
    while (next !== undefined && (projection.nouns ?? []).includes(next)) {
      at += 1
      next = besideNext(tokens, at, args.intent)
    }
    rationale.push({
      word: spoken(first, at),
      why: projection.why,
      moves: projection.apply(candidate, catalogue),
    })
    const head = projection.words[0] as string
    if (!canonical.includes(head)) canonical.push(head)
  }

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

  const name = proposalName(system.name, canonical)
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
    basedOn: { system: system.name, palette: palette.name },
    rationale,
    unmapped,
    unread,
    lawful: faults.length === 0,
    faults,
    warnings: judged.warnings,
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

/** Under this chroma a pinned fill has no hue worth seeding the accent from. */
const SEEDABLE_ACCENT_CHROMA = 0.02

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
  const move = (field: 'accentHue' | 'neutralHue' | 'neutralTint', to: number) => {
    const from = candidate[field]
    if (from === to) return
    moves.push({
      field: `palette.${field}`,
      from: from === undefined ? 'unset' : String(from),
      to: String(to),
    })
    candidate[field] = to
  }

  const fill = pins.light?.['accent.bg'] ?? pins.dark?.['accent.bg']
  const accent = fill === undefined ? null : oklchOf(fill)
  if (accent !== null && accent.h !== null && accent.c >= SEEDABLE_ACCENT_CHROMA) {
    move('accentHue', Math.round(accent.h) % 360)
  }

  const page =
    pins.light?.['bg.app'] ??
    pins.light?.['bg.surface'] ??
    pins.dark?.['bg.app'] ??
    pins.dark?.['bg.surface']
  const neutral = page === undefined ? null : oklchOf(page)
  if (neutral !== null) {
    const tint = Math.min(MAX_NEUTRAL_TINT, Number(neutral.c.toFixed(3)))
    if (neutral.h !== null && tint > 0) move('neutralHue', Math.round(neutral.h) % 360)
    move('neutralTint', tint)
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
