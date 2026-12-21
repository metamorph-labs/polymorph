import {
  sampleData,
  type Json,
  type Operation,
  type ProjectRegistry,
  type Screen,
  type ScreenElement,
  type ScreenValue,
} from '@polymorph/project'
import { isActionType } from '@polymorph/spec/action-type'
import { readDataType, type DataShape, type SpecDataType } from '@polymorph/spec/validate'
import { screenTitle } from '../../screen/names'

/**
 * Where the data an element shows comes from, and how a change to it is written.
 *
 * A prop bound to an input of the screen (`{ "$": "tickets" }`) shows the state's data: a change
 * is written into the data of the state on show, or of every state, with `state.set`. A prop that
 * holds its data itself (a Select's options written in the screen) is written with
 * `element.setProp`, each object as a structured object. An element inside a list (`$each`) shows
 * an item of the list it repeats over, so its data is that list.
 *
 * Each source's type is read from the screen's input or the member's prop (`readDataType`), so
 * each editor takes the values the type takes.
 */

export interface StateSource {
  kind: 'state'
  /** Unique among the element's sources. */
  key: string
  /** What the editor is labelled: the prop, or the list an element repeats over. */
  label: string
  /** The prop it fills, when it fills one. */
  prop?: string
  /** The input and the path inside it: `['summary', 'open', 'label']`. */
  path: string[]
  /** The type at that path. */
  type: string
  shape: DataShape
}

export interface PropSource {
  kind: 'prop'
  key: string
  label: string
  prop: string
  type: string
  shape: DataShape
  /** The prop's value as plain data. */
  value: Json
}

export type DataSource = StateSource | PropSource

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isElement = (value: unknown): value is ScreenElement =>
  isRecord(value) && typeof value['component'] === 'string' && typeof value['id'] === 'string'

/* -------------------------------------------------------------------------- */
/* Values                                                                     */
/* -------------------------------------------------------------------------- */

/** A prop's value as plain data, or `undefined` when it holds an element, a binding or a form. */
export function fromWritten(value: ScreenValue | undefined): Json | undefined {
  if (value === undefined) return undefined
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) {
    const items: Json[] = []
    for (const item of value) {
      const data = fromWritten(item)
      if (data === undefined) return undefined
      items.push(data)
    }
    return items
  }
  const fields = (value as { $object?: unknown }).$object
  if (!isRecord(fields) || Object.keys(value).length !== 1) return undefined
  const out: Record<string, Json> = {}
  for (const [key, field] of Object.entries(fields)) {
    const data = fromWritten(field as ScreenValue)
    if (data === undefined) return undefined
    out[key] = data
  }
  return out
}

/** Plain data as a prop holds it: each object as a structured object. */
export function toWritten(value: Json): ScreenValue {
  if (Array.isArray(value)) return value.map(toWritten)
  if (isRecord(value)) {
    return {
      $object: Object.fromEntries(
        Object.entries(value).map(([key, field]) => [key, toWritten(field as Json)]),
      ),
    } as ScreenValue
  }
  return value
}

/** The value at a path inside data, or `undefined`. */
export function valueAt(data: Json | undefined, path: readonly string[]): Json | undefined {
  let at: Json | undefined = data
  for (const segment of path) {
    if (Array.isArray(at)) at = at[Number(segment)]
    else if (isRecord(at)) at = (at as Record<string, Json>)[segment]
    else return undefined
  }
  return at
}

/**
 * Data with the value at a path replaced, made where it is missing; `undefined` leaves the field
 * out. The data handed in is not changed.
 */
export function withValueAt(
  data: Record<string, Json>,
  path: readonly string[],
  value: Json | undefined,
): Record<string, Json> {
  const put = (at: Json | undefined, rest: readonly string[]): Json | undefined => {
    if (rest.length === 0) return value
    const [head, ...tail] = rest as [string, ...string[]]
    if (Array.isArray(at) && /^\d+$/.test(head)) {
      const copy = [...at]
      const next = put(copy[Number(head)], tail)
      if (next === undefined) copy.splice(Number(head), 1)
      else copy[Number(head)] = next
      return copy
    }
    const copy: Record<string, Json> = isRecord(at) ? { ...(at as Record<string, Json>) } : {}
    const next = put(copy[head], tail)
    if (next === undefined) delete copy[head]
    else copy[head] = next
    return copy
  }
  return put(data, path) as Record<string, Json>
}

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

/** The shape at a path inside a shape, or `undefined` where the type says nothing. */
export function shapeAt(shape: DataShape, path: readonly string[]): DataShape | undefined {
  let at: DataShape | undefined = shape
  for (const segment of path) {
    at = step(at, segment)
    if (at === undefined) return undefined
  }
  return at
}

function step(shape: DataShape, segment: string): DataShape | undefined {
  switch (shape.kind) {
    case 'object':
      return shape.fields.find((field) => field.name === segment)?.shape ?? shape.rest
    case 'list':
      return /^\d+$/.test(segment) ? shape.item : undefined
    case 'union':
      for (const part of shape.parts) {
        const found = step(part, segment)
        if (found !== undefined) return found
      }
      return undefined
    case 'unknown':
      return shape
    default:
      return undefined
  }
}

/** A shape without the `null` part a union may have: what an editor edits. */
export function withoutNull(shape: DataShape): DataShape {
  if (shape.kind !== 'union') return shape
  const parts = shape.parts.filter((part) => part.kind !== 'null')
  if (parts.length === 1) return parts[0] as DataShape
  return parts.length === shape.parts.length ? shape : { kind: 'union', parts }
}

/** Whether a shape is data a list or object editor shows: a list, an object, or a union of them. */
export function isStructured(shape: DataShape): boolean {
  const bare = withoutNull(shape)
  if (bare.kind === 'list' || bare.kind === 'object') return true
  return bare.kind === 'union' && bare.parts.some((part) => isStructured(part))
}

/** The props of a member or a part (`Tabs.Content`), with their types. */
export function propsOf(
  component: string,
  registry: ProjectRegistry,
): readonly { name: string; type: string; optional: boolean }[] {
  const [owner, part] = component.split('.') as [string, string | undefined]
  const member = registry.components.find((candidate) => candidate.name === owner)
  if (member === undefined) {
    return registry.exceptions.primitives.find((primitive) => primitive.name === owner)?.props ?? []
  }
  if (part === undefined) return member.props.filter((prop) => !prop.name.includes('.'))
  return member.parts.find((candidate) => candidate.name === part)?.props ?? []
}

/* -------------------------------------------------------------------------- */
/* Sources                                                                    */
/* -------------------------------------------------------------------------- */

/** The lists (`$each`) that hold the element with this id, outermost first. */
export function listsAround(root: ScreenElement, id: string): { each: string; as: string }[] {
  const found: { each: string; as: string }[] = []
  const search = (value: unknown, around: { each: string; as: string }[]): boolean => {
    if (Array.isArray(value)) return value.some((item) => search(item, around))
    if (!isRecord(value)) return false
    if (isElement(value)) {
      if (value.id === id) {
        found.push(...around)
        return true
      }
      return (
        Object.values(value.props ?? {}).some((prop) => search(prop, around)) ||
        (value.children ?? []).some((child) => search(child, around))
      )
    }
    if (typeof value['$each'] === 'string' && typeof value['as'] === 'string') {
      return search(value['element'], [...around, { each: value['$each'], as: value['as'] }])
    }
    if (typeof value['$when'] === 'string' && isRecord(value['cases'])) {
      return Object.values(value['cases']).some((branch) => search(branch, around))
    }
    if (isRecord(value['$object'])) {
      return Object.values(value['$object']).some((field) => search(field, around))
    }
    return false
  }
  search(root, [])
  return found
}

/** A source for a binding path into the screen's data, or `undefined` for an action or no input. */
function stateSource(
  screen: Screen,
  path: string,
  label: string,
  prop: string | undefined,
  fallback: string | undefined,
  dataTypes: readonly SpecDataType[],
): StateSource | undefined {
  const segments = path.split('.')
  const input = screen.inputs.find((candidate) => candidate.name === segments[0])
  if (input === undefined || isActionType(input.type)) return undefined
  const whole = readDataType(input.type, dataTypes)
  const shape = shapeAt(whole, segments.slice(1))
  const type = segments.length === 1 ? input.type : (fallback ?? 'unknown')
  const read = shape ?? (fallback === undefined ? undefined : readDataType(fallback, dataTypes))
  if (read === undefined || read.kind === 'function') return undefined
  return {
    kind: 'state',
    key: `state:${path}`,
    label,
    ...(prop === undefined ? {} : { prop }),
    path: segments,
    type,
    shape: read,
  }
}

/**
 * Whether an element may show data, read from the screen alone: a prop bound to the screen's
 * data, a prop that holds a list or a structured object, or a place inside a list. The data
 * section reads the types to say which of these it edits.
 */
export function mayShowData(screen: Screen, element: ScreenElement): boolean {
  const inputs = new Set(
    screen.inputs.filter((input) => !isActionType(input.type)).map((input) => input.name),
  )
  const props = Object.values(element.props ?? {})
  return (
    props.some(
      (value) =>
        Array.isArray(value) ||
        (isRecord(value) &&
          (isRecord(value['$object']) ||
            (typeof value['$'] === 'string' && inputs.has(value['$'].split('.')[0] as string)))),
    ) || listsAround(screen.root, element.id).length > 0
  )
}

/**
 * The sources of an element's data, in the order of its props: each prop bound to the screen's
 * data, each prop that holds structured data itself, and the list it repeats over when it is
 * inside one.
 */
export function dataSources(
  screen: Screen,
  element: ScreenElement,
  registry: ProjectRegistry,
): DataSource[] {
  const dataTypes = registry.dataTypes ?? []
  const declared = new Map(propsOf(element.component, registry).map((prop) => [prop.name, prop]))
  const sources: DataSource[] = []
  const lists = listsAround(screen.root, element.id)
  const items = new Set(lists.map((list) => list.as))
  for (const [name, value] of Object.entries(element.props ?? {})) {
    const prop = declared.get(name)
    if (isRecord(value) && typeof value['$'] === 'string') {
      if (value['with'] !== undefined) continue
      const path = value['$']
      // A path into a list's item is edited as the list, below.
      if (items.has(path.split('.')[0] as string)) continue
      const source = stateSource(screen, path, screenTitle(name), name, prop?.type, dataTypes)
      if (source !== undefined) sources.push(source)
      continue
    }
    if (prop === undefined) continue
    const shape = readDataType(prop.type, dataTypes)
    if (!isStructured(shape)) continue
    const data = fromWritten(value)
    if (data === undefined) continue
    sources.push({
      kind: 'prop',
      key: `prop:${name}`,
      label: screenTitle(name),
      prop: name,
      type: prop.type,
      shape,
      value: data,
    })
  }
  const inner = lists.at(-1)
  if (inner !== undefined && !items.has(inner.each.split('.')[0] as string)) {
    const source = stateSource(screen, inner.each, inner.each, undefined, undefined, dataTypes)
    if (source !== undefined && !sources.some((each) => each.key === source.key)) {
      sources.push({
        ...source,
        label: `${screenTitle(inner.each)} (the list this repeats over)`,
      })
    }
  }
  return sources
}

/* -------------------------------------------------------------------------- */
/* Writing                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * The operations that write a source's new value: into the data of the states named, or into the
 * prop of `element`.
 */
/**
 * A value with each field its type needs and it leaves out filled with sample data, at every depth.
 * The canvas shows a sample for what a state leaves out, so a group of fields typed one field at a
 * time holds what the canvas showed for the rest, and every step is a value the type takes.
 */
export function completed(shape: DataShape, value: Json | undefined): Json | undefined {
  if (value === undefined || value === null) return value
  const bare = withoutNull(shape)
  if (bare.kind === 'list' && Array.isArray(value)) {
    return value.map((item) => completed(bare.item, item) ?? item)
  }
  if (bare.kind !== 'object' || !isRecord(value)) return value
  const out: Record<string, Json> = { ...(value as Record<string, Json>) }
  for (const field of bare.fields) {
    if (field.shape.kind === 'function') continue
    const held = out[field.name]
    if (held !== undefined) {
      out[field.name] = completed(field.shape, held) ?? held
      continue
    }
    if (field.optional) continue
    const sample = sampleData(field.shape, { name: field.name, depth: 1 })
    if (sample !== undefined) out[field.name] = sample
  }
  return out
}

export function writeSource(
  screen: Screen,
  source: DataSource,
  given: Json | undefined,
  into: { states: readonly string[]; element?: ScreenElement },
): Operation[] {
  const { states, element } = into
  const value = completed(source.shape, given)
  if (source.kind === 'prop') {
    if (element === undefined) return []
    return [
      {
        type: 'element.setProp',
        screen: screen.id,
        id: element.id,
        name: source.prop,
        ...(value === undefined ? {} : { value: toWritten(value) }),
      },
    ]
  }
  return (screen.states ?? [])
    .filter((state) => states.includes(state.id))
    .map((state) => ({
      type: 'state.set' as const,
      screen: screen.id,
      id: state.id,
      data: withValueAt(state.data, source.path, value),
    }))
}

/** The value a source holds in a state, or in the prop. */
export function sourceValue(
  screen: Screen,
  source: DataSource,
  state: string | undefined,
): Json | undefined {
  if (source.kind === 'prop') return source.value
  const held = (screen.states ?? []).find((each) => each.id === state)
  return held === undefined ? undefined : valueAt(held.data, source.path)
}

/**
 * The screen's data inputs, as sources: what the states section edits for each state. An action
 * is left out, as a state holds no action.
 */
export function inputSources(screen: Screen, registry: ProjectRegistry): StateSource[] {
  const dataTypes = registry.dataTypes ?? []
  return screen.inputs.flatMap((input) => {
    const source = stateSource(
      screen,
      input.name,
      screenTitle(input.name),
      undefined,
      undefined,
      dataTypes,
    )
    return source === undefined ? [] : [source]
  })
}
