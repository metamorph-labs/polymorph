/**
 * A design project's screen with its `$each` and `$when` drawn from the data it is shown with.
 *
 * The run-time walk refuses both forms (`drawnFormFault` in `@polymorph/screen`): a model writes a
 * screen for the data it was told of and writes it again when that changes. A screen a designer
 * writes in Studio is emitted as code, where a list and a choice are decided by the screen's
 * data, so they use both. Studio's frame draws such a screen in one state with that state's data,
 * which decides every list and every choice. This module makes each decision before the walk
 * reads the screen, as the emitted code makes it at run time:
 *
 *  - `$each` becomes one copy of its element for each item of the list, in the list's order. A
 *    binding into the item becomes the item's value, written as a literal (`$object` for an
 *    object). An action's `with` that names the item is left out, since the frame tells no host
 *    of an action.
 *  - `$when` becomes the case its value names. A boolean that has no value takes its `false`
 *    case, as a falsy value does in code, and any other value no case names draws nothing.
 *
 * The first copy of an `$each` keeps the element ids its template has, and the later copies have
 * none, so each lasting id still names one drawn element and the template's place is the first
 * item's place. A list or a value the data does not hold draws nothing.
 *
 * The expansion is the screen page's and not an option of the run-time walk. No run-time host
 * draws these forms, so an option would add a drawing mode to the walk's published contract, with
 * keys, streaming and an item's `with` to settle, and bytes to every page that loads the walk. The
 * screen page is the one place a design project's screen is drawn: in Studio's frame, and by
 * `render_screen`, which loads `screen.html`.
 */

type Json = unknown
type Scope = Readonly<Record<string, Json>>

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Nothing is drawn here: the value is left out of its list or its props. */
const NOTHING = Symbol('nothing')
type Drawn = Json | typeof NOTHING

/** The value at a dotted path, read from the items and the inputs in scope. */
function valueAt(path: string, scope: Scope): Json {
  let value: Json = scope
  for (const name of path.split('.')) {
    if (!isRecord(value) || !Object.hasOwn(value, name)) return undefined
    value = value[name]
  }
  return value
}

/** A value of the data, written as a document writes a literal. */
function literal(value: Json): Drawn {
  if (value === undefined) return NOTHING
  if (Array.isArray(value)) return value.map((item) => (item === undefined ? null : literal(item)))
  if (isRecord(value)) {
    const fields: Record<string, Json> = {}
    for (const [name, field] of Object.entries(value)) {
      const written = literal(field)
      if (written !== NOTHING) fields[name] = written
    }
    return { $object: fields }
  }
  return value
}

/** The copy of a subtree with no element id in it, for the second item of a list and later. */
function withoutIds(value: Json): Json {
  if (Array.isArray(value)) return value.map(withoutIds)
  if (!isRecord(value)) return value
  const out: Record<string, Json> = {}
  for (const [name, field] of Object.entries(value)) {
    if (name === 'id' && (typeof value['component'] === 'string' || '$block' in value)) continue
    out[name] = withoutIds(field)
  }
  return out
}

/** The elements a list draws: one for each item. */
function eachOf(form: Record<string, unknown>, scope: Scope, items: ReadonlySet<string>): Json[] {
  const list = valueAt(form['$each'] as string, scope)
  const name = form['as']
  if (!Array.isArray(list) || typeof name !== 'string') return []
  const inner = new Set([...items, name])
  return list.flatMap((item, index) => {
    const drawn = expandValue(form['element'], { ...scope, [name]: item }, inner)
    if (drawn === NOTHING) return []
    return [index === 0 ? drawn : withoutIds(drawn)]
  })
}

/** The case a choice draws. */
function whenOf(form: Record<string, unknown>, scope: Scope, items: ReadonlySet<string>): Drawn {
  const value = valueAt(form['$when'] as string, scope)
  const cases = isRecord(form['cases']) ? form['cases'] : {}
  const key =
    typeof value === 'boolean' || value === undefined || value === null
      ? String(value === true)
      : typeof value === 'string'
        ? value
        : null
  if (key === null || !Object.hasOwn(cases, key)) return NOTHING
  return expandValue(cases[key], scope, items)
}

/** Whether a binding reads an item of a list the walk has drawn here. */
const readsItem = (path: unknown, items: ReadonlySet<string>): boolean =>
  typeof path === 'string' && items.has(path.split('.')[0] as string)

function expandValue(value: Json, scope: Scope, items: ReadonlySet<string>): Drawn {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => {
      if (isRecord(entry) && typeof entry['$each'] === 'string') return eachOf(entry, scope, items)
      const drawn = expandValue(entry, scope, items)
      return drawn === NOTHING ? [] : [drawn]
    })
  }
  if (!isRecord(value)) return value
  if (typeof value['$each'] === 'string') return eachOf(value, scope, items)
  if (typeof value['$when'] === 'string') return whenOf(value, scope, items)
  if (typeof value['$'] === 'string') {
    if (readsItem(value['$'], items)) {
      // An item's field that holds null is left out, as an optional prop is.
      const read = valueAt(value['$'], scope)
      return read === null ? NOTHING : literal(read)
    }
    const reads = value['with']
    if (Array.isArray(reads) && reads.some((path) => readsItem(path, items))) {
      const { with: _with, ...binding } = value
      return binding
    }
    return value
  }
  if (isRecord(value['$object'])) {
    return { $object: expandFields(value['$object'], scope, items) }
  }
  if (typeof value['component'] === 'string') {
    const out: Record<string, Json> = { ...value }
    if (isRecord(value['props'])) out['props'] = expandFields(value['props'], scope, items)
    if (Array.isArray(value['children'])) {
      out['children'] = expandValue(value['children'], scope, items)
    }
    return out
  }
  return value
}

function expandFields(
  fields: Record<string, unknown>,
  scope: Scope,
  items: ReadonlySet<string>,
): Record<string, Json> {
  const out: Record<string, Json> = {}
  for (const [name, field] of Object.entries(fields)) {
    const drawn = expandValue(field, scope, items)
    if (drawn !== NOTHING) out[name] = drawn
  }
  return out
}

/** The data a screen is drawn with in a state: the state's own, then what the host gives. */
export function drawnData(
  screen: Readonly<Record<string, unknown>>,
  state: string | undefined,
  data: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  const states = Array.isArray(screen['states']) ? screen['states'].filter(isRecord) : []
  const chosen = state === undefined ? states[0] : states.find((each) => each['id'] === state)
  const own = isRecord(chosen?.['data']) ? chosen['data'] : {}
  return { ...own, ...data }
}

/** A tree (a screen's root or a block's) with its lists and choices drawn from `data`. */
export function expandTree(root: unknown, data: Readonly<Record<string, unknown>>): unknown {
  const drawn = expandValue(root, data, new Set())
  return drawn === NOTHING ? null : drawn
}

/** A screen with its lists and choices drawn from `data`. Everything else is as it was. */
export function expandScreen(
  screen: Readonly<Record<string, unknown>>,
  data: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  return { ...screen, root: expandTree(screen['root'], data) }
}
