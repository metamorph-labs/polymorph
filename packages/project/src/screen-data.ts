/**
 * A screen's data as a designer works with it: the pieces of data and the actions a screen has,
 * what on the screen uses each, and the changes that bind an element to them, repeat an element
 * for each item of a list and draw one element or another by a value.
 *
 * A screen's data are its spec's inputs. An input's `type` is one TypeScript type, which a
 * designer does not write, so a type is read as a kind (`DataKind`): words, a number, yes or no,
 * one of a set, a list with fields, and so on. `writeDataKind` writes the type a kind stands for
 * and `readDataKind` reads one back, or answers `null` for a type no kind stands for, such as a
 * table's columns, which is kept as it is written.
 *
 * Every change here is answered as operations (`ops.ts`) to apply in one group, so it is one step
 * of the history and the project's check has the last word on it. Nothing is applied here.
 *
 * Inside a list (`$each`) a binding names the list's item, `ticket.subject`. What a path reads is
 * compared in full, from the input down, with `*` for an item: `tickets.*.subject`. So renaming
 * an input or a field reaches every path that reads it, whatever each list calls its item.
 */

import { parameterNames, unwrap } from '@polymorph/spec/action-type'
import {
  dataMisfit,
  isActionType,
  isTakenWord,
  readDataType,
  type DataShape,
  type SpecDataType,
} from '@polymorph/spec/validate'

import { newId, type IdKind } from './ids'
import type { Json, Project, ProjectRegistry, Screen, ScreenElement, ScreenValue } from './model'
import { freshIds, type Built, type Operation, type OperationFault } from './ops'
import { equal, idsIn, isRecord, placeOf, places } from './places'
import {
  asWritten,
  freeName,
  GLOBAL_TYPES,
  defined,
  namesIn,
  SAMPLE_ROW_TYPE,
  sampleData,
  singular,
  typeParams,
  TYPES_MODULE,
} from './samples'
import { isElementValue, isNode, type TreeNode } from './tree'

const refused = (path: string, message: string): { ok: false; faults: OperationFault[] } => ({
  ok: false,
  faults: [{ path, message }],
})

/* -------------------------------------------------------------------------- */
/* Kinds                                                                      */
/* -------------------------------------------------------------------------- */

/** The kinds a value or a field of a list has. */
export type PlainKind = 'words' | 'number' | 'yes-no' | 'one-of' | 'words-list'

/** A plain value: its kind, the choices of `one-of`, and whether it may hold nothing. */
export interface PlainData {
  kind: PlainKind
  options?: string[]
  /** Whether it may be empty on purpose (`| null`). */
  empty?: boolean
}

/** A named part: a field of a list's items or of a group, or what an action is told. */
export interface DataPart extends PlainData {
  name: string
  /** Whether an item may leave the field out. Read and kept; a designer is not asked. */
  optional?: boolean
}

/** What a screen's input is, in a designer's terms. */
export type DataKind =
  | PlainData
  /** A list whose items have fields. */
  | { kind: 'list'; fields: DataPart[] }
  /** A group of fields. */
  | { kind: 'group'; fields: DataPart[] }
  /** Data shaped for a member, by the vocabulary's name for it (`TimelineEvent`), or a list of it. */
  | { kind: 'member'; type: string; list: boolean }
  /** What happens on a press or a change, and what it is told. */
  | { kind: 'action'; tells: DataPart[] }

const quote = (text: string) => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

/**
 * A chart's point: an object of any fields. The React package names it, and the vocabulary's data
 * types write it out, so it is named here.
 */
const CHART_DATUM = 'ChartDatum'

function writePlain(data: PlainData): string {
  const base = (() => {
    switch (data.kind) {
      case 'words':
        return 'string'
      case 'number':
        return 'number'
      case 'yes-no':
        return 'boolean'
      case 'words-list':
        return 'string[]'
      case 'one-of':
        return (data.options ?? []).map(quote).join(' | ') || 'string'
    }
  })()
  return data.empty === true ? `${base} | null` : base
}

const writeParts = (parts: readonly DataPart[], between: string) =>
  parts
    .map((part) => `${part.name}${part.optional === true ? '?' : ''}: ${writePlain(part)}`)
    .join(between)

/** The type a kind stands for, as an input's `type` holds it. */
export function writeDataKind(kind: DataKind): string {
  switch (kind.kind) {
    case 'list':
      return `{ ${writeParts(kind.fields, '; ')} }[]`
    case 'group':
      return `{ ${writeParts(kind.fields, '; ')} }`
    case 'member':
      return kind.list ? `${kind.type}[]` : kind.type
    case 'action':
      return `(${writeParts(kind.tells, ', ')}) => void`
    default:
      return writePlain(kind)
  }
}

function plainOf(shape: DataShape): PlainData | null {
  const parts = shape.kind === 'union' ? shape.parts : [shape]
  const held = parts.filter((part) => part.kind !== 'null')
  const empty = held.length < parts.length ? { empty: true } : {}
  const [only] = held
  if (held.length > 0 && held.every((part) => part.kind === 'literal')) {
    const values = held.map((part) => (part as { value: unknown }).value)
    if (values.every((value): value is string => typeof value === 'string')) {
      return { kind: 'one-of', options: values, ...empty }
    }
    // The registry prints a boolean as its two values.
    if (values.length === 2 && values.includes(true) && values.includes(false)) {
      return { kind: 'yes-no', ...empty }
    }
    return null
  }
  if (held.length !== 1 || only === undefined) return null
  switch (only.kind) {
    case 'string':
      return { kind: 'words', ...empty }
    case 'number':
      return { kind: 'number', ...empty }
    case 'boolean':
      return { kind: 'yes-no', ...empty }
    case 'list':
      return only.item.kind === 'string' ? { kind: 'words-list', ...empty } : null
    default:
      return null
  }
}

function partsOf(shape: DataShape): DataPart[] | null {
  if (shape.kind !== 'object' || shape.name !== undefined || shape.rest !== undefined) return null
  const parts: DataPart[] = []
  for (const field of shape.fields) {
    const plain = plainOf(field.shape)
    if (plain === null) return null
    parts.push({ name: field.name, ...plain, ...(field.optional ? { optional: true } : {}) })
  }
  return parts
}

/** What an action's type says it is told, or `null` when it cannot be read. */
function tellsOf(type: string, dataTypes: readonly SpecDataType[]): DataPart[] | null {
  const names = parameterNames(type)
  if (names === null) return null
  if (names.length === 0) return []
  const inside = /^\((.*)\)\s*=>\s*void$/s.exec(type.trim())?.[1]
  if (inside === undefined) return null
  return partsOf(readDataType(`{ ${inside} }`, dataTypes))
}

/** A type's text with what does not change its meaning evened out, to compare two. */
const evened = (type: string) =>
  type
    .replace(/"((?:[^"\\]|\\.)*)"/g, "'$1'")
    .replace(/[;,](?=\s*\})/g, '')
    .replace(/,/g, ';')
    .replace(/\s+/g, '')
    .replace(/^readonly/, '')

/**
 * The kind an input's type stands for, or `null` for a type no kind does. A type is read as a
 * kind only when the kind writes the same type back, so changing one part of it keeps the rest.
 */
export function readDataKind(
  type: string,
  dataTypes: readonly SpecDataType[] = [],
): DataKind | null {
  const kind = ((): DataKind | null => {
    if (isActionType(type)) {
      const tells = tellsOf(type, dataTypes)
      return tells === null ? null : { kind: 'action', tells }
    }
    const named = /^(?:readonly\s+)?([A-Z]\w*)(\[\])?$/.exec(type.trim())
    const isNamed = (name: string | undefined) =>
      name === CHART_DATUM || dataTypes.some((each) => each.name === name)
    if (named !== null && isNamed(named[1])) {
      return { kind: 'member', type: named[1] as string, list: named[2] !== undefined }
    }
    const shape = readDataType(type, dataTypes)
    const plain = plainOf(shape)
    if (plain !== null) return plain
    if (shape.kind === 'list') {
      const fields = partsOf(shape.item)
      return fields === null ? null : { kind: 'list', fields }
    }
    const fields = partsOf(shape)
    return fields === null ? null : { kind: 'group', fields }
  })()
  return kind !== null && evened(writeDataKind(kind)) === evened(type) ? kind : null
}

/* -------------------------------------------------------------------------- */
/* Paths and lists                                                            */
/* -------------------------------------------------------------------------- */

/** A list an element is drawn for each item of: the path it reads and its item's name. */
export interface ListAround {
  each: string
  as: string
}

/** The lists (`$each`) that hold the element with this id, outermost first. */
export function listsAround(root: ScreenElement, id: string): ListAround[] {
  let found: ListAround[] = []
  const search = (value: unknown, around: ListAround[]): boolean => {
    if (Array.isArray(value)) return value.some((item) => search(item, around))
    if (!isRecord(value)) return false
    if (isNode(value) && value.id === id) {
      found = around
      return true
    }
    if (typeof value['$each'] === 'string' && typeof value['as'] === 'string') {
      return search(value['element'], [...around, { each: value['$each'], as: value['as'] }])
    }
    return Object.values(value).some((field) => search(field, around))
  }
  search(root, [])
  return found
}

/** A path from an input down, with `*` for a list's item: `['tickets', '*', 'subject']`. */
type FullPath = readonly string[]
type Scope = ReadonlyMap<string, FullPath>

const fullPath = (written: string, scope: Scope): FullPath => {
  const [head = written, ...rest] = written.split('.')
  return [...(scope.get(head) ?? [head]), ...rest]
}

/** What reads a path: a prop or a child, an event, a list or a choice. */
type Reads = 'shows' | 'runs' | 'repeats' | 'chooses' | 'tells'

/**
 * A tree with every path in it rewritten: bindings, what an action is told (`with`), lists, their
 * keys, and choices. `change` is given each path in full, with what reads it and the element and
 * prop it is in, and answers the path to write in full, whose first parts, the ones an item's name
 * stands for, are not written. The same tree when nothing changes.
 */
function rewritePaths<T>(
  tree: T,
  change: (
    path: FullPath,
    at: { reads: Reads; element?: ScreenElement; prop?: string },
  ) => FullPath,
): T {
  const written = (path: string, scope: Scope, at: Parameters<typeof change>[1]): string => {
    const [head = path] = path.split('.')
    const item = scope.get(head)
    const next = change(fullPath(path, scope), at)
    return item === undefined ? next.join('.') : [head, ...next.slice(item.length)].join('.')
  }
  const walk = (
    value: unknown,
    scope: Scope,
    at: { element?: ScreenElement; prop?: string },
  ): unknown => {
    if (Array.isArray(value)) {
      const next = value.map((item) => walk(item, scope, at))
      return next.every((item, index) => item === value[index]) ? value : next
    }
    if (!isRecord(value)) return value
    let next: Record<string, unknown> = value
    const put = (key: string, field: unknown) => {
      if (next[key] === field) return
      if (next === value) next = { ...value }
      next[key] = field
    }
    if (isElementValue(value)) {
      const element = value as ScreenElement
      if (element.props !== undefined) {
        const props: Record<string, unknown> = {}
        for (const [name, prop] of Object.entries(element.props)) {
          props[name] = walk(prop, scope, { element, prop: name })
        }
        if (Object.keys(props).some((name) => props[name] !== element.props?.[name])) {
          put('props', props)
        }
      }
      if (element.children !== undefined)
        put('children', walk(element.children, scope, { element }))
      return next
    }
    if (typeof value['$'] === 'string') {
      const told = Array.isArray(value['with'])
      const event = told || (at.prop !== undefined && /^on[A-Z]/.test(at.prop))
      put('$', written(value['$'], scope, { ...at, reads: event ? 'runs' : 'shows' }))
      if (told) {
        const passed = (value['with'] as string[]).map((path) =>
          written(path, scope, { ...at, reads: 'tells' }),
        )
        if (!equal(passed, value['with'])) put('with', passed)
      }
      return next
    }
    if (typeof value['$each'] === 'string' && typeof value['as'] === 'string') {
      const item = [...fullPath(value['$each'], scope), '*']
      put('$each', written(value['$each'], scope, { ...at, reads: 'repeats' }))
      if (typeof value['key'] === 'string') {
        const key = change([...item, ...value['key'].split('.')], { ...at, reads: 'repeats' })
        put('key', key.slice(item.length).join('.'))
      }
      put('element', walk(value['element'], new Map([...scope, [value['as'], item]]), at))
      return next
    }
    if (typeof value['$when'] === 'string' && isRecord(value['cases'])) {
      put('$when', written(value['$when'], scope, { ...at, reads: 'chooses' }))
    }
    for (const key of ['cases', '$object']) {
      const held = value[key]
      if (!isRecord(held)) continue
      const fields: Record<string, unknown> = {}
      for (const [name, field] of Object.entries(held)) fields[name] = walk(field, scope, at)
      if (Object.keys(held).some((name) => fields[name] !== held[name])) put(key, fields)
    }
    return next
  }
  return walk(tree, new Map(), {}) as T
}

/** One thing on the screen that uses a piece of data or an action. */
export interface DataUse {
  /** Whether it shows it, runs it, repeats over it, chooses by it, or tells an action it. */
  how: Reads
  /** The element, and the prop when it is one. */
  element: string
  component: string
  prop?: string
  /** The placed block that holds the element, when one does. */
  block?: string
}

/**
 * What on a screen uses each of its inputs, by the input's name, the elements of the blocks
 * placed on it among them. An input nothing uses has no entry.
 */
export function dataUses(project: Project, screen: Screen): Map<string, DataUse[]> {
  const uses = new Map<string, DataUse[]>()
  const read = (root: ScreenElement, block: string | undefined) => {
    rewritePaths(root, (path, { reads, element, prop }) => {
      const input = path[0] as string
      const use: DataUse = {
        how: reads,
        element: element?.id ?? root.id,
        component: element?.component ?? root.component,
        ...(prop === undefined ? {} : { prop }),
        ...(block === undefined ? {} : { block }),
      }
      const held = uses.get(input) ?? []
      if (!held.some((each) => equal(each, use))) uses.set(input, [...held, use])
      return path
    })
  }
  read(screen.root, undefined)
  const seen = new Set<string>()
  const placed = (root: ScreenElement) => {
    for (const { node } of places(root)) {
      const id = '$block' in node ? node.$block : undefined
      const block = id === undefined ? undefined : project.blocks[id]
      if (block === undefined || seen.has(block.id)) continue
      seen.add(block.id)
      read(block.root, block.id)
      placed(block.root)
    }
  }
  placed(screen.root)
  return uses
}

/* -------------------------------------------------------------------------- */
/* What an element can show                                                   */
/* -------------------------------------------------------------------------- */

/** A piece of data an element can read where it is: an input, a list's item, or a field of one. */
export interface DataPath {
  /** As a binding writes it: `email`, `summary.open`, `ticket.subject`. */
  path: string
  /** Whether it is the item of a list the element is drawn for, or the screen's own. */
  from: 'item' | 'screen'
  shape: DataShape
  /** Whether the data may leave the field out, so only a place that may be left out takes it. */
  optional: boolean
}

/** How many fields deep a path is offered. */
const PATH_DEPTH = 3

/** The shape at the end of a path, given the shape at its start. */
function stepInto(shape: DataShape | undefined, names: readonly string[]): DataShape | undefined {
  let at = shape
  for (const name of names) {
    const bare = at === undefined ? undefined : withoutNull(at)
    at =
      name === '*'
        ? bare?.kind === 'list'
          ? bare.item
          : undefined
        : bare?.kind === 'object'
          ? (bare.fields.find((field) => field.name === name)?.shape ?? bare.rest)
          : undefined
  }
  return at
}

function withoutNull(shape: DataShape): DataShape {
  if (shape.kind !== 'union') return shape
  const parts = shape.parts.filter((part) => part.kind !== 'null')
  return parts.length === 1 ? (parts[0] as DataShape) : { kind: 'union', parts }
}

function scopeAt(root: ScreenElement, id: string): Map<string, FullPath> {
  const scope = new Map<string, FullPath>()
  for (const list of listsAround(root, id)) scope.set(list.as, [...fullPath(list.each, scope), '*'])
  return scope
}

/** The shape of what a written path reads where the element `id` is, or `undefined`. */
export function shapeOfPath(
  screen: Screen,
  id: string,
  written: string,
  registry: ProjectRegistry,
): DataShape | undefined {
  const [input, ...rest] = fullPath(written, scopeAt(screen.root, id))
  const held = screen.inputs.find((each) => each.name === input)
  if (held === undefined || isActionType(held.type)) return undefined
  return stepInto(readDataType(held.type, registry.dataTypes ?? []), rest)
}

/**
 * The data an element can read where it is: the items of the lists it is drawn for, the nearest
 * first, then the screen's own, each with the fields under it. Actions are left out.
 */
export function dataPaths(screen: Screen, id: string, registry: ProjectRegistry): DataPath[] {
  const found: DataPath[] = []
  const add = (
    path: string,
    from: DataPath['from'],
    shape: DataShape,
    depth: number,
    optional = false,
  ) => {
    found.push({ path, from, shape, optional })
    // Nothing is read inside a group that may not be there.
    if (shape.kind !== 'object' || optional || depth >= PATH_DEPTH) return
    for (const field of shape.fields) {
      if (field.shape.kind === 'function') continue
      add(`${path}.${field.name}`, from, field.shape, depth + 1, field.optional)
    }
  }
  for (const list of listsAround(screen.root, id).reverse()) {
    const shape = shapeOfPath(screen, id, list.as, registry)
    if (shape !== undefined) add(list.as, 'item', shape, 0)
  }
  for (const input of screen.inputs) {
    if (isActionType(input.type)) continue
    add(input.name, 'screen', readDataType(input.type, registry.dataTypes ?? []), 0)
  }
  return found
}

const NO_PARAMS: ReadonlySet<string> = new Set()

const isOpenRecord = (shape: DataShape): boolean =>
  shape.kind === 'object' && shape.fields.length === 0 && shape.rest !== undefined

/**
 * Whether every value of one shape is a value of another, as far as both can be read. A type
 * that cannot be read takes only data that cannot be read either, so a choice is offered only
 * where it is known to fit. A number is drawn as words where a place draws its content.
 */
export function shapeFits(
  given: DataShape,
  wanted: DataShape,
  params: ReadonlySet<string> = NO_PARAMS,
  depth = 0,
): boolean {
  if (depth > 6) return true
  // A member's own type parameter (DataTable's `Row`) is whatever the data's items are.
  if (wanted.kind === 'unknown' && params.has(wanted.text)) return given.kind === 'object'
  if (given.kind === 'union')
    return given.parts.every((part) => shapeFits(part, wanted, params, depth))
  if (wanted.kind === 'union') {
    if (wanted.parts.some((part) => shapeFits(given, part, params, depth))) return true
    // `true` and `false` listed apart are a boolean.
    return (
      given.kind === 'boolean' &&
      [true, false].every((value) =>
        wanted.parts.some((part) => part.kind === 'literal' && part.value === value),
      )
    )
  }
  if (given.kind === 'unknown' || wanted.kind === 'unknown') {
    // The vocabulary writes `ChartDatum` out where a chart takes it: an object of any fields.
    if (given.kind === 'unknown' && given.text === CHART_DATUM) return isOpenRecord(wanted)
    return (
      given.kind === 'unknown' &&
      wanted.kind === 'unknown' &&
      evened(given.text) === evened(wanted.text)
    )
  }
  if (wanted.kind === 'node') {
    return (
      ['string', 'number', 'node'].includes(given.kind) ||
      (given.kind === 'literal' && typeof given.value !== 'boolean')
    )
  }
  switch (given.kind) {
    case 'literal':
      return wanted.kind === 'literal'
        ? given.value === wanted.value
        : wanted.kind === typeof given.value
    case 'list':
      return wanted.kind === 'list' && shapeFits(given.item, wanted.item, params, depth + 1)
    case 'object': {
      if (wanted.kind !== 'object') return false
      if (given.name !== undefined && given.name === wanted.name) return true
      const { rest } = wanted
      return (
        wanted.fields.every((field) => {
          const held = given.fields.find((each) => each.name === field.name)
          if (held === undefined) return field.optional
          return (
            (!held.optional || field.optional) &&
            shapeFits(held.shape, field.shape, params, depth + 1)
          )
        }) &&
        (rest === undefined ||
          given.fields.every((field) => shapeFits(field.shape, rest, params, depth + 1)))
      )
    }
    default:
      return given.kind === wanted.kind
  }
}

/** The props of a member or a part, as the vocabulary types them. */
function propsOf(component: string, registry: ProjectRegistry): readonly PropType[] {
  const [owner, part] = component.split('.') as [string, string | undefined]
  const member = registry.components.find((candidate) => candidate.name === owner)
  if (part !== undefined) return member?.parts.find((each) => each.name === part)?.props ?? []
  return (
    member?.props ??
    registry.exceptions.primitives.find((primitive) => primitive.name === owner)?.props ??
    []
  )
}

/** A prop as the vocabulary types it. */
type PropType = { readonly name: string; readonly type: string; readonly optional: boolean }

/** The data an element's prop can be bound to where the element is. */
export function dataForProp(
  screen: Screen,
  element: Pick<ScreenElement, 'id' | 'component'>,
  prop: { type: string },
  registry: ProjectRegistry,
): DataPath[] {
  const dataTypes = registry.dataTypes ?? []
  const wanted = readDataType(prop.type, dataTypes)
  const params = typeParams(propsOf(element.component, registry), dataTypes)
  const mayBeOut = /\bundefined\b|ReactNode/.test(prop.type)
  return dataPaths(screen, element.id, registry).filter(
    (path) => (!path.optional || mayBeOut) && shapeFits(path.shape, wanted, params),
  )
}

/**
 * The type a new piece of data is given to fill a prop: the prop's own, less `undefined`. A place
 * for something drawn takes words. A member's type parameter is the item of the list its other
 * props are bound to, so a table's columns name its rows' fields, else one small row type.
 */
export function typeForProp(
  screen: Screen,
  element: ScreenElement,
  prop: { type: string },
  registry: ProjectRegistry,
): string {
  const dataTypes = registry.dataTypes ?? []
  const props = propsOf(element.component, registry)
  const shape = readDataType(prop.type, dataTypes)
  const kinds = shape.kind === 'union' ? shape.parts.map((part) => part.kind) : [shape.kind]
  if (kinds.includes('node')) return 'string'
  const params = typeParams(props, dataTypes)
  let type = defined(prop.type)
  if (params.size > 0) {
    const item = props.flatMap((each) => {
      const row = /^(?:readonly )?([A-Z]\w*)\[\]$/.exec(defined(each.type))?.[1]
      const held = element.props?.[each.name]
      if (row === undefined || !params.has(row) || !isRecord(held)) return []
      const input = screen.inputs.find((candidate) => candidate.name === held['$'])
      const written = input === undefined ? null : /^(.*)\[\]$/s.exec(input.type)
      return written === null ? [] : [written[1] as string]
    })[0]
    const names = new RegExp(`\\b(${[...params].join('|')})\\b`, 'g')
    type = type.replace(names, () => item ?? SAMPLE_ROW_TYPE)
  }
  // A plain kind is written as an input writes it: `boolean`, `'open' | 'solved'`.
  const plain = plainOf(readDataType(type, dataTypes))
  return plain === null ? unwrap(type) : writePlain(plain)
}

/** An action an event can run, with what it may be told of the item the element is drawn for. */
export interface ActionChoice {
  name: string
  /**
   * What of the list's item the action can be told, best first: the item's own name for itself
   * (`id`) before its other fields. Empty when it is told nothing of the item.
   */
  tells: string[]
}

/**
 * The actions of a screen an element's event can run. An action takes what the event hands it, or
 * less. One that asks for more than nothing can be told a field of the item instead.
 */
export function actionsForProp(
  screen: Screen,
  id: string,
  prop: { type: string },
  registry: ProjectRegistry,
): ActionChoice[] {
  const dataTypes = registry.dataTypes ?? []
  const items = dataPaths(screen, id, registry).filter((path) => path.from === 'item')
  const handed = tellsShapes(prop.type, dataTypes)
  const node = placeOf(screen.root, id)?.node
  // A table hands a row's event its row, whose type is the member's own parameter.
  const params =
    node !== undefined && 'component' in node
      ? typeParams(propsOf(node.component, registry), dataTypes)
      : NO_PARAMS
  const gives = (given: DataShape, asked: DataShape) =>
    given.kind === 'unknown' && params.has(given.text)
      ? asked.kind === 'object'
      : shapeFits(given, asked)
  return screen.inputs.flatMap((input): ActionChoice[] => {
    if (!isActionType(input.type)) return []
    const asked = tellsShapes(input.type, dataTypes)
    if (asked === null) {
      return evened(input.type) === evened(prop.type.replace(/\s*\|\s*undefined\s*$/, ''))
        ? [{ name: input.name, tells: [] }]
        : []
    }
    const [first] = asked
    const tells =
      first === undefined
        ? []
        : items
            .filter((path) => !path.optional && shapeFits(path.shape, first))
            .map((path) => path.path)
            .sort((a, b) => Number(/(^|\.)id$/.test(b)) - Number(/(^|\.)id$/.test(a)))
    const takesEvent =
      asked.length === 0 ||
      (handed !== null &&
        asked.length <= handed.length &&
        asked.every((shape, index) => gives(handed[index] as DataShape, shape)))
    return takesEvent || tells.length > 0 ? [{ name: input.name, tells }] : []
  })
}

/** The shapes of what a function type is handed, or `null` when they cannot be read. */
function tellsShapes(type: string, dataTypes: readonly SpecDataType[]): DataShape[] | null {
  // An optional event's type stands in brackets, beside `undefined`.
  const bare = unwrap(type.replace(/\s*\|\s*undefined\s*$/, '').trim())
  const names = parameterNames(bare)
  if (names === null) return null
  if (names.length === 0) return []
  const inside = /^\((.*)\)\s*=>/s.exec(bare)?.[1]
  if (inside === undefined) return null
  const shape = readDataType(`{ ${inside} }`, dataTypes)
  if (shape.kind !== 'object' || shape.fields.length !== names.length) return null
  return shape.fields.map((field) => field.shape)
}

/* -------------------------------------------------------------------------- */
/* The screen's own data                                                      */
/* -------------------------------------------------------------------------- */

/** The names a screen has given already: its inputs, and its lists' items. */
function takenNames(screen: Screen): Set<string> {
  const names = new Set(screen.inputs.map((input) => input.name))
  const walk = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(walk)
    else if (isRecord(value)) {
      if (typeof value['$each'] === 'string' && typeof value['as'] === 'string')
        names.add(value['as'])
      Object.values(value).forEach(walk)
    }
  }
  walk(screen.root)
  return names
}

/**
 * A name no input and no list's item of the screen has: `name`, or `name` with a number. A word a
 * language has taken, such as `class`, gains "Data".
 */
export const freeDataName = (screen: Screen, name: string): string =>
  freeName(isTakenWord(name) ? `${name}Data` : name, takenNames(screen))

/** The `screen.set` that brings a screen's imported types up to its inputs, or nothing. */
function typesOps(
  screen: Screen,
  inputs: Screen['inputs'],
  registry: ProjectRegistry,
): Operation[] {
  const known = new Set([...(registry.dataTypes ?? []).map((type) => type.name), CHART_DATUM])
  const elsewhere = new Set(
    Object.entries(screen.types ?? {}).flatMap(([module, names]) =>
      module === TYPES_MODULE ? [] : names,
    ),
  )
  const held = screen.types?.[TYPES_MODULE] ?? []
  const used = new Set(
    inputs
      .flatMap((input) => namesIn(input.type))
      .filter((name) => !GLOBAL_TYPES.has(name) && !elsewhere.has(name)),
  )
  const kept = held.filter((name) => used.has(name))
  const added = [...used].filter((name) => !held.includes(name) && known.has(name))
  if (kept.length === held.length && added.length === 0) return []
  // In the order of the alphabet, as an import is written, whatever order they came in.
  const next = [...kept, ...added].sort((a, b) => (a < b ? -1 : 1))
  const { [TYPES_MODULE]: _held, ...others } = screen.types ?? {}
  const types = next.length > 0 ? { ...others, [TYPES_MODULE]: next } : others
  return [
    {
      type: 'screen.set',
      id: screen.id,
      field: 'types',
      ...(Object.keys(types).length > 0 ? { value: types } : {}),
    },
  ]
}

/** A new piece of data or an action. */
export interface NewData {
  name: string
  type: string
  /** What every state holds for it. Left out, the canvas shows a sample until a state holds one. */
  value?: Json
}

/**
 * The operations that give a screen new data or a new action. A value goes into every state, and
 * a screen with no states gains one, "Default", to hold it.
 */
export function addData(
  screen: Screen,
  data: NewData,
  registry: ProjectRegistry,
  make: (kind: IdKind) => string = newId,
): Operation[] {
  const inputs = [...screen.inputs, { name: data.name, type: data.type }]
  const ops: Operation[] = [
    { type: 'screen.set', id: screen.id, field: 'inputs', value: inputs },
    ...typesOps(screen, inputs, registry),
  ]
  if (data.value === undefined) return ops
  const value = { [data.name]: data.value }
  const states = screen.states ?? []
  if (states.length === 0) {
    ops.push({
      type: 'state.add',
      screen: screen.id,
      state: { id: make('state'), name: 'Default', data: value },
    })
  }
  for (const state of states) {
    ops.push({
      type: 'state.set',
      screen: screen.id,
      id: state.id,
      data: { ...state.data, ...value },
    })
  }
  return ops
}

/**
 * The operations that take data or actions out of a screen, with what its states hold for them.
 * One that something on the screen still uses is refused.
 */
export function removeData(
  project: Project,
  screen: Screen,
  names: readonly string[],
  registry: ProjectRegistry,
): Built {
  const uses = dataUses(project, screen)
  const used = names.filter((name) => uses.has(name))
  if (used.length > 0) return refused('names', `the screen still uses ${used.join(', ')}`)
  const gone = new Set(names)
  const inputs = screen.inputs.filter((input) => !gone.has(input.name))
  if (inputs.length === screen.inputs.length) return refused('names', 'the screen has no such data')
  const ops: Operation[] = []
  for (const state of screen.states ?? []) {
    if (!names.some((name) => name in state.data)) continue
    const data = Object.fromEntries(Object.entries(state.data).filter(([name]) => !gone.has(name)))
    ops.push({ type: 'state.set', screen: screen.id, id: state.id, data })
  }
  ops.push({ type: 'screen.set', id: screen.id, field: 'inputs', value: inputs })
  ops.push(...typesOps(screen, inputs, registry))
  return { ok: true, ops }
}

/**
 * A value made to fit a shape, keeping what of it fits: a field the shape lacks is left out, one it
 * needs is a sample, and words, numbers and yes or no are read from each other. `undefined` where
 * nothing of it fits.
 */
export function conformed(
  value: Json | undefined,
  shape: DataShape,
  hint: { name?: string; index?: number } = {},
): Json | undefined {
  if (value === undefined) return undefined
  if (dataMisfit(value, shape) === null) return value
  if (value === null) return undefined
  const bare = withoutNull(shape)
  switch (bare.kind) {
    case 'string':
      return typeof value === 'number' || typeof value === 'boolean' ? String(value) : undefined
    case 'number': {
      const read = typeof value === 'string' && value.trim() !== '' ? Number(value) : Number.NaN
      return Number.isFinite(read) ? read : undefined
    }
    case 'list':
      return Array.isArray(value)
        ? value.flatMap((item, index) => {
            const next =
              conformed(item, bare.item, { ...hint, index }) ??
              sampleData(bare.item, { ...hint, index, depth: 1 })
            return next === undefined ? [] : [next]
          })
        : undefined
    case 'object': {
      if (!isRecord(value)) return undefined
      const out: Record<string, Json> = {}
      for (const field of bare.fields) {
        const at = { name: field.name, index: hint.index ?? 0 }
        const next =
          conformed(value[field.name] as Json | undefined, field.shape, at) ??
          (field.optional ? undefined : sampleData(field.shape, { ...at, depth: 1 }))
        if (next !== undefined) out[field.name] = next
      }
      return dataMisfit(out, shape) === null ? out : undefined
    }
    default:
      return undefined
  }
}

/** A change to a piece of data or an action. */
export interface DataChange {
  name?: string
  type?: string
  /** The fields given another name, from the old name to the new. */
  fields?: Readonly<Record<string, string>>
}

/**
 * The operations that rename a piece of data, change its kind, or rename its fields. Every path
 * that reads it follows, each state keeps what still fits, and a field a state now lacks is given
 * a sample. The screen is replaced as one, since its elements, its data and its states change
 * together.
 */
export function changeData(
  project: Project,
  screen: Screen,
  name: string,
  change: DataChange,
  registry: ProjectRegistry,
): Built {
  const input = screen.inputs.find((each) => each.name === name)
  if (input === undefined) return refused('name', `the screen has no data \`${name}\``)
  const next = change.name ?? name
  if (next !== name && takenNames(screen).has(next)) {
    return refused('name', `the screen has data called \`${next}\` already`)
  }
  const fields = new Map(Object.entries(change.fields ?? {}).filter(([from, to]) => from !== to))
  const moves = next !== name || fields.size > 0
  const block = moves
    ? dataUses(project, screen)
        .get(name)
        ?.find((use) => use.block !== undefined)?.block
    : undefined
  if (block !== undefined) {
    return refused(
      'name',
      `the block “${project.blocks[block]?.name ?? block}” shows it by this name, on every screen it is placed on`,
    )
  }
  const type = change.type ?? input.type
  const list = readDataType(input.type, registry.dataTypes ?? []).kind === 'list'
  const at = list ? 2 : 1
  const root = !moves
    ? screen.root
    : rewritePaths(screen.root, (path) => {
        if (path[0] !== name) return path
        return path.map((part, index) =>
          index === 0 ? next : index === at ? (fields.get(part) ?? part) : part,
        )
      })
  const shape = readDataType(type, registry.dataTypes ?? [])
  const renamed = (value: Json): Json => {
    const one = (item: Json): Json =>
      isRecord(item)
        ? (Object.fromEntries(
            Object.entries(item).map(([key, field]) => [fields.get(key) ?? key, field]),
          ) as Json)
        : item
    return Array.isArray(value) ? value.map(one) : one(value)
  }
  const action = isActionType(type)
  const states = screen.states?.map((state) => {
    if (!Object.hasOwn(state.data, name)) return state
    const data: Record<string, Json> = {}
    for (const [key, value] of Object.entries(state.data)) {
      if (key !== name) {
        data[key] = value
        continue
      }
      const kept = action ? undefined : conformed(renamed(value), shape, { name: next })
      if (kept !== undefined) data[next] = kept
    }
    return { ...state, data }
  })
  const inputs = screen.inputs.map((each) =>
    each.name === name ? { ...each, name: next, type } : each,
  )
  const types = typesOps(screen, inputs, registry)[0]
  const { types: held, ...rest } = screen
  const imported = types === undefined ? held : (types as { value?: Screen['types'] }).value
  return {
    ok: true,
    ops: [
      {
        type: 'screen.replace',
        id: screen.id,
        screen: {
          ...rest,
          ...(imported === undefined ? {} : { types: imported }),
          inputs,
          ...(states === undefined ? {} : { states }),
          root,
        },
      },
    ],
  }
}

/* -------------------------------------------------------------------------- */
/* Lists and choices around an element                                        */
/* -------------------------------------------------------------------------- */

type EachForm = { $each: string; as: string; key?: string; element: TreeNode }
type WhenForm = { $when: string; cases: Record<string, ScreenValue> }

/** The list or the choice an element is drawn by, with the element that holds it. */
export type FormAround =
  | { kind: 'repeat'; form: EachForm; holder: ScreenElement; slot: string | undefined }
  | {
      kind: 'choose'
      form: WhenForm
      holder: ScreenElement
      slot: string | undefined
      /** The value the element is drawn for. */
      value: string
    }

const isEach = (value: unknown): value is EachForm =>
  isRecord(value) && typeof value['$each'] === 'string'
const isWhen = (value: unknown): value is WhenForm =>
  isRecord(value) && typeof value['$when'] === 'string' && isRecord(value['cases'])

/** The form an element or a placed block is drawn by, when it is one's own element. */
export function formAround(root: ScreenElement, id: string): FormAround | undefined {
  const place = placeOf(root, id)
  if (place === undefined || place.parent === null || place.seat.kind !== 'nested') return undefined
  const holder = place.parent
  const holds = (value: unknown): boolean =>
    isNode(value) ? value.id === id : Array.isArray(value) && value.some(holds)
  const search = (value: unknown, slot: string | undefined): FormAround | undefined => {
    if (isNode(value)) return undefined
    if (Array.isArray(value)) {
      for (const item of value) {
        const found = search(item, slot)
        if (found !== undefined) return found
      }
      return undefined
    }
    if (isEach(value)) {
      return holds(value.element)
        ? { kind: 'repeat', form: value, holder, slot }
        : search(value.element, slot)
    }
    if (isWhen(value)) {
      for (const [literal, branch] of Object.entries(value.cases)) {
        if (holds(branch)) return { kind: 'choose', form: value, holder, slot, value: literal }
        const found = search(branch, slot)
        if (found !== undefined) return found
      }
      return undefined
    }
    return isRecord(value) && isRecord(value['$object'])
      ? search(Object.values(value['$object']), slot)
      : undefined
  }
  for (const [name, value] of Object.entries(holder.props ?? {})) {
    const found = search(value, name)
    if (found !== undefined) return found
  }
  return search(holder.children, undefined)
}

/** Nothing is left of a value. */
const GONE = Symbol('gone')

/**
 * A value with one thing in it, found as the object it is, replaced, or taken out with `GONE`. What
 * is left empty goes too: a list with no element, a choice with no case. It does not look inside
 * the elements it meets.
 */
function swapped(value: unknown, target: unknown, by: unknown): unknown {
  if (value === target) return by
  if (isNode(value)) return value
  if (Array.isArray(value)) {
    const next = value.flatMap((item) => {
      const written = swapped(item, target, by)
      if (written === GONE) return []
      return item === target && Array.isArray(written) ? (written as unknown[]) : [written]
    })
    if (next.length === value.length && next.every((item, index) => item === value[index])) {
      return value
    }
    return next.length === 0 ? GONE : next
  }
  if (!isRecord(value)) return value
  if (isEach(value)) {
    const element = swapped(value.element, target, by)
    return element === value.element ? value : element === GONE ? GONE : { ...value, element }
  }
  for (const key of ['cases', '$object']) {
    const held = value[key]
    if (!isRecord(held)) continue
    let changed = false
    const next: Record<string, unknown> = {}
    for (const [name, field] of Object.entries(held)) {
      const written = swapped(field, target, by)
      if (written !== field) changed = true
      if (written !== GONE) next[name] = written
    }
    if (!changed) return value
    return key === 'cases' && Object.keys(next).length === 0 ? GONE : { ...value, [key]: next }
  }
  return value
}

/** The operation that writes an element's children or one of its props with a thing in it swapped. */
function swapIn(
  screen: Screen,
  holder: ScreenElement,
  slot: string | undefined,
  target: unknown,
  by: unknown,
): Operation {
  if (slot === undefined) {
    const children = swapped(holder.children ?? [], target, by)
    return {
      type: 'element.setChildren',
      screen: screen.id,
      id: holder.id,
      children: children === GONE ? [] : (children as ScreenValue[]),
    }
  }
  const value = swapped(holder.props?.[slot], target, by)
  return {
    type: 'element.setProp',
    screen: screen.id,
    id: holder.id,
    name: slot,
    ...(value === GONE ? {} : { value: value as ScreenValue }),
  }
}

/** The removals of the arrows that start on nodes that go. */
const arrowsOf = (project: Project, screen: Screen, gone: ReadonlySet<string>): Operation[] =>
  project.canvas.arrows
    .filter((arrow) => arrow.from.screen === screen.id && gone.has(arrow.from.element))
    .map((arrow) => ({ type: 'arrow.remove', id: arrow.id }))

/**
 * The operations that remove an element drawn by a list, a choice or a group of fields, which
 * `element.remove` refuses: a list goes with its element, and a choice draws nothing for the
 * element's value, or goes when no value draws anything.
 */
export function removeDrawn(project: Project, screen: Screen, id: string): Built {
  const place = placeOf(screen.root, id)
  if (place === undefined || place.parent === null || place.seat.kind !== 'nested') {
    return refused('id', 'the element is not drawn from data')
  }
  const { parent: holder, node } = place
  const holds = (value: unknown): boolean =>
    value === node ||
    (!isNode(value) &&
      ((Array.isArray(value) && value.some(holds)) ||
        (isRecord(value) && Object.values(value).some(holds))))
  const slot = Object.entries(holder.props ?? {}).find(([, value]) => holds(value))?.[0]
  return {
    ok: true,
    ops: [
      ...arrowsOf(project, screen, new Set(idsIn(node))),
      swapIn(screen, holder, slot, node, GONE),
    ],
  }
}

/** An element's own seat in the element that holds it, for what puts a form around it. */
function ownSeat(
  screen: Screen,
  id: string,
): { node: TreeNode; holder: ScreenElement; slot: string | undefined } | string {
  const place = placeOf(screen.root, id)
  if (place === undefined) return 'the screen holds no such element'
  if (place.parent === null || place.seat.kind === 'root') {
    return 'the screen’s outermost element is drawn once — choose an element inside it'
  }
  if (place.seat.kind === 'nested') {
    return 'the element is drawn from data already — stop that first, or put it in a group'
  }
  return {
    node: place.node,
    holder: place.parent,
    slot: place.seat.kind === 'prop' ? place.seat.slot : undefined,
  }
}

/** The lists an element can be drawn for each item of, where it is. */
export function listPaths(screen: Screen, id: string, registry: ProjectRegistry): DataPath[] {
  return dataPaths(screen, id, registry).filter(
    (path) => !path.optional && withoutNull(path.shape).kind === 'list',
  )
}

/** The field that tells a list's items apart: `id` or `key`, else the first whose values differ. */
function keyOf(screen: Screen, full: FullPath, item: DataShape | undefined): string | undefined {
  if (item === undefined || item.kind !== 'object') return undefined
  const plain = item.fields.filter(
    (field) => !field.optional && ['string', 'number'].includes(field.shape.kind),
  )
  const named = plain.find((field) => field.name === 'id' || field.name === 'key')
  if (named !== undefined) return named.name
  const apart = plain.find((field) =>
    (screen.states ?? []).every((state) => {
      const held = readAt(state.data, full)
      if (!Array.isArray(held)) return true
      const values = held.map((each) => (isRecord(each) ? each[field.name] : undefined))
      return new Set(values).size === values.length
    }),
  )
  return (apart ?? plain[0])?.name
}

/** The value at a full path in a state's data; an item is the list's first. */
function readAt(data: Readonly<Record<string, Json>>, full: FullPath): Json | undefined {
  let at: unknown = data
  for (const part of full) {
    if (part === '*') at = Array.isArray(at) ? at[0] : undefined
    else at = isRecord(at) && Object.hasOwn(at, part) ? at[part] : undefined
  }
  return at as Json | undefined
}

/**
 * What a path reads where the element `id` is: the value the state `state` holds, a list's item
 * being its first, else a sample of its type, which is what the canvas shows.
 */
export function valueOfPath(
  screen: Screen,
  id: string,
  path: string,
  state: string | undefined,
  registry: ProjectRegistry,
): Json | undefined {
  const full = fullPath(path, scopeAt(screen.root, id))
  const data = (screen.states ?? []).find((each) => each.id === state)?.data ?? {}
  const held = readAt(data, full)
  if (held !== undefined) return held
  const shape = shapeOfPath(screen, id, path, registry)
  return shape === undefined
    ? undefined
    : sampleData(shape, { name: path.split('.').at(-1) as string })
}

/** A name for a list's item: the list's in the singular, made apart from the screen's names. */
function itemName(screen: Screen, list: string): string {
  const last = list.split('.').at(-1) as string
  const small = last.charAt(0).toLowerCase() + last.slice(1)
  const one = singular(small)
  return freeName(one === small || isTakenWord(one) ? `${small}Item` : one, takenNames(screen))
}

/** The operations that draw an element once for each item of a list, and the item's name. */
export function repeatElement(
  screen: Screen,
  id: string,
  list: string,
  registry: ProjectRegistry,
): { ok: true; ops: Operation[]; as: string } | { ok: false; faults: OperationFault[] } {
  const seat = ownSeat(screen, id)
  if (typeof seat === 'string') return refused('id', seat)
  const shape = shapeOfPath(screen, id, list, registry)
  const bare = shape === undefined ? undefined : withoutNull(shape)
  if (bare?.kind !== 'list') return refused('list', `\`${list}\` is no list of the screen`)
  const as = itemName(screen, list)
  const key = keyOf(screen, fullPath(list, scopeAt(screen.root, id)), bare.item)
  const form = { $each: list, as, ...(key === undefined ? {} : { key }), element: seat.node }
  return { ok: true, ops: [swapIn(screen, seat.holder, seat.slot, seat.node, form)], as }
}

/** The props whose words a list made from an element takes, in the order they are looked for. */
const WORD_PROPS = [
  'title',
  'label',
  'heading',
  'name',
  'value',
  'text',
  'description',
  'message',
] as const

/** The most fields a list made from an element is given. */
const MOST_FIELDS = 8

/** Whether a member is a control a person presses or changes, whose words name what it does. */
const isControl = (component: string, registry: ProjectRegistry): boolean =>
  registry.components
    .find((member) => member.name === component.split('.')[0])
    ?.props.some((prop) => prop.name === 'onClick' || prop.name === 'onChange') === true

/**
 * The operations that make a list from the words an element shows and draw the element for each of
 * its items: each word the element and what it holds show becomes a field, bound where it was
 * shown. The first item holds the words as they are, and two more differ by a number, for a
 * designer to write over. A button's words stay as they are, since they say what it does.
 */
export function repeatFromWords(
  screen: Screen,
  id: string,
  name: string,
  registry: ProjectRegistry,
  make: (kind: IdKind) => string = newId,
): { ok: true; ops: Operation[]; list: string } | { ok: false; faults: OperationFault[] } {
  const seat = ownSeat(screen, id)
  if (typeof seat === 'string') return refused('id', seat)
  if (takenNames(screen).has(name)) return refused('name', `the screen has \`${name}\` already`)
  const as = itemName(screen, name)
  const taken = new Set(['id'])
  const words: { field: string; text: string }[] = []
  const bound = (wanted: string, text: string): unknown => {
    if (words.length >= MOST_FIELDS) return text
    const field = freeName(wanted, taken)
    words.push({ field, text })
    return { $: `${as}.${field}` }
  }
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk)
    if (!isElementValue(value)) return value
    const element = value as ScreenElement
    if (isControl(element.component, registry)) return element
    const next: Record<string, unknown> = { ...element }
    const named = element.component.replace(/\./g, '')
    const own = named.charAt(0).toLowerCase() + named.slice(1)
    if (element.props !== undefined) {
      const props: Record<string, unknown> = { ...element.props }
      for (const prop of WORD_PROPS) {
        const held = props[prop]
        if (
          typeof held === 'string' &&
          held.trim() !== '' &&
          takesAnyWords(element, prop, registry)
        ) {
          props[prop] = bound(prop, held)
        }
      }
      for (const [prop, held] of Object.entries(props)) props[prop] = walk(held)
      next['props'] = props
    }
    if (element.children !== undefined) {
      const [only] = element.children
      next['children'] =
        element.children.length === 1 && typeof only === 'string' && only.trim() !== ''
          ? [bound(own, only)]
          : element.children.map(walk)
    }
    return next
  }
  const element = walk(seat.node)
  if (words.length === 0) {
    return refused('id', 'the element shows no words a list could hold')
  }
  const fields: DataPart[] = [
    { name: 'id', kind: 'words' },
    ...words.map((word) => ({ name: word.field, kind: 'words' as const })),
  ]
  const items = ['first', 'second', 'third'].map((key, index) => ({
    id: key,
    ...Object.fromEntries(
      words.map((word) => [word.field, index === 0 ? word.text : `${word.text} ${index + 1}`]),
    ),
  }))
  const form = { $each: name, as, key: 'id', element }
  return {
    ok: true,
    ops: [
      ...addData(
        screen,
        { name, type: writeDataKind({ kind: 'list', fields }), value: items },
        registry,
        make,
      ),
      swapIn(screen, seat.holder, seat.slot, seat.node, form),
    ],
    list: name,
  }
}

/** Whether a prop takes any words, not one of a closed set. */
function takesAnyWords(element: ScreenElement, prop: string, registry: ProjectRegistry): boolean {
  const type = propsOf(element.component, registry).find((each) => each.name === prop)?.type
  return type !== undefined && /\bstring\b|\bReactNode\b/.test(type.replace(/"[^"]*"/g, ''))
}

/**
 * The operations that draw a repeated element once again. What it showed of the list's item it now
 * holds itself, as the first item has it in the state `state`; an action is told nothing of it.
 */
export function stopRepeating(
  screen: Screen,
  id: string,
  state: string | undefined,
  registry: ProjectRegistry,
): Built {
  const around = formAround(screen.root, id)
  if (around?.kind !== 'repeat') return refused('id', 'the element is not repeated')
  const { form, holder, slot } = around
  let stuck: string | null = null
  const reads = (path: unknown) => typeof path === 'string' && path.split('.')[0] === form.as
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.flatMap((each) => {
        const next = walk(each)
        return next === undefined ? [] : [next]
      })
    }
    if (!isRecord(value)) return value
    if (typeof value['$'] === 'string') {
      if (reads(value['$'])) {
        const held = valueOfPath(screen, id, value['$'], state, registry)
        return held === undefined || held === null ? undefined : asWritten(held)
      }
      if (Array.isArray(value['with']) && value['with'].some(reads)) {
        const { with: told, ...binding } = value
        const left = (told as string[]).filter((path) => !reads(path))
        return left.length > 0 ? { ...binding, with: left } : binding
      }
      return value
    }
    if (reads(value['$each']) || reads(value['$when']))
      stuck = String(value['$each'] ?? value['$when'])
    const next: Record<string, unknown> = {}
    for (const [key, field] of Object.entries(value)) {
      const written = walk(field)
      if (written !== undefined) next[key] = written
    }
    return next
  }
  const element = walk(form.element)
  if (stuck !== null) {
    return refused('id', `something inside it is drawn by \`${String(stuck)}\` — stop that first`)
  }
  return { ok: true, ops: [swapIn(screen, holder, slot, form, element)] }
}

/** The operations that give a list's item another name, wherever the repeated element reads it. */
export function renameItem(screen: Screen, id: string, as: string): Built {
  const around = formAround(screen.root, id)
  if (around?.kind !== 'repeat') return refused('id', 'the element is not repeated')
  if (!/^[a-z][A-Za-z0-9]*$/.test(as)) return refused('as', 'starts with a small letter')
  const { form, holder, slot } = around
  if (as !== form.as && takenNames(screen).has(as)) {
    return refused('as', `the screen has \`${as}\` already`)
  }
  const named = (path: string) => {
    const [head, ...rest] = path.split('.')
    return head === form.as ? [as, ...rest].join('.') : path
  }
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk)
    if (!isRecord(value)) return value
    const next: Record<string, unknown> = {}
    for (const [key, field] of Object.entries(value)) {
      next[key] =
        ['$', '$each', '$when'].includes(key) && typeof field === 'string'
          ? named(field)
          : key === 'with' && typeof value['$'] === 'string' && Array.isArray(field)
            ? (field as string[]).map(named)
            : walk(field)
    }
    return next
  }
  return {
    ok: true,
    ops: [swapIn(screen, holder, slot, form, { ...form, as, element: walk(form.element) })],
  }
}

/** A value of the data that decides what is drawn, with the values it takes. */
export interface Decider {
  path: string
  from: DataPath['from']
  /** `true` and `false`, or the words of its set. */
  values: string[]
}

/**
 * The data that can decide what is drawn where an element is: yes or no anywhere, and one of a
 * set where it is a piece of the screen's data itself, since the format reads the set from the
 * input's type.
 */
export function deciders(screen: Screen, id: string, registry: ProjectRegistry): Decider[] {
  return dataPaths(screen, id, registry).flatMap(({ path, from, shape, optional }): Decider[] => {
    if (optional) return []
    if (shape.kind === 'boolean') return [{ path, from, values: ['true', 'false'] }]
    if (from === 'item' || path.includes('.') || shape.kind !== 'union') return []
    const values = shape.parts.map((part) => (part.kind === 'literal' ? part.value : undefined))
    return values.every((value): value is string => typeof value === 'string')
      ? [{ path, from, values }]
      : []
  })
}

/** The operations that draw an element only while a value of the data is `value`. */
export function chooseElement(
  screen: Screen,
  id: string,
  path: string,
  value: string,
  registry: ProjectRegistry,
): Built {
  const seat = ownSeat(screen, id)
  if (typeof seat === 'string') return refused('id', seat)
  const decider = deciders(screen, id, registry).find((each) => each.path === path)
  if (decider === undefined) return refused('path', `\`${path}\` cannot decide what is drawn`)
  if (!decider.values.includes(value)) return refused('value', `\`${path}\` is never \`${value}\``)
  const form = { $when: path, cases: { [value]: seat.node } }
  return { ok: true, ops: [swapIn(screen, seat.holder, seat.slot, seat.node, form)] }
}

/** The operations that move a chosen element to another value, which draws nothing yet. */
export function changeCase(screen: Screen, id: string, value: string): Built {
  const around = formAround(screen.root, id)
  if (around?.kind !== 'choose') return refused('id', 'the element is not chosen by a value')
  const { form, holder, slot } = around
  if (value === around.value) return { ok: true, ops: [] }
  if (Object.hasOwn(form.cases, value))
    return refused('value', `\`${value}\` draws something already`)
  const cases = Object.fromEntries(
    Object.entries(form.cases).map(([key, branch]) => [key === around.value ? value : key, branch]),
  )
  return { ok: true, ops: [swapIn(screen, holder, slot, form, { ...form, cases })] }
}

/**
 * The operations that draw a copy of a chosen element for another value, with ids of its own, for
 * a designer to change into what that value shows, and the copy's id.
 */
export function addCase(
  screen: Screen,
  id: string,
  value: string,
  make: (kind: IdKind) => string = newId,
): { ok: true; ops: Operation[]; id: string } | { ok: false; faults: OperationFault[] } {
  const around = formAround(screen.root, id)
  if (around?.kind !== 'choose') return refused('id', 'the element is not chosen by a value')
  const { form, holder, slot } = around
  if (Object.hasOwn(form.cases, value))
    return refused('value', `\`${value}\` draws something already`)
  const place = placeOf(screen.root, id)
  const copy = freshIds(place?.node as TreeNode, make).value
  const cases = { ...form.cases, [value]: copy as ScreenValue }
  return {
    ok: true,
    ops: [swapIn(screen, holder, slot, form, { ...form, cases })],
    id: copy.id as string,
  }
}

/** The elements beside a chosen one, in the list its choice is in, which another value can take. */
export function besideChoice(screen: Screen, id: string): TreeNode[] {
  const around = formAround(screen.root, id)
  if (around?.kind !== 'choose') return []
  const list =
    around.slot === undefined ? around.holder.children : around.holder.props?.[around.slot]
  if (!Array.isArray(list)) return []
  const at = (list as unknown[]).indexOf(around.form)
  return at === -1 ? [] : [list[at + 1], list[at - 1]].filter((item) => isNode(item))
}

/**
 * The operation that draws an element beside a chosen one for another value, in place of drawing
 * it always. It keeps its id, so its arrows and comments stay with it.
 */
export function addCaseFrom(screen: Screen, id: string, value: string, other: string): Built {
  const around = formAround(screen.root, id)
  if (around?.kind !== 'choose') return refused('id', 'the element is not chosen by a value')
  const { form, holder, slot } = around
  if (Object.hasOwn(form.cases, value)) {
    return refused('value', `\`${value}\` draws something already`)
  }
  const node = besideChoice(screen, id).find((each) => each.id === other)
  if (node === undefined) return refused('other', 'the element is not beside the chosen one')
  const list = (slot === undefined ? holder.children : holder.props?.[slot]) as ScreenValue[]
  const next = list
    .filter((item) => (item as unknown) !== node)
    .map((item) =>
      (item as unknown) === form
        ? ({ ...form, cases: { ...form.cases, [value]: node } } as unknown as ScreenValue)
        : item,
    )
  return {
    ok: true,
    ops: [
      slot === undefined
        ? { type: 'element.setChildren', screen: screen.id, id: holder.id, children: next }
        : { type: 'element.setProp', screen: screen.id, id: holder.id, name: slot, value: next },
    ],
  }
}

/** The operations that draw a chosen element always, and take out what the other values drew. */
export function stopChoosing(project: Project, screen: Screen, id: string): Built {
  const around = formAround(screen.root, id)
  if (around?.kind !== 'choose') return refused('id', 'the element is not chosen by a value')
  const { form, holder, slot } = around
  const kept = form.cases[around.value]
  const stays = new Set(idsIn(kept))
  const gone = new Set(idsIn(form.cases).filter((each) => !stays.has(each)))
  return {
    ok: true,
    ops: [...arrowsOf(project, screen, gone), swapIn(screen, holder, slot, form, kept)],
  }
}
