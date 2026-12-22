import { readDataType, type DataShape, type SpecDataType } from '@polymorph/spec/validate'

import { newId } from './ids'
import type { Json, Project, ProjectRegistry, ScreenElement, ScreenValue } from './model'
import { newElement, seedFor, type OpContext, type Operation, type OperationFault } from './ops'

/**
 * A new element that starts with sample data, for a member whose required props a design cannot
 * write as a literal: a list of options, rows or items, or a handler.
 *
 * `newElement` refuses such a member. This path makes it lawful the way a designer's screen holds
 * data: each required list becomes an input of the screen, bound to the prop and filled in every
 * state with a small sample typed by the prop's type; a required object becomes a structured
 * object in the prop; and each required handler becomes an action of the screen, an input whose
 * type is a function, bound to the prop. A list whose items hold a handler (a menu's entries)
 * cannot be data, since a state holds no function, so it is written in the prop with each
 * item's handler bound to one action.
 *
 * A screen with no states gains one, "Default", to hold the data. A member's type parameter
 * (DataTable's `Row`) stands for one small row type, so the rows, the columns and the handlers
 * that read a row agree. The named types the inputs' types use are imported from the vocabulary
 * (`types`), as the emitted file needs them.
 */

/** The module a screen imports the vocabulary's named types from. */
export const TYPES_MODULE = '@polymorph/react-ui'

/** The row a member's type parameter stands for, as its type is written. */
export const SAMPLE_ROW_TYPE = '{ id: string; name: string; status: string }'

/** The rows of that type a sample holds. */
const SAMPLE_ROWS: readonly Json[] = [
  { id: 'first', name: 'First', status: 'Open' },
  { id: 'second', name: 'Second', status: 'Waiting' },
  { id: 'third', name: 'Third', status: 'Done' },
]

/** Names a type uses that are the language's or the page's, never a member's type parameter. */
export const GLOBAL_TYPES = new Set([
  'Array',
  'Blob',
  'Date',
  'Element',
  'Event',
  'File',
  'FileList',
  'FocusEvent',
  'HTMLElement',
  'JSX',
  'KeyboardEvent',
  'Map',
  'MouseEvent',
  'Partial',
  'PointerEvent',
  'Promise',
  'React',
  'ReactElement',
  'ReactNode',
  'ReactPortal',
  'Readonly',
  'ReadonlyArray',
  'ReadonlyMap',
  'ReadonlySet',
  'Record',
  'Required',
  'Set',
])

/**
 * Props a member's type requires in its default form that the registry reads as optional, because
 * its props are a union of forms: CursorPagination's replace form requires `onPrevious`, and only
 * its append form leaves it out (`design/components/cursor-pagination.md`).
 */
const UNION_REQUIRED: Readonly<Record<string, readonly string[]>> = {
  CursorPagination: ['onPrevious'],
}

/**
 * The samples of members whose data props must agree with each other: a chart's rows hold the
 * keys its axes and series name, and a table's rows the keys its columns name. Each is plain
 * JSON, by prop.
 */
const AGREEING: Readonly<Record<string, Readonly<Record<string, Json>>>> = {
  DataTable: {
    columns: [
      { key: 'name', header: 'Name' },
      { key: 'status', header: 'Status' },
    ],
    data: SAMPLE_ROWS as Json,
    emptyState: { title: 'Nothing here yet' },
  },
  BarChart: monthly(),
  LineChart: monthly(),
  AreaChart: monthly(),
  ScatterChart: {
    x: { key: 'minutes', label: 'Handle time' },
    series: [{ key: 'score', label: 'Satisfaction' }],
    data: [
      { minutes: 4, score: 82 },
      { minutes: 7, score: 74 },
      { minutes: 11, score: 63 },
      { minutes: 15, score: 58 },
    ],
  },
  Heatmap: {
    x: { key: 'hour' },
    y: { key: 'day' },
    value: { key: 'count' },
    data: ['Mon', 'Tue', 'Wed'].flatMap((day, row) =>
      ['9:00', '12:00', '15:00'].map((hour, column) => ({
        day,
        hour,
        count: (row + 2) * (column + 1),
      })),
    ),
  },
  RadarChart: {
    axes: [
      { key: 'speed', label: 'Speed' },
      { key: 'quality', label: 'Quality' },
      { key: 'care', label: 'Care' },
    ],
    series: [{ key: 'team', label: 'Team' }],
    data: [{ team: 4 }, { team: 3 }, { team: 5 }],
  },
}

function monthly(): Record<string, Json> {
  return {
    x: { key: 'month' },
    series: [
      { key: 'visits', label: 'Visits' },
      { key: 'signups', label: 'Sign-ups' },
    ],
    data: [
      { month: 'Jan', visits: 120, signups: 30 },
      { month: 'Feb', visits: 150, signups: 42 },
      { month: 'Mar', visits: 135, signups: 38 },
      { month: 'Apr', visits: 180, signups: 51 },
    ],
  }
}

/* -------------------------------------------------------------------------- */
/* Samples by type                                                            */
/* -------------------------------------------------------------------------- */

const WORDS = ['First', 'Second', 'Third', 'Fourth', 'Fifth']

/** What a sample is for: the field it fills and its place in a list. */
export interface SampleHint {
  /** The field or prop the value fills, which chooses its words. */
  name?: string
  /** Its place in a list, from 0, so the items of a list differ. */
  index?: number
  /** How many lists deep the value is, so a list in a list holds fewer items. */
  depth?: number
}

/** A line of text for a field, by its name. */
function textFor(name: string, index: number): string {
  const word = WORDS[index % WORDS.length] as string
  if (/^(id|key|value|fieldId)$/i.test(name) || /Id$/.test(name)) return word.toLowerCase()
  if (/href|url/i.test(name)) return `#${word.toLowerCase()}`
  if (/description|body|detail|content|text|message|summary/i.test(name)) {
    return 'A short description.'
  }
  if (/time/i.test(name)) return `${9 + index}:00`
  if (/price|amount/i.test(name)) return `$${(index + 1) * 12}`
  if (/emoji/i.test(name)) return ['👍', '🎉', '👀', '🚀', '❤️'][index % 5] as string
  if (/date/i.test(name)) return `2026-01-${String(10 + index).padStart(2, '0')}`
  return word
}

/** A number for a field, by its name. */
function numberFor(name: string, index: number): number {
  if (/count|total|amount|value|score/i.test(name)) return [12, 18, 9, 15, 6][index % 5] as number
  return index + 1
}

/**
 * A small sample of a shape, with words chosen by the field it fills, or `undefined` where the
 * shape holds something no JSON can (a function, or a type the reader cannot read) in a place
 * that may not be left out. A list's item that cannot be sampled leaves the list empty. Only
 * required fields are filled, so the sample is the least the type asks for.
 */
export function sampleData(shape: DataShape, hint: SampleHint = {}): Json | undefined {
  const name = hint.name ?? ''
  const index = hint.index ?? 0
  const depth = hint.depth ?? 0
  switch (shape.kind) {
    case 'string':
      return textFor(name, index)
    case 'number':
      return numberFor(name, index)
    case 'boolean':
      return false
    case 'null':
      return null
    case 'literal':
      return shape.value
    case 'node':
      return textFor(name === '' ? 'content' : name, index)
    case 'function':
    case 'unknown':
      return undefined
    case 'list': {
      const count = depth === 0 ? 3 : depth === 1 ? 2 : 0
      const items: Json[] = []
      for (let at = 0; at < count; at += 1) {
        const item = sampleData(shape.item, { name: singular(name), index: at, depth: depth + 1 })
        if (item === undefined) return []
        items.push(item)
      }
      return items
    }
    case 'object': {
      const out: Record<string, Json> = {}
      for (const field of shape.fields) {
        if (field.optional) continue
        const value = sampleData(field.shape, { name: field.name, index, depth })
        if (value === undefined) return undefined
        out[field.name] = value
      }
      return out
    }
    case 'union': {
      // Literals take turns down a list; otherwise the first part that can be sampled, a value
      // before `null`.
      const literals = shape.parts.filter((part) => part.kind === 'literal')
      if (literals.length === shape.parts.length) {
        return sampleData(literals[index % literals.length] as DataShape, hint)
      }
      for (const part of shape.parts) {
        if (part.kind === 'null') continue
        const value = sampleData(part, hint)
        if (value !== undefined) return value
      }
      return shape.parts.some((part) => part.kind === 'null') ? null : undefined
    }
  }
}

/** A list's name as its item's: `options` → `option`, `entries` → `entry`. */
export function singular(name: string): string {
  if (/ies$/.test(name)) return `${name.slice(0, -3)}y`
  // `statuses` and `boxes` lose two letters; `cases` and `houses` lose one.
  if (/(ss|x|ch|sh|(?<![aeo])us)es$/.test(name)) return name.slice(0, -2)
  return name.replace(/s$/, '')
}

/**
 * A sample for a prop whose type the reader cannot read whole, such as `unknown` or a union with
 * `object` (AutoHeight's `when`): the first plain value its printed type names, else a small
 * object. `undefined` for a type that names a function.
 */
function openSample(type: string): Json | undefined {
  if (type.includes('=>')) return undefined
  if (/\bstring\b/.test(type)) return 'First'
  if (/\bnumber\b/.test(type)) return 1
  if (/\bboolean\b/.test(type)) return false
  return { name: 'First', count: 12 }
}

/** Whether a shape holds a function a value must have, at any depth: such data cannot be JSON. */
function needsHandler(shape: DataShape, depth = 0): boolean {
  if (depth > 6) return false
  switch (shape.kind) {
    case 'function':
      return true
    case 'list':
      return needsHandler(shape.item, depth + 1)
    case 'object':
      return shape.fields.some((field) => !field.optional && needsHandler(field.shape, depth + 1))
    case 'union':
      // A union is written as its first part, which is the one a list of such items most often
      // holds (a menu's item before its separator), so a part that needs a handler decides.
      return shape.parts.some((part) => needsHandler(part, depth + 1))
    default:
      return false
  }
}

/* -------------------------------------------------------------------------- */
/* Writing a sample into a screen                                             */
/* -------------------------------------------------------------------------- */

/** A JSON value as a screen writes it in a prop: each object as a structured object. */
export function asWritten(value: Json): ScreenValue {
  if (Array.isArray(value)) return value.map(asWritten) as ScreenValue
  if (typeof value === 'object' && value !== null) {
    return {
      $object: Object.fromEntries(
        Object.entries(value).map(([key, field]) => [key, asWritten(field)]),
      ),
    } as ScreenValue
  }
  return value
}

/**
 * A sample written in a prop, for a shape that holds handlers: each required function field is
 * bound to `action`, and the union part with the fewest such fields is chosen (a menu's item, not
 * its submenu).
 */
function writtenWithActions(
  shape: DataShape,
  action: () => string,
  hint: SampleHint,
): ScreenValue | undefined {
  switch (shape.kind) {
    case 'function':
      return { $: action() } as ScreenValue
    case 'list': {
      const items: ScreenValue[] = []
      for (let at = 0; at < 3; at += 1) {
        const item = writtenWithActions(shape.item, action, { ...hint, index: at, depth: 1 })
        if (item === undefined) return []
        items.push(item)
      }
      return items as ScreenValue
    }
    case 'object': {
      const fields: Record<string, ScreenValue> = {}
      for (const field of shape.fields) {
        if (field.optional) continue
        const value = needsHandler(field.shape)
          ? writtenWithActions(field.shape, action, { ...hint, name: field.name })
          : (() => {
              const data = sampleData(field.shape, { ...hint, name: field.name })
              return data === undefined ? undefined : asWritten(data)
            })()
        if (value === undefined) return undefined
        fields[field.name] = value
      }
      return { $object: fields } as ScreenValue
    }
    case 'union': {
      for (const part of shape.parts) {
        if (part.kind !== 'object') continue
        const value = writtenWithActions(part, action, hint)
        if (value !== undefined) return value
      }
      return undefined
    }
    default: {
      const data = sampleData(shape, hint)
      return data === undefined ? undefined : asWritten(data)
    }
  }
}

/** A name in lower camel case, from a member's name: `DataTable` → `dataTable`. */
const camel = (member: string): string => {
  const joined = member.replace(/\./g, '')
  return joined.charAt(0).toLowerCase() + joined.slice(1)
}

const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1)

/** The first of `name`, `name2`, `name3`… that is not taken, which it then takes. */
export function freeName(name: string, taken: Set<string>): string {
  let free = name
  for (let count = 2; taken.has(free); count += 1) free = `${name}${count}`
  taken.add(free)
  return free
}

/** A printed type without a trailing `| undefined`. */
export const defined = (type: string): string =>
  type
    .replace(/\s*\|\s*undefined\s*$/, '')
    .replace(/^undefined\s*\|\s*/, '')
    .trim()

/** The capitalised names a printed type uses. */
export const namesIn = (type: string): string[] => [
  ...new Set(
    [...type.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '').matchAll(/\b[A-Z][A-Za-z0-9_]*\b/g)].map(
      (match) => match[0],
    ),
  ),
]

/**
 * The type parameters a member's props use: each name handed to a generic data type that no data
 * type and no global has, such as `Row` in DataTable's `DataTableColumn<Row>[]`.
 */
export function typeParams(
  props: readonly { readonly type: string }[],
  dataTypes: readonly SpecDataType[],
): Set<string> {
  const known = new Set(dataTypes.map((type) => type.name))
  const generic = new Set(
    dataTypes.filter((type) => (type.params ?? []).length > 0).map((type) => type.name),
  )
  return new Set(
    props.flatMap((prop) =>
      [...prop.type.matchAll(/\b([A-Z]\w*)<\s*([A-Z]\w*)\s*>/g)]
        .filter(([, outer, inner]) => generic.has(outer as string) && !known.has(inner as string))
        .map(([, , inner]) => inner as string)
        .filter((name) => !GLOBAL_TYPES.has(name)),
    ),
  )
}

/** A new element and what it needs beside it. */
export type DataElementResult =
  | {
      ok: true
      element: ScreenElement
      /**
       * What to apply before the element is inserted, in one group with the insert: the screen's
       * inputs and types, and the states' data. Empty when the member needs no data.
       */
      ops: Operation[]
      /** The inputs the element binds, which `ops` adds: data first, then actions. */
      inputs: string[]
    }
  | { ok: false; faults: OperationFault[] }

/**
 * A new element of `member` for the screen `screen`, starting with sample data where it needs
 * data or a handler. A member `newElement` can make is made as it makes it, with no operations.
 */
export function newElementWithData(
  project: Project,
  screen: string,
  member: string,
  registry: ProjectRegistry,
  ctx: Pick<OpContext, 'newId'> = {},
): DataElementResult {
  const plain = newElement(member, registry, ctx)
  if (plain.ok) return { ok: true, element: plain.element, ops: [], inputs: [] }
  const held = project.screens[screen]
  if (held === undefined) {
    return { ok: false, faults: [{ path: 'screen', message: 'the project has no such screen' }] }
  }
  const make = ctx.newId ?? newId
  const [owner, part] = member.split('.') as [string, string | undefined]
  const component = registry.components.find((candidate) => candidate.name === owner)
  const props =
    part === undefined
      ? (component?.props ??
        registry.exceptions.primitives.find((each) => each.name === owner)?.props)
      : component?.parts.find((candidate) => candidate.name === part)?.props
  if (props === undefined) return plain
  const dataTypes = registry.dataTypes ?? []
  const params = typeParams(props, dataTypes)
  const concrete = (type: string): string =>
    params.size === 0
      ? defined(type)
      : defined(type).replace(new RegExp(`\\b(${[...params].join('|')})\\b`, 'g'), SAMPLE_ROW_TYPE)

  const taken = new Set(held.inputs.map((input) => input.name))
  const values: Record<string, ScreenValue> = {}
  const dataInputs: { name: string; type: string; sample: Json }[] = []
  const actionInputs: { name: string; type: string }[] = []
  const faults: OperationFault[] = []
  const agreeing = AGREEING[member] ?? {}
  for (const prop of props) {
    const required = !prop.optional || (UNION_REQUIRED[member] ?? []).includes(prop.name)
    if (!required || prop.name === 'children' || prop.name.includes('.')) continue
    const seed = seedFor(prop, member, registry, make)
    if ('value' in seed) {
      values[prop.name] = seed.value
      continue
    }
    const type = concrete(prop.type)
    if (type.includes('=>') && readDataType(type, dataTypes).kind === 'function') {
      const name = freeName(prop.name, taken)
      actionInputs.push({ name, type })
      values[prop.name] = { $: name } as ScreenValue
      continue
    }
    const shape = readDataType(type, dataTypes)
    if (needsHandler(shape)) {
      // Data that holds a handler is written in the prop, each handler bound to one action.
      let action: string | null = null
      const written = writtenWithActions(
        shape,
        () => {
          if (action === null) {
            action = freeName(`on${capital(camel(member))}Select`, taken)
            actionInputs.push({ name: action, type: '() => void' })
          }
          return action
        },
        { name: prop.name },
      )
      if (written === undefined) {
        faults.push({
          path: `props.${prop.name}`,
          message: `no sample can be written for \`${prop.name}\``,
        })
      } else values[prop.name] = written
      continue
    }
    const sample = Object.hasOwn(agreeing, prop.name)
      ? (agreeing[prop.name] as Json)
      : (sampleData(shape, { name: prop.name }) ?? openSample(type))
    if (sample === undefined) {
      faults.push({
        path: `props.${prop.name}`,
        message: `no sample can be written for \`${prop.name}\``,
      })
      continue
    }
    if (shape.kind === 'list') {
      // A list is the screen's data: an input, filled in every state.
      const base =
        prop.name === 'data' ? `${camel(member)}Rows` : `${camel(member)}${capital(prop.name)}`
      const name = freeName(base, taken)
      dataInputs.push({ name, type, sample })
      values[prop.name] = { $: name } as ScreenValue
    } else {
      // An object or a value is the element's own, written in the prop.
      values[prop.name] = asWritten(sample)
    }
  }
  if (faults.length > 0) return { ok: false, faults }

  const children = props.find((prop) => prop.name === 'children')
  const element: ScreenElement = {
    id: make('element'),
    component: member,
    props: values,
    ...(children !== undefined && !children.optional ? { children: [member] } : {}),
  }

  const ops: Operation[] = []
  const added = [...dataInputs, ...actionInputs].map(({ name, type }) => ({ name, type }))
  if (added.length > 0) {
    ops.push({ type: 'screen.set', id: screen, field: 'inputs', value: [...held.inputs, ...added] })
  }
  const imported = new Set(held.types?.[TYPES_MODULE] ?? [])
  // The vocabulary's named types, and any other name the member's own types use, such as
  // FileUpload's `FileRejection`, come from the vocabulary; the page's own (`File`) need none.
  const wanted = added
    .flatMap((input) => namesIn(input.type))
    .filter((name) => !GLOBAL_TYPES.has(name) && !params.has(name) && !imported.has(name))
  if (wanted.length > 0) {
    ops.push({
      type: 'screen.set',
      id: screen,
      field: 'types',
      value: { ...held.types, [TYPES_MODULE]: [...imported, ...new Set(wanted)] },
    })
  }
  if (dataInputs.length > 0) {
    const data = Object.fromEntries(dataInputs.map((input) => [input.name, input.sample]))
    const states = held.states ?? []
    if (states.length === 0) {
      ops.push({ type: 'state.add', screen, state: { id: make('state'), name: 'Default', data } })
    } else {
      for (const state of states) {
        ops.push({ type: 'state.set', screen, id: state.id, data: { ...state.data, ...data } })
      }
    }
  }
  return { ok: true, element, ops, inputs: added.map((input) => input.name) }
}
