import {
  SCREEN_STATE_INPUT,
  stateLiteral,
  type ScreenInput,
  type ScreenSpec,
  type ScreenState,
  type SpecElement,
} from './schema'
import type { SpecFault } from './validate'

/**
 * A screen with what a design project adds, lowered to a plain `polymorph-screen/1` spec.
 *
 * A design project (`@polymorph/project`) writes four things into a screen that no emitter and no
 * renderer reads: lasting ids (`id`), the pairing the screen wears (`theme`), the states it is
 * designed in (`states`, and an element's `states`), and references to its own blocks and assets
 * (`$block`, `$asset`). Lowering removes all four, so every emitter and the run-time walk read the
 * format they read before, and a spec with none of them lowers to itself.
 *
 *  - **Blocks** are inlined: a `$block` becomes a copy of the block's tree, lowered in turn. A
 *    block placed inside itself, at any depth, is a fault.
 *  - **Assets** become the text `assets` gives each, its path in the project or the address it is
 *    served at.
 *  - **Ids** are removed. `ids` keeps each one by the element's path in the lowered spec, so a
 *    host that draws the spec can map what it drew back to the design project. An element of a
 *    placed block is named by the placement's id and its own, joined by a slash, so a block placed
 *    twice names two things.
 *  - **States**: with `state` given, a part shown only in other states is left out, and the spec
 *    is the screen in that state. Without it, an element shown in some states is drawn inside a
 *    `$when` on a `screenState` input, whose type is the union of the states' literals
 *    (`stateLiteral`), added to the inputs; the input is added only when some element has
 *    `states`. An `$each` whose element has `states` is drawn inside the `$when` whole.
 *
 * This module imports nothing a page lacks: the browser-surface law walks it.
 */

export interface LowerOptions {
  /** The design project's blocks, by id. Each placement is lowered to a copy of its tree. */
  blocks?: Readonly<Record<string, { readonly root: SpecElement }>>
  /** The text each asset is written as, by id: its path in the project, or its address. */
  assets?: Readonly<Record<string, string>>
  /**
   * The id of the state to lower to. A part shown only in other states is left out, and no input
   * is added. Absent, an element's `states` become a `$when` on `screenState`.
   */
  state?: string
  /**
   * Whether a part left out of a list leaves `null` in its place, which draws nothing. Every path
   * outside a placed block is then the one the spec has, so a fault's path, the point a stream
   * has reached and a drawn node's key are where the document has them. The run-time walk asks
   * for it; an emitted file is cleaner without.
   */
  keepPlaces?: boolean
}

export interface Lowering {
  /** The plain spec. The same object as the one given when it holds no addition. */
  spec: ScreenSpec
  /**
   * Each element's lasting id, by its path in the lowered spec (`$.root.children[0]`). An element
   * of a placed block is named `<placement id>/<element id>`, and one placed with no id of its own
   * `<block id>#<n>/<element id>`, by its order among that block's placements.
   */
  ids: ReadonlyMap<string, string>
  /**
   * Each element's path in the spec as written, by its path in the lowered spec. An element of a
   * placed block is at the placement's path.
   */
  paths: ReadonlyMap<string, string>
  /**
   * A path in the lowered spec, such as a fault's, as a path in the spec as written: the same path
   * below the element it is in, or, below an element of a placed block, the placement's path.
   */
  written: (path: string) => string
  /** The data of the state lowered to (`state`), by input name; empty without one. */
  data: Readonly<Record<string, unknown>>
  /**
   * What could not be lowered, at its path in the spec as written: a block or an asset the options
   * do not hold, a block placed inside itself, a state the screen does not declare. Each such part
   * is left out.
   */
  faults: SpecFault[]
}

/** A spec could not be lowered: it names a block, an asset or a state the caller did not give. */
export class LoweringError extends Error {
  constructor(readonly faults: readonly SpecFault[]) {
    super(
      `the screen cannot be lowered: ${faults.map((fault) => `${fault.path}: ${fault.message}`).join('; ')}`,
    )
    this.name = 'LoweringError'
  }
}

/**
 * The plain spec: the screen with no addition left. Throws `LoweringError` when it names a block,
 * an asset or a state the options do not hold.
 */
export function lowerScreen(spec: ScreenSpec, options: LowerOptions = {}): ScreenSpec {
  const lowered = lower(spec, options)
  if (lowered.faults.length > 0) throw new LoweringError(lowered.faults)
  return lowered.spec
}

/**
 * The plain spec, with the side maps a host that draws it reads (`ids`, `paths`), the lowered
 * state's data and what could not be lowered. It never throws, and reads a document that is not
 * whole or not lawful as far as it is one, as the run-time walk does while a model writes it.
 */
export function lower(spec: ScreenSpec, options: LowerOptions = {}): Lowering {
  const ids = new Map<string, string>()
  const paths = new Map<string, string>()
  /** The paths in the lowered spec of the elements a placed block draws. */
  const placed = new Set<string>()
  const faults: SpecFault[] = []
  /** Each block's placements with no id of their own so far, for the next one's number. */
  const unnamed = new Map<string, number>()
  const states = (Array.isArray(spec.states) ? spec.states : []).filter(
    (state): state is ScreenState =>
      isRecord(state) && typeof state.id === 'string' && typeof state.name === 'string',
  )
  /** Each declared state's literal, by id, in the order the screen declares them. */
  const literals = new Map(states.map((state) => [state.id, stateLiteral(state)]))
  /** Whether an element is drawn inside a `$when` on `screenState`. */
  let decided = false

  const chosen = options.state
  const state = chosen === undefined ? undefined : states.find((each) => each.id === chosen)
  if (chosen !== undefined && state === undefined) {
    faults.push({
      path: '$',
      message:
        `the screen declares no state \`${chosen}\`` +
        (literals.size === 0
          ? ''
          : ` — its states are ${[...literals.keys()].map((id) => `\`${id}\``).join(', ')}`),
    })
  }
  const data = state !== undefined && isRecord(state.data) ? state.data : {}

  /** The ids and paths of a value that holds no addition, which lowers to itself. */
  const record = (value: unknown, path: string): void => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => record(item, `${path}[${index}]`))
      return
    }
    if (!isRecord(value)) return
    if (isElementLike(value)) {
      paths.set(path, path)
      if (isRecord(value['props'])) {
        for (const [name, prop] of Object.entries(value['props'])) {
          record(prop, `${path}.props.${name}`)
        }
      }
      record(value['children'], `${path}.children`)
      return
    }
    for (const [key, field] of Object.entries(fieldsOf(value))) record(field, `${path}.${key}`)
  }

  /**
   * A value, lowered: `from` is its path in the spec as written and `at` its path in the lowered
   * spec. `undefined` when it is left out.
   */
  const value = (written: unknown, from: string, at: string, place: Place): unknown => {
    if (Array.isArray(written)) {
      const items: unknown[] = []
      written.forEach((item, index) => {
        const lowered = value(item, `${from}[${index}]`, `${at}[${items.length}]`, place)
        if (lowered !== undefined) items.push(lowered)
        else if (options.keepPlaces === true) items.push(null)
      })
      return items
    }
    if (!isRecord(written)) return written
    if (typeof written['$block'] === 'string') return block(written, from, at, place)
    if (typeof written['$asset'] === 'string') return asset(written['$asset'], place.origin ?? from)
    if (isElementLike(written)) return element(written, from, at, place)
    if (typeof written['$each'] === 'string') return each(written, from, at, place)
    if (typeof written['$when'] === 'string') return when(written, from, at, place)
    if (isRecord(written['$object'])) {
      return { ...written, $object: fields(written['$object'], from, at, place) }
    }
    // A binding, or an object of no form the format has, which the check reports.
    return written
  }

  /** An object's fields, each at its own path below the object, as the check writes them. */
  const fields = (
    written: Record<string, unknown>,
    from: string,
    at: string,
    place: Place,
  ): Record<string, unknown> => {
    const lowered: Record<string, unknown> = {}
    for (const [key, field] of Object.entries(written)) {
      const held = value(field, `${from}.${key}`, `${at}.${key}`, place)
      if (held !== undefined) lowered[key] = held
    }
    return lowered
  }

  /**
   * Whether a part with these `states` is drawn as it is or left out, or, with no state to lower
   * to, the ids of the states whose cases draw it, in the order the screen declares them.
   */
  const decide = (written: unknown): 'drawn' | 'left out' | string[] => {
    if (!Array.isArray(written)) return 'drawn'
    const named = new Set(written.filter((id): id is string => typeof id === 'string'))
    const shown = [...literals.keys()].filter((id) => named.has(id))
    if (chosen !== undefined) return shown.includes(chosen) ? 'drawn' : 'left out'
    return shown.length === 0 ? 'left out' : shown
  }

  /** A `$when` on `screenState` with a case for each state, each drawing what `draw` gives. */
  const byState = (shown: string[], at: string, draw: (caseAt: string) => unknown): unknown => {
    decided = true
    const cases: Record<string, unknown> = {}
    for (const id of shown) {
      const literal = literals.get(id) as string
      cases[literal] = draw(`${at}.cases.${literal}`)
    }
    return { $when: SCREEN_STATE_INPUT, cases }
  }

  const element = (
    written: Record<string, unknown>,
    from: string,
    at: string,
    place: Place,
  ): unknown => {
    const decision = decide(written['states'])
    if (decision === 'left out') return undefined
    if (decision === 'drawn') return plainElement(written, from, at, place)
    return byState(decision, at, (caseAt) => plainElement(written, from, caseAt, place))
  }

  /** An element with no `id` and no `states`, its props and children lowered. */
  const plainElement = (
    written: Record<string, unknown>,
    from: string,
    at: string,
    place: Place,
  ): Record<string, unknown> => {
    const id = written['id']
    if (typeof id === 'string') ids.set(at, place.prefix === null ? id : `${place.prefix}/${id}`)
    paths.set(at, place.origin ?? from)
    if (place.origin !== null) placed.add(at)
    const lowered: Record<string, unknown> = {}
    for (const [key, field] of Object.entries(written)) {
      if (key === 'id' || key === 'states') continue
      if (key === 'props' && isRecord(field)) {
        lowered[key] = fields(field, `${from}.props`, `${at}.props`, place)
      } else if (key === 'children' && Array.isArray(field)) {
        lowered[key] = value(field, `${from}.children`, `${at}.children`, place)
      } else {
        lowered[key] = field
      }
    }
    return lowered
  }

  /**
   * An `$each`, its element lowered. An element shown in some states draws the whole list in those
   * states, so the `$each` is drawn inside the `$when`.
   */
  const each = (
    written: Record<string, unknown>,
    from: string,
    at: string,
    place: Place,
  ): unknown => {
    const item = written['element']
    if (!isElementLike(item)) return written
    const decision = decide(item['states'])
    if (decision === 'left out') return undefined
    const draw = (eachAt: string) => ({
      ...written,
      element: plainElement(item, `${from}.element`, `${eachAt}.element`, place),
    })
    return decision === 'drawn' ? draw(at) : byState(decision, at, draw)
  }

  /** A `$when`, each case lowered. One whose every case is left out is left out. */
  const when = (
    written: Record<string, unknown>,
    from: string,
    at: string,
    place: Place,
  ): unknown => {
    const cases = written['cases']
    if (!isRecord(cases)) return written
    const kept = fields(cases, `${from}.cases`, `${at}.cases`, place)
    if (Object.keys(cases).length > 0 && Object.keys(kept).length === 0) return undefined
    return { ...written, cases: kept }
  }

  /** A placed block: a copy of the block's tree, lowered, where the placement is. */
  const block = (
    placement: Record<string, unknown>,
    from: string,
    at: string,
    place: Place,
  ): unknown => {
    const id = placement['$block'] as string
    // Inside a placed block, a fault is at the placement: the block's own paths are not the spec's.
    const where = place.origin ?? from
    const blocks = options.blocks ?? {}
    const root = Object.hasOwn(blocks, id) ? (blocks[id]?.root as unknown) : undefined
    if (!isElementLike(root)) {
      faults.push({
        path: where,
        message: `the design project holds no block \`${id}\` — place a block it holds`,
      })
      return undefined
    }
    if (place.placing.includes(id)) {
      faults.push({
        path: where,
        message: `the block \`${id}\` is placed inside itself — a block cannot hold its own placement`,
      })
      return undefined
    }
    let name = placement['id']
    if (typeof name !== 'string') {
      const number = (unnamed.get(id) ?? 0) + 1
      unnamed.set(id, number)
      name = `${id}#${number}`
    }
    return element(root, from, at, {
      prefix: place.prefix === null ? (name as string) : `${place.prefix}/${name as string}`,
      origin: place.origin ?? from,
      placing: [...place.placing, id],
    })
  }

  /** An asset: the text the options give it. A fault is at `where`. */
  const asset = (id: string, where: string): unknown => {
    const assets = options.assets ?? {}
    if (Object.hasOwn(assets, id) && typeof assets[id] === 'string') return assets[id]
    faults.push({
      path: where,
      message: `the design project holds no asset \`${id}\` — name an asset it holds`,
    })
    return undefined
  }

  const written = (path: string): string => {
    let within: string | null = null
    for (const at of paths.keys()) {
      const inside = path === at || path.startsWith(`${at}.`) || path.startsWith(`${at}[`)
      if (inside && (within === null || at.length > within.length)) within = at
    }
    if (within === null) return path
    const from = paths.get(within) as string
    return placed.has(within) ? from : `${from}${path.slice(within.length)}`
  }

  if (!hasAdditions(spec)) {
    // The spec is its own lowering. The maps are still made, for a host that draws it.
    record(spec.root, '$.root')
    return { spec, ids, paths, written, data, faults }
  }

  const lowered: Record<string, unknown> = {}
  for (const [key, field] of Object.entries(spec)) {
    if (key === 'id' || key === 'theme' || key === 'states') continue
    // `root` is drawn in every state, so its own `states` are not read.
    lowered[key] =
      key === 'root' && isElementLike(field) ? plainElement(field, '$.root', '$.root', TOP) : field
  }
  if (decided) {
    const inputs: unknown[] = Array.isArray(spec.inputs) ? spec.inputs : []
    const input: ScreenInput = {
      name: SCREEN_STATE_INPUT,
      type: [...new Set(literals.values())].map((literal) => `'${literal}'`).join(' | '),
      doc: 'The state the screen is drawn in.',
    }
    lowered['inputs'] = [...inputs, input]
  }
  return { spec: lowered as unknown as ScreenSpec, ids, paths, written, data, faults }
}

/** Whether a spec holds anything a design project adds: an id, a pairing, states, a block or an asset. */
export function hasAdditions(spec: ScreenSpec): boolean {
  const document = spec as unknown
  if (!isRecord(document)) return false
  return (
    'id' in document ||
    'theme' in document ||
    'states' in document ||
    holdsAddition(document['root'])
  )
}

/* -------------------------------------------------------------------------- */
/* The walk                                                                   */
/* -------------------------------------------------------------------------- */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isElementLike = (value: unknown): value is Record<string, unknown> & { component: string } =>
  isRecord(value) && typeof value['component'] === 'string'

/** Whether a value holds an element's `id` or `states`, a `$block` or an `$asset`, at any depth. */
function holdsAddition(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(holdsAddition)
  if (!isRecord(value)) return false
  if (typeof value['$block'] === 'string' || typeof value['$asset'] === 'string') return true
  if (isElementLike(value) && ('id' in value || 'states' in value)) return true
  return Object.values(value).some(holdsAddition)
}

/** Where the walk is: inside which placed blocks, for the ids and paths it records. */
interface Place {
  /** The prefix of an id inside a placed block (`<placement>`), or `null` outside any. */
  prefix: string | null
  /** The path of the outermost placement in the spec as written, or `null` outside any. */
  origin: string | null
  /** The blocks being inlined, outermost first, so one placed inside itself is found. */
  placing: readonly string[]
}

const TOP: Place = { prefix: null, origin: null, placing: [] }

/** What a value that is no element holds, by the path below it: a case, an item's element, a field. */
function fieldsOf(value: Record<string, unknown>): Record<string, unknown> {
  if (typeof value['$when'] === 'string' && isRecord(value['cases'])) {
    return Object.fromEntries(
      Object.entries(value['cases']).map(([key, field]) => [`cases.${key}`, field]),
    )
  }
  if (typeof value['$each'] === 'string') return { element: value['element'] }
  return isRecord(value['$object']) ? value['$object'] : {}
}
