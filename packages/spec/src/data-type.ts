/**
 * A printed TypeScript type read as the JSON values it takes.
 *
 * A screen's state holds data for its inputs, and an input is bound to a prop. Both are typed by
 * printed TypeScript: an input by its author (`{ id: string; subject: string }[]`), a prop by the
 * registry (`StatTrend | undefined`). The emitted states constant is checked by the compiler, and
 * a picture of the screen is drawn from the data with no compiler at all. This module reads a
 * printed type with no compiler, so a page can check a state's data, sample a value and offer an
 * editor for it by its type.
 *
 * It reads what JSON can hold: text, numbers, booleans, `null`, their literals, lists, object
 * types written out, `Record`, `Readonly`, `Partial`, and the named data types the vocabulary
 * describes (`SelectOption`, `DataTableColumn<Row>`), with their type arguments. Anything else is
 * `unknown`: a type parameter, a name the vocabulary does not describe, a template literal. A value
 * of an `unknown` type is never a fault, so the reader is never stricter than the compiler.
 *
 * It reads a type with no compiler, so it is a small parser of its own. It never throws: text it
 * cannot read is `unknown`, and a type deeper than `MAX_TYPE_DEPTH` is `unknown` below that depth.
 */

/** A named data type as the vocabulary describes it (`RegistryDataType`, `TableDataType`). */
export interface SpecDataType {
  readonly name: string
  /** Its type parameters: `Row` for `DataTableColumn<Row>`. */
  readonly params?: readonly string[]
  /** For a union of named data types (`MenuEntry`): their names; `fields` is empty then. */
  readonly union?: readonly string[]
  readonly fields: readonly {
    readonly name: string
    readonly type: string
    readonly optional: boolean
  }[]
}

/** A field of an object type. */
export interface DataField {
  readonly name: string
  /** Whether the field may be left out. */
  readonly optional: boolean
  readonly shape: DataShape
}

/** What a JSON value of a type can be. */
export type DataShape =
  | { readonly kind: 'string' }
  | { readonly kind: 'number' }
  | { readonly kind: 'boolean' }
  | { readonly kind: 'null' }
  | { readonly kind: 'literal'; readonly value: string | number | boolean }
  | { readonly kind: 'list'; readonly item: DataShape }
  | {
      readonly kind: 'object'
      /** The data type's name, for one the vocabulary describes. */
      readonly name?: string
      readonly fields: readonly DataField[]
      /** The type of every other key, for a `Record` or an index signature. */
      readonly rest?: DataShape
    }
  /** Two or more shapes, none of them a union. `undefined` is never a part. */
  | { readonly kind: 'union'; readonly parts: readonly DataShape[] }
  /** Something drawn: `ReactNode`, `ReactElement`, `JSX.Element`. */
  | { readonly kind: 'node' }
  | { readonly kind: 'function' }
  /** A type the reader cannot read. Any value passes it. */
  | { readonly kind: 'unknown'; readonly text: string }

/** How deep a type is read: named types that hold themselves (`TreeItem`) stop here. */
export const MAX_TYPE_DEPTH = 8

/** The longest printed type read. A longer one is `unknown`. */
const MAX_TYPE_LENGTH = 20_000

const UNKNOWN = (text: string): DataShape => ({ kind: 'unknown', text })
const STRING: DataShape = { kind: 'string' }
const NUMBER: DataShape = { kind: 'number' }
const BOOLEAN: DataShape = { kind: 'boolean' }
const NULL: DataShape = { kind: 'null' }
const NODE: DataShape = { kind: 'node' }
const FUNCTION: DataShape = { kind: 'function' }

/** Names that are drawn. */
const NODE_NAMES = new Set([
  'ReactNode',
  'ReactElement',
  'ReactPortal',
  'React.ReactNode',
  'React.ReactElement',
  'React.ReactPortal',
  'JSX.Element',
])

/* -------------------------------------------------------------------------- */
/* Tokens                                                                     */
/* -------------------------------------------------------------------------- */

type Token =
  | { kind: 'name'; text: string }
  | { kind: 'string'; text: string }
  | { kind: 'number'; text: string }
  | { kind: 'template' }
  | { kind: 'punct'; text: string }

const PUNCTUATION = [
  '=>',
  '...',
  '|',
  '&',
  '[',
  ']',
  '(',
  ')',
  '{',
  '}',
  '<',
  '>',
  ',',
  ';',
  ':',
  '?',
  '.',
  '=',
  '-',
]

function tokens(text: string): Token[] | null {
  const out: Token[] = []
  let at = 0
  while (at < text.length) {
    const char = text[at] as string
    if (char.trim() === '') {
      at += 1
      continue
    }
    if (char === '"' || char === "'") {
      let end = at + 1
      let value = ''
      while (end < text.length && text[end] !== char) {
        if (text[end] === '\\') {
          value += text[end + 1] ?? ''
          end += 2
          continue
        }
        value += text[end]
        end += 1
      }
      if (end >= text.length) return null
      out.push({ kind: 'string', text: value })
      at = end + 1
      continue
    }
    if (char === '`') {
      const end = text.indexOf('`', at + 1)
      if (end === -1) return null
      out.push({ kind: 'template' })
      at = end + 1
      continue
    }
    const number = /^\d+(?:\.\d+)?/.exec(text.slice(at, at + 40))
    if (number !== null) {
      out.push({ kind: 'number', text: number[0] })
      at += number[0].length
      continue
    }
    const name = /^[A-Za-z_$][\w$]*/.exec(text.slice(at, at + 200))
    if (name !== null) {
      out.push({ kind: 'name', text: name[0] })
      at += name[0].length
      continue
    }
    const punct = PUNCTUATION.find((mark) => text.startsWith(mark, at))
    if (punct === undefined) return null
    out.push({ kind: 'punct', text: punct })
    at += punct.length
  }
  return out
}

/* -------------------------------------------------------------------------- */
/* The parse                                                                  */
/* -------------------------------------------------------------------------- */

/** A type as written, before names are looked up. */
type Written =
  | { kind: 'union'; parts: Written[] }
  | { kind: 'intersection'; parts: Written[] }
  | { kind: 'list'; item: Written }
  | { kind: 'name'; name: string; args: Written[] }
  | { kind: 'literal'; value: string | number | boolean }
  | { kind: 'object'; fields: { name: string; optional: boolean; type: Written }[]; rest?: Written }
  | { kind: 'function' }
  | { kind: 'keyof' }
  | { kind: 'template' }

class Unreadable extends Error {}

function parse(list: Token[]): Written {
  let at = 0
  const peek = (offset = 0): Token | undefined => list[at + offset]
  const isPunct = (text: string, offset = 0): boolean => {
    const token = peek(offset)
    return token?.kind === 'punct' && token.text === text
  }
  const expect = (text: string): void => {
    if (!isPunct(text)) throw new Unreadable(text)
    at += 1
  }

  /** Skips a bracketed run from an opening mark to its match, returning past it. */
  const skipBalanced = (open: string, close: string): void => {
    let depth = 0
    while (at < list.length) {
      if (isPunct(open)) depth += 1
      else if (isPunct(close)) {
        depth -= 1
        if (depth === 0) {
          at += 1
          return
        }
      }
      at += 1
    }
    throw new Unreadable(close)
  }

  /** Whether a `(` here opens a function's parameters: `() =>`, `(a: T) =>`, `(...a) =>`. */
  const opensFunction = (): boolean => {
    let depth = 0
    for (let ahead = at; ahead < list.length; ahead += 1) {
      const token = list[ahead] as Token
      if (token.kind !== 'punct') continue
      if (token.text === '(') depth += 1
      else if (token.text === ')') {
        depth -= 1
        if (depth === 0) {
          const next = list[ahead + 1]
          return next?.kind === 'punct' && next.text === '=>'
        }
      }
    }
    return false
  }

  const union = (): Written => {
    if (isPunct('|')) at += 1
    const parts = [intersection()]
    while (isPunct('|')) {
      at += 1
      parts.push(intersection())
    }
    return parts.length === 1 ? (parts[0] as Written) : { kind: 'union', parts }
  }

  const intersection = (): Written => {
    if (isPunct('&')) at += 1
    const parts = [postfix()]
    while (isPunct('&')) {
      at += 1
      parts.push(postfix())
    }
    return parts.length === 1 ? (parts[0] as Written) : { kind: 'intersection', parts }
  }

  const postfix = (): Written => {
    let type = prefix()
    while (isPunct('[') && isPunct(']', 1)) {
      at += 2
      type = { kind: 'list', item: type }
    }
    // An indexed access (`Row['id']`) is read as nothing the reader knows.
    if (isPunct('[')) {
      skipBalanced('[', ']')
      return { kind: 'template' }
    }
    return type
  }

  const prefix = (): Written => {
    const token = peek()
    if (token?.kind === 'name' && token.text === 'readonly') {
      at += 1
      return postfix()
    }
    if (token?.kind === 'name' && (token.text === 'keyof' || token.text === 'typeof')) {
      at += 1
      postfix()
      return token.text === 'keyof' ? { kind: 'keyof' } : { kind: 'template' }
    }
    return primary()
  }

  const primary = (): Written => {
    const token = peek()
    if (token === undefined) throw new Unreadable('end')
    if (token.kind === 'string') {
      at += 1
      return { kind: 'literal', value: token.text }
    }
    if (token.kind === 'number') {
      at += 1
      return { kind: 'literal', value: Number(token.text) }
    }
    if (token.kind === 'template') {
      at += 1
      return { kind: 'template' }
    }
    if (token.kind === 'punct') {
      if (token.text === '-' && peek(1)?.kind === 'number') {
        at += 2
        return { kind: 'literal', value: -Number((list[at - 1] as { text: string }).text) }
      }
      if (token.text === '(') {
        if (opensFunction()) {
          skipBalanced('(', ')')
          expect('=>')
          union()
          return { kind: 'function' }
        }
        at += 1
        const inner = union()
        expect(')')
        return inner
      }
      if (token.text === '<') {
        // A generic function: `<T>(value: T) => void`.
        skipBalanced('<', '>')
        skipBalanced('(', ')')
        expect('=>')
        union()
        return { kind: 'function' }
      }
      if (token.text === '{') return objectType()
      if (token.text === '[') {
        // A tuple is read as a list of its parts.
        at += 1
        const parts: Written[] = []
        while (!isPunct(']')) {
          if (isPunct('...')) at += 1
          parts.push(union())
          if (isPunct('?')) at += 1
          if (isPunct(',')) at += 1
          else break
        }
        expect(']')
        return {
          kind: 'list',
          item: parts.length === 1 ? (parts[0] as Written) : { kind: 'union', parts },
        }
      }
      throw new Unreadable(token.text)
    }
    // A name, a qualified name, or `new (…) => T`.
    if (token.text === 'new' && isPunct('(', 1)) {
      at += 1
      skipBalanced('(', ')')
      expect('=>')
      union()
      return { kind: 'function' }
    }
    at += 1
    let name = token.text
    while (isPunct('.') && peek(1)?.kind === 'name') {
      name += `.${(list[at + 1] as { text: string }).text}`
      at += 2
    }
    if (name === 'true' || name === 'false') return { kind: 'literal', value: name === 'true' }
    const args: Written[] = []
    if (isPunct('<')) {
      at += 1
      args.push(union())
      while (isPunct(',')) {
        at += 1
        args.push(union())
      }
      expect('>')
    }
    return { kind: 'name', name, args }
  }

  const objectType = (): Written => {
    expect('{')
    const fields: { name: string; optional: boolean; type: Written }[] = []
    let rest: Written | undefined
    while (!isPunct('}')) {
      if (peek()?.kind === 'name' && (peek() as { text: string }).text === 'readonly') {
        const next = peek(1)
        if (next !== undefined && !(next.kind === 'punct' && ['?', ':', '('].includes(next.text))) {
          at += 1
        }
      }
      if (isPunct('[')) {
        // An index signature: `[key: string]: V`.
        at += 1
        union()
        expect(':')
        union()
        expect(']')
        if (isPunct('?')) at += 1
        expect(':')
        rest = union()
      } else {
        const key = peek()
        if (key === undefined) throw new Unreadable('field')
        if (key.kind !== 'name' && key.kind !== 'string' && key.kind !== 'number') {
          throw new Unreadable('field')
        }
        at += 1
        const optional = isPunct('?')
        if (optional) at += 1
        if (isPunct('(') || isPunct('<')) {
          // A method: `label(value: string): string`.
          if (isPunct('<')) skipBalanced('<', '>')
          skipBalanced('(', ')')
          expect(':')
          union()
          fields.push({ name: key.text, optional, type: { kind: 'function' } })
        } else {
          expect(':')
          fields.push({ name: key.text, optional, type: union() })
        }
      }
      if (isPunct(';') || isPunct(',')) at += 1
      else if (!isPunct('}')) throw new Unreadable('separator')
    }
    expect('}')
    return rest === undefined ? { kind: 'object', fields } : { kind: 'object', fields, rest }
  }

  const type = union()
  if (at !== list.length) throw new Unreadable('trailing')
  return type
}

/* -------------------------------------------------------------------------- */
/* Names                                                                      */
/* -------------------------------------------------------------------------- */

/** Each vocabulary's data types by name, and what each printed type has been read as. */
const TABLES = /* @__PURE__ */ new WeakMap<
  readonly SpecDataType[],
  { byName: Map<string, SpecDataType>; read: Map<string, DataShape> }
>()
const NO_TYPES: readonly SpecDataType[] = []

function tableOf(dataTypes: readonly SpecDataType[]) {
  let table = TABLES.get(dataTypes)
  if (table === undefined) {
    table = { byName: new Map(dataTypes.map((type) => [type.name, type])), read: new Map() }
    TABLES.set(dataTypes, table)
  }
  return table
}

/** The shapes of a union, flattened, with no `undefined` part and each shape once. */
function unionOf(parts: readonly DataShape[]): DataShape {
  const flat: DataShape[] = []
  for (const part of parts) {
    for (const each of part.kind === 'union' ? part.parts : [part]) {
      if (each.kind === 'unknown') return each
      if (!flat.some((held) => sameShape(held, each))) flat.push(each)
    }
  }
  if (flat.length === 0) return UNKNOWN('never')
  return flat.length === 1 ? (flat[0] as DataShape) : { kind: 'union', parts: flat }
}

/** Whether two shapes are the same scalar or literal. Lists and objects are never merged. */
function sameShape(a: DataShape, b: DataShape): boolean {
  if (a.kind !== b.kind) return false
  if (a.kind === 'literal' && b.kind === 'literal') return a.value === b.value
  return ['string', 'number', 'boolean', 'null', 'node', 'function'].includes(a.kind)
}

interface Reading {
  table: { byName: Map<string, SpecDataType> }
  /** Type parameters in scope and what each stands for. */
  args: ReadonlyMap<string, DataShape>
  depth: number
  text: string
}

/** Whether a written part is `undefined` or `void`, which a union leaves out. */
const isUndefined = (written: Written): boolean =>
  written.kind === 'name' && (written.name === 'undefined' || written.name === 'void')

function shapeOf(written: Written, reading: Reading): DataShape {
  if (reading.depth > MAX_TYPE_DEPTH) return UNKNOWN(reading.text)
  const inner: Reading = { ...reading, depth: reading.depth + 1 }
  switch (written.kind) {
    case 'union': {
      const parts = written.parts.filter((part) => !isUndefined(part))
      if (parts.length === 0) return UNKNOWN('undefined')
      return unionOf(parts.map((part) => shapeOf(part, inner)))
    }
    case 'intersection': {
      // `keyof Row & string` is text; any other intersection is beyond the reader.
      const shapes = written.parts.map((part) => shapeOf(part, inner))
      const scalar = shapes.find((shape) => ['string', 'number', 'boolean'].includes(shape.kind))
      return scalar ?? UNKNOWN(reading.text)
    }
    case 'list':
      return { kind: 'list', item: shapeOf(written.item, inner) }
    case 'literal':
      return { kind: 'literal', value: written.value }
    case 'object':
      return {
        kind: 'object',
        fields: written.fields.map((field) => ({
          name: field.name,
          optional: field.optional || isUndefinedUnion(field.type),
          shape: shapeOf(field.type, inner),
        })),
        ...(written.rest === undefined ? {} : { rest: shapeOf(written.rest, inner) }),
      }
    case 'function':
      return FUNCTION
    case 'keyof':
      return STRING
    case 'template':
      return UNKNOWN(reading.text)
    case 'name':
      return named(written, inner)
  }
}

/** Whether a field's written type includes `undefined`, which makes it optional in the reader. */
const isUndefinedUnion = (written: Written): boolean =>
  written.kind === 'union' && written.parts.some(isUndefined)

function named(written: Extract<Written, { kind: 'name' }>, reading: Reading): DataShape {
  const { name, args } = written
  const arg = (index: number): DataShape =>
    args[index] === undefined ? UNKNOWN(reading.text) : shapeOf(args[index] as Written, reading)
  const given = reading.args.get(name)
  if (given !== undefined && args.length === 0) return given
  switch (name) {
    case 'string':
      return STRING
    case 'number':
      return NUMBER
    case 'boolean':
      return BOOLEAN
    case 'null':
      return NULL
    case 'Array':
    case 'ReadonlyArray':
      return { kind: 'list', item: arg(0) }
    case 'Readonly':
    case 'Required':
    case 'NonNullable':
      return arg(0)
    case 'Partial': {
      const shape = arg(0)
      return shape.kind === 'object'
        ? { ...shape, fields: shape.fields.map((field) => ({ ...field, optional: true })) }
        : shape
    }
    case 'Record': {
      const keys = arg(0)
      const value = arg(1)
      const literals = keys.kind === 'literal' ? [keys] : keys.kind === 'union' ? keys.parts : null
      if (literals !== null && literals.every((part) => part.kind === 'literal')) {
        return {
          kind: 'object',
          fields: literals.map((part) => ({
            name: String((part as { value: unknown }).value),
            optional: false,
            shape: value,
          })),
        }
      }
      return { kind: 'object', fields: [], rest: value }
    }
    default:
      break
  }
  if (NODE_NAMES.has(name)) return NODE
  const known = reading.table.byName.get(name)
  if (known === undefined) return UNKNOWN(name)
  const params = known.params ?? []
  const scope = new Map(reading.args)
  params.forEach((param, index) => scope.set(param, arg(index)))
  // A parameter with no argument is read as nothing the reader knows.
  for (const param of params.slice(args.length)) scope.set(param, UNKNOWN(param))
  if (known.union !== undefined && known.union.length > 0) {
    return unionOf(
      known.union.map((member) =>
        named({ kind: 'name', name: member, args: [] }, { ...reading, args: scope }),
      ),
    )
  }
  return {
    kind: 'object',
    name: known.name,
    fields: known.fields.map((field) => ({
      name: field.name,
      optional: field.optional,
      shape: readWith(field.type, { ...reading, args: scope, depth: reading.depth + 1 }),
    })),
  }
}

function readWith(text: string, reading: Reading): DataShape {
  if (text.length > MAX_TYPE_LENGTH) return UNKNOWN(text.slice(0, 40))
  const list = tokens(text)
  if (list === null || list.length === 0) return UNKNOWN(text)
  try {
    return shapeOf(parse(list), { ...reading, text })
  } catch (error) {
    if (error instanceof Unreadable) return UNKNOWN(text)
    throw error
  }
}

/**
 * The shape of the values a printed type takes, with the vocabulary's named data types read
 * through. `undefined` is left out of a union: whether a value may be absent is the prop's or the
 * field's `optional`.
 */
export function readDataType(
  text: string,
  dataTypes: readonly SpecDataType[] = NO_TYPES,
): DataShape {
  const table = tableOf(dataTypes)
  const held = table.read.get(text)
  if (held !== undefined) return held
  const shape = readWith(text, { table, args: new Map(), depth: 0, text })
  table.read.set(text, shape)
  return shape
}

/* -------------------------------------------------------------------------- */
/* Values against shapes                                                      */
/* -------------------------------------------------------------------------- */

/** Whether a shape takes `null`. */
export const admitsNull = (shape: DataShape): boolean =>
  shape.kind === 'null' ||
  shape.kind === 'unknown' ||
  shape.kind === 'node' ||
  (shape.kind === 'union' && shape.parts.some(admitsNull))

/** Whether a printed type takes `null`. An unreadable type is taken to. */
export const typeAdmitsNull = (type: string, dataTypes?: readonly SpecDataType[]): boolean =>
  admitsNull(readDataType(type, dataTypes))

/** Where a value does not fit its shape, and what the shape wants there. */
export interface DataMisfit {
  /** The keys and indexes from the value to the place that does not fit. */
  readonly at: readonly (string | number)[]
  /** What the place wants, in words: `text`, `a number`, `"up" or "down"`, `a list`. */
  readonly wants: string
  /** What the place holds, or `undefined` for a required field that is left out. */
  readonly holds: unknown
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** A shape in a designer's words, short. */
export function describeShape(shape: DataShape): string {
  switch (shape.kind) {
    case 'string':
      return 'text'
    case 'number':
      return 'a number'
    case 'boolean':
      return 'true or false'
    case 'null':
      return 'nothing (null)'
    case 'literal':
      return JSON.stringify(shape.value)
    case 'list':
      return 'a list'
    case 'object':
      return shape.name === undefined ? 'an object' : `a ${shape.name}`
    case 'node':
      return 'something drawn'
    case 'function':
      return 'an action'
    case 'unknown':
      return 'anything'
    case 'union': {
      const literals = shape.parts.filter((part) => part.kind === 'literal')
      const words = shape.parts.map(describeShape)
      if (literals.length > 8) {
        const others = shape.parts.filter((part) => part.kind !== 'literal').map(describeShape)
        return [`one of ${literals.length} values`, ...others].join(' or ')
      }
      return words.length <= 2
        ? words.join(' or ')
        : `${words.slice(0, -1).join(', ')} or ${words.at(-1)}`
    }
  }
}

/** Whether a value fits a shape with no misfit, for choosing a union's part. */
const fits = (value: unknown, shape: DataShape): boolean => misfitOf(value, shape, [], 0) === null

function misfitOf(
  value: unknown,
  shape: DataShape,
  at: (string | number)[],
  depth: number,
): DataMisfit | null {
  const misfit = (): DataMisfit => ({ at, wants: describeShape(shape), holds: value })
  if (depth > MAX_TYPE_DEPTH * 4) return null
  switch (shape.kind) {
    case 'unknown':
    case 'node':
      return null
    case 'function':
      return misfit()
    case 'string':
      return typeof value === 'string' ? null : misfit()
    case 'number':
      return typeof value === 'number' && Number.isFinite(value) ? null : misfit()
    case 'boolean':
      return typeof value === 'boolean' ? null : misfit()
    case 'null':
      return value === null ? null : misfit()
    case 'literal':
      return value === shape.value ? null : misfit()
    case 'list': {
      if (!Array.isArray(value)) return misfit()
      for (const [index, item] of value.entries()) {
        const found = misfitOf(item, shape.item, [...at, index], depth + 1)
        if (found !== null) return found
      }
      return null
    }
    case 'object': {
      if (!isRecord(value)) return misfit()
      const declared = new Map(shape.fields.map((field) => [field.name, field]))
      for (const field of shape.fields) {
        const held = Object.hasOwn(value, field.name) ? value[field.name] : undefined
        if (held === undefined) {
          if (!field.optional)
            return { at: [...at, field.name], wants: describeShape(field.shape), holds: undefined }
          continue
        }
        // A null in a field that may be left out is read as left out (`absentNulls`).
        if (held === null && field.optional && !admitsNull(field.shape)) continue
        const found = misfitOf(held, field.shape, [...at, field.name], depth + 1)
        if (found !== null) return found
      }
      for (const [key, held] of Object.entries(value)) {
        if (declared.has(key)) continue
        if (shape.rest === undefined) {
          return { at: [...at, key], wants: `no field \`${key}\``, holds: held }
        }
        const found = misfitOf(held, shape.rest, [...at, key], depth + 1)
        if (found !== null) return found
      }
      return null
    }
    case 'union': {
      if (shape.parts.some((part) => fits(value, part))) return null
      // The one part of the value's kind, when there is one, says more than the whole union.
      const kindred = shape.parts.filter((part) =>
        part.kind === 'list'
          ? Array.isArray(value)
          : part.kind === 'object'
            ? isRecord(value)
            : false,
      )
      if (kindred.length === 1) return misfitOf(value, kindred[0] as DataShape, at, depth + 1)
      return misfit()
    }
  }
}

/**
 * Where a value does not fit a shape, or `null` when it does. A `null` in a field that may be left
 * out and whose type takes no `null` fits: it is read as left out, as JSON writes an absent field.
 */
export function dataMisfit(value: unknown, shape: DataShape): DataMisfit | null {
  return misfitOf(value, shape, [], 0)
}

/**
 * The value with each `null` that stands for a field left out removed: a `null` in an object's
 * field that may be left out and whose type takes no `null`. The value itself when it holds none.
 * The emitted states constant is written from it, so the compiler reads what the picture drew.
 */
export function absentNulls(value: unknown, shape: DataShape, depth = 0): unknown {
  if (depth > MAX_TYPE_DEPTH * 4) return value
  if (shape.kind === 'union') {
    const part = shape.parts.find((each) => fits(value, each))
    return part === undefined ? value : absentNulls(value, part, depth + 1)
  }
  if (shape.kind === 'list' && Array.isArray(value)) {
    let changed = false
    const items = value.map((item) => {
      const next = absentNulls(item, shape.item, depth + 1)
      if (next !== item) changed = true
      return next
    })
    return changed ? items : value
  }
  if (shape.kind === 'object' && isRecord(value)) {
    let changed = false
    const out: Record<string, unknown> = {}
    const declared = new Map(shape.fields.map((field) => [field.name, field]))
    for (const [key, held] of Object.entries(value)) {
      const field = declared.get(key)
      if (field !== undefined && held === null && field.optional && !admitsNull(field.shape)) {
        changed = true
        continue
      }
      const within = field?.shape ?? shape.rest
      const next = within === undefined ? held : absentNulls(held, within, depth + 1)
      if (next !== held) changed = true
      out[key] = next
    }
    return changed ? out : value
  }
  return value
}
