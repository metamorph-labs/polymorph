/**
 * The operations: the one way a project changes.
 *
 * An operation is a plain JSON object whose first key is its `type`. Studio, an agent through the
 * MCP server and the command line all change a project by handing operations to `apply` or
 * `applyAll`, so each change is checked the same way wherever it comes from, and each returns the
 * operation that undoes it.
 *
 * `apply` never mutates. It checks the operation's own fields, makes the change on new objects,
 * and then checks the project the change makes with the project checker (`check.ts`): each screen
 * and block a lawful screen in the registry, each system and palette parsed by the theme, every id
 * unique and every reference resolved. A change that fails any check is refused, and the project
 * handed in is returned as it was, the same object.
 *
 * An operation that removes something another part of the project points at is refused rather
 * than widened: removing a screen a frame draws, a state an element shows in, a block a screen
 * places. The helpers at the end build the group of operations that does the whole job
 * (`removeScreen`, `removeElement`), so what is removed is always named in the group.
 *
 * An element operation names a node of the screen's own tree. The elements of a placed block are
 * the block's, and the run-time walk names them `<placement id>/<element id>`. An operation that
 * names one that way is refused: a block changes through `block.set`, which changes every place
 * the block is placed.
 */

import type { SpecException } from '@polymorph/spec/schema'
import type { Palette, System } from '@polymorph/theme'

import { fromBase64, toBase64 } from './base64'
import { changedParts, checkProject, rememberAccepted, wasAccepted } from './check'
import { isId, newId, type IdKind } from './ids'
import {
  ASSET_KINDS,
  type Arrow,
  type Asset,
  type Block,
  type Comment,
  type CommentThread,
  type Frame,
  type Group,
  type Json,
  type Note,
  type Pairing,
  type Project,
  type ProjectRegistry,
  type Screen,
  type ScreenElement,
  type ScreenState,
  type ScreenValue,
} from './model'
import { kebab } from './names'
import {
  idsIn,
  isRecord,
  placeOf,
  places,
  rewriteNode,
  takeFrom,
  withChildren,
  withProps,
  type Place,
} from './places'
import { sizeFault } from './safe'
import { isElementValue, isNode, namedAssets, placedBlocks, type TreeNode } from './tree'

/* -------------------------------------------------------------------------- */
/* The operations                                                             */
/* -------------------------------------------------------------------------- */

/** The fields of a screen `screen.set` changes. The tree and the states have operations of their own. */
export const SCREEN_FIELDS = ['name', 'purpose', 'theme', 'inputs', 'types', 'platform'] as const
export type ScreenField = (typeof SCREEN_FIELDS)[number]

/** The fields of a frame `frame.set` changes. */
export const FRAME_FIELDS = [
  'screen',
  'x',
  'y',
  'width',
  'height',
  'state',
  'mode',
  'dir',
  'theme',
] as const
export type FrameField = (typeof FRAME_FIELDS)[number]

/** The fields of a note `note.set` changes. */
export const NOTE_FIELDS = ['x', 'y', 'width', 'text', 'kind'] as const
export type NoteField = (typeof NOTE_FIELDS)[number]

/** A path into a system or palette document: keys, and indexes of items that exist. */
export type DocumentPath = (string | number)[]

export type Operation =
  | { type: 'project.rename'; name: string }
  | { type: 'project.setMain'; main: Pairing }
  /** New orders for the project's screens and blocks, each the same ids in another order. */
  | { type: 'project.reorder'; screens?: string[]; blocks?: string[] }
  | { type: 'screen.add'; screen: Screen; index?: number }
  | { type: 'screen.remove'; id: string }
  /** `value` left out removes an optional field (`theme`, `types`, `platform`). */
  | { type: 'screen.set'; id: string; field: ScreenField; value?: unknown }
  /** The whole screen at once, keeping its id and its place in the project's order. */
  | { type: 'screen.replace'; id: string; screen: Screen }
  /**
   * A node into an element: into its `children` when `slot` is left out, else into the prop
   * `slot`. A prop that holds nothing takes the node as its one value, or as a list of one when
   * `list` is set; a prop that holds a list takes it at `index`.
   */
  | {
      type: 'element.insert'
      screen: string
      parent: string
      slot?: string
      index: number
      node: TreeNode
      list?: true
    }
  | { type: 'element.remove'; screen: string; id: string }
  /** A node to another seat; `index` counts the seat as it is once the node has left. */
  | {
      type: 'element.move'
      screen: string
      id: string
      parent: string
      slot?: string
      index: number
      list?: true
    }
  /** `count` nodes from `id` on, among their siblings, become the children of `wrapper`. */
  | { type: 'element.wrap'; screen: string; id: string; wrapper: ScreenElement; count?: number }
  /** The element is replaced by its children. */
  | { type: 'element.unwrap'; screen: string; id: string }
  /** `value` left out removes the prop. */
  | { type: 'element.setProp'; screen: string; id: string; name: string; value?: ScreenValue }
  /**
   * A text child: replaced at `index`, inserted there with `insert`, or removed with `text: null`.
   */
  | {
      type: 'element.setText'
      screen: string
      id: string
      index: number
      text: string | null
      insert?: true
    }
  /**
   * Every child at once, the value forms among them. It is how a child comes to be bound to an
   * input, drawn for each item of a list (`$each`) or drawn by a value (`$when`), as
   * `element.setProp` is for a prop.
   */
  | { type: 'element.setChildren'; screen: string; id: string; children: ScreenValue[] }
  | { type: 'element.setException'; screen: string; id: string; exception?: SpecException }
  /** The states an element shows in; left out, it shows in all of them. */
  | { type: 'element.setStates'; screen: string; id: string; states?: string[] }
  | { type: 'state.add'; screen: string; state: ScreenState; index?: number }
  | { type: 'state.remove'; screen: string; id: string }
  | { type: 'state.set'; screen: string; id: string; name?: string; data?: Record<string, Json> }
  | { type: 'system.add'; system: System }
  | { type: 'system.remove'; name: string }
  | { type: 'system.rename'; from: string; to: string }
  /** A field by its path, or the whole document at `[]`; `value` left out removes the field. */
  | { type: 'system.set'; name: string; path: DocumentPath; value?: unknown }
  | { type: 'palette.add'; palette: Palette }
  | { type: 'palette.remove'; name: string }
  | { type: 'palette.rename'; from: string; to: string }
  | { type: 'palette.set'; name: string; path: DocumentPath; value?: unknown }
  | { type: 'block.add'; block: Block; index?: number }
  | { type: 'block.remove'; id: string }
  /** `purpose: null` removes the purpose. */
  | { type: 'block.set'; id: string; root?: ScreenElement; name?: string; purpose?: string | null }
  /** `data` is the file's bytes in base64. */
  | { type: 'asset.add'; asset: Asset; data: string }
  | { type: 'asset.remove'; id: string }
  | { type: 'frame.add'; frame: Frame; index?: number }
  | { type: 'frame.remove'; id: string }
  | { type: 'frame.set'; id: string; field: FrameField; value?: unknown }
  | { type: 'group.add'; group: Group; index?: number }
  | { type: 'group.remove'; id: string }
  | { type: 'group.set'; id: string; name?: string; frames?: string[] }
  | { type: 'arrow.add'; arrow: Arrow; index?: number }
  | { type: 'arrow.remove'; id: string }
  | { type: 'arrow.set'; id: string; from?: Arrow['from']; to?: Arrow['to'] }
  | { type: 'note.add'; note: Note; index?: number }
  | { type: 'note.remove'; id: string }
  | { type: 'note.set'; id: string; field: NoteField; value: unknown }
  | { type: 'thread.add'; thread: CommentThread; index?: number }
  | { type: 'thread.remove'; id: string }
  | { type: 'thread.resolve'; id: string; resolved: boolean }
  | { type: 'comment.add'; thread: string; comment: Comment; index?: number }
  | { type: 'comment.remove'; thread: string; id: string }

export type OperationType = Operation['type']

/** What `apply` needs beyond the project. */
export interface OpContext {
  /** The registry the screens are checked against. */
  registry: ProjectRegistry
  /** Makes a fresh id of a kind for a helper; `newId` from `ids.ts` when left out. */
  newId?: (kind: IdKind) => string
}

/**
 * Why a change is refused. A fault in the change itself has no `file`, and its `path` starts at
 * what was handed in (`op.id`, `wish`). A fault in the project the change would make is the
 * checker's (`Fault` in `model.ts`): it names the file and the JSON path in it.
 */
export interface OperationFault {
  file?: string
  path: string
  message: string
  id?: string
}

export type ApplyResult =
  | { ok: true; project: Project; inverse: Operation }
  | { ok: false; project: Project; faults: OperationFault[] }

export type ApplyAllResult =
  | { ok: true; project: Project; inverse: Operation[] }
  | { ok: false; project: Project; faults: OperationFault[]; index: number }

/* -------------------------------------------------------------------------- */
/* The operation's own fields                                                 */
/* -------------------------------------------------------------------------- */

type FieldKind =
  | 'string'
  | 'id'
  | 'index'
  | 'number'
  | 'boolean'
  | 'object'
  | 'strings'
  | 'values'
  | 'path'
  | 'value'
  | 'pairing'
  | 'text'
  | 'true'

interface FieldTable {
  required: Record<string, FieldKind>
  optional?: Record<string, FieldKind>
}

/** Each operation's fields beside `type`, and the kind of value each holds. */
const FIELDS: Record<OperationType, FieldTable> = {
  'project.rename': { required: { name: 'string' } },
  'project.setMain': { required: { main: 'pairing' } },
  'project.reorder': { required: {}, optional: { screens: 'strings', blocks: 'strings' } },
  'screen.add': { required: { screen: 'object' }, optional: { index: 'index' } },
  'screen.remove': { required: { id: 'id' } },
  'screen.set': { required: { id: 'id', field: 'string' }, optional: { value: 'value' } },
  'screen.replace': { required: { id: 'id', screen: 'object' } },
  'element.insert': {
    required: { screen: 'id', parent: 'id', index: 'index', node: 'object' },
    optional: { slot: 'string', list: 'true' },
  },
  'element.remove': { required: { screen: 'id', id: 'id' } },
  'element.move': {
    required: { screen: 'id', id: 'id', parent: 'id', index: 'index' },
    optional: { slot: 'string', list: 'true' },
  },
  'element.wrap': {
    required: { screen: 'id', id: 'id', wrapper: 'object' },
    optional: { count: 'index' },
  },
  'element.unwrap': { required: { screen: 'id', id: 'id' } },
  'element.setProp': {
    required: { screen: 'id', id: 'id', name: 'string' },
    optional: { value: 'value' },
  },
  'element.setText': {
    required: { screen: 'id', id: 'id', index: 'index', text: 'text' },
    optional: { insert: 'true' },
  },
  'element.setChildren': { required: { screen: 'id', id: 'id', children: 'values' } },
  'element.setException': {
    required: { screen: 'id', id: 'id' },
    optional: { exception: 'object' },
  },
  'element.setStates': { required: { screen: 'id', id: 'id' }, optional: { states: 'strings' } },
  'state.add': { required: { screen: 'id', state: 'object' }, optional: { index: 'index' } },
  'state.remove': { required: { screen: 'id', id: 'id' } },
  'state.set': {
    required: { screen: 'id', id: 'id' },
    optional: { name: 'string', data: 'object' },
  },
  'system.add': { required: { system: 'object' } },
  'system.remove': { required: { name: 'string' } },
  'system.rename': { required: { from: 'string', to: 'string' } },
  'system.set': { required: { name: 'string', path: 'path' }, optional: { value: 'value' } },
  'palette.add': { required: { palette: 'object' } },
  'palette.remove': { required: { name: 'string' } },
  'palette.rename': { required: { from: 'string', to: 'string' } },
  'palette.set': { required: { name: 'string', path: 'path' }, optional: { value: 'value' } },
  'block.add': { required: { block: 'object' }, optional: { index: 'index' } },
  'block.remove': { required: { id: 'id' } },
  'block.set': {
    required: { id: 'id' },
    optional: { root: 'object', name: 'string', purpose: 'text' },
  },
  'asset.add': { required: { asset: 'object', data: 'string' } },
  'asset.remove': { required: { id: 'id' } },
  'frame.add': { required: { frame: 'object' }, optional: { index: 'index' } },
  'frame.remove': { required: { id: 'id' } },
  'frame.set': { required: { id: 'id', field: 'string' }, optional: { value: 'value' } },
  'group.add': { required: { group: 'object' }, optional: { index: 'index' } },
  'group.remove': { required: { id: 'id' } },
  'group.set': { required: { id: 'id' }, optional: { name: 'string', frames: 'strings' } },
  'arrow.add': { required: { arrow: 'object' }, optional: { index: 'index' } },
  'arrow.remove': { required: { id: 'id' } },
  'arrow.set': { required: { id: 'id' }, optional: { from: 'object', to: 'object' } },
  'note.add': { required: { note: 'object' }, optional: { index: 'index' } },
  'note.remove': { required: { id: 'id' } },
  'note.set': { required: { id: 'id', field: 'string', value: 'value' } },
  'thread.add': { required: { thread: 'object' }, optional: { index: 'index' } },
  'thread.remove': { required: { id: 'id' } },
  'thread.resolve': { required: { id: 'id', resolved: 'boolean' } },
  'comment.add': { required: { thread: 'id', comment: 'object' }, optional: { index: 'index' } },
  'comment.remove': { required: { thread: 'id', id: 'id' } },
}

/** Every operation type, in the order the union lists them. */
export const OPERATION_TYPES = Object.keys(FIELDS) as OperationType[]

const KIND_SENTENCES: Record<FieldKind, string> = {
  string: 'a string',
  id: 'an id: a prefix, an underscore and eight characters',
  index: 'a whole number from 0',
  number: 'a number',
  boolean: 'true or false',
  object: 'an object',
  strings: 'a list of strings',
  values: 'a list of values',
  path: 'a list of keys and indexes',
  value: 'a value',
  pairing: 'a system and a palette, `{ "system": …, "palette": … }`',
  text: 'a string or null',
  true: '`true`, or left out',
}

function isKind(value: unknown, kind: FieldKind): boolean {
  switch (kind) {
    case 'string':
      return typeof value === 'string'
    case 'id':
      return isId(value)
    case 'index':
      return Number.isInteger(value) && (value as number) >= 0
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
    case 'boolean':
      return typeof value === 'boolean'
    case 'object':
      return isRecord(value)
    case 'strings':
      return Array.isArray(value) && value.every((item) => typeof item === 'string')
    case 'values':
      return Array.isArray(value) && value.every((item) => item !== undefined)
    case 'path':
      return (
        Array.isArray(value) &&
        value.every((item) => typeof item === 'string' || (Number.isInteger(item) && item >= 0))
      )
    case 'value':
      return value !== undefined && typeof value !== 'function'
    case 'pairing':
      return (
        isRecord(value) &&
        Object.keys(value).length === 2 &&
        typeof value['system'] === 'string' &&
        typeof value['palette'] === 'string'
      )
    case 'text':
      return typeof value === 'string' || value === null
    case 'true':
      return value === true
  }
}

/**
 * Whether a value names an element inside a placed block, as the run-time walk names it:
 * `<placement id>/<element id>`.
 */
const isBlockAddress = (value: unknown): value is string => {
  if (typeof value !== 'string') return false
  const parts = value.split('/')
  return parts.length === 2 && parts.every((part) => isId(part))
}

/** Why a field does not hold its kind. */
function kindFault(field: string, value: unknown, kind: FieldKind): OperationFault {
  if (kind === 'id' && isBlockAddress(value)) {
    const [placement] = value.split('/')
    return {
      path: `op.${field}`,
      message: `\`${value}\` names an element of the block placed as \`${placement}\`, which the screen does not hold — change the block with \`block.set\`, and every place it is placed changes with it`,
    }
  }
  return { path: `op.${field}`, message: `is ${KIND_SENTENCES[kind]}` }
}

/** The faults of an operation's own fields: a known type, each field of its kind, no other. */
export function operationFaults(op: unknown): OperationFault[] {
  if (!isRecord(op) || typeof op['type'] !== 'string') {
    return [{ path: 'op', message: 'an operation is an object whose `type` names it' }]
  }
  const table = (FIELDS as Record<string, FieldTable | undefined>)[op['type']]
  if (table === undefined) {
    return [{ path: 'op.type', message: `\`${op['type']}\` is not an operation` }]
  }
  const faults: OperationFault[] = []
  for (const [field, kind] of Object.entries(table.required)) {
    if (!isKind(op[field], kind)) faults.push(kindFault(field, op[field], kind))
  }
  for (const [field, value] of Object.entries(op)) {
    if (field === 'type' || field in table.required) continue
    const kind = table.optional?.[field]
    if (kind === undefined) {
      faults.push({ path: `op.${field}`, message: `\`${op['type']}\` has no field \`${field}\`` })
    } else if (value !== undefined && !isKind(value, kind)) {
      faults.push(kindFault(field, value, kind))
    }
  }
  return faults
}

/* -------------------------------------------------------------------------- */
/* Applying                                                                   */
/* -------------------------------------------------------------------------- */

type Step = { project: Project; inverse: Operation } | OperationFault[]

const refusal = (path: string, message: string): OperationFault[] => [{ path, message }]

/**
 * Applies one operation. On success it returns the new project and the operation that undoes
 * this one; on refusal, the project handed in, unchanged, and the faults.
 */
export function apply(project: Project, op: Operation, ctx: OpContext): ApplyResult {
  const result = applyAll(project, [op], ctx)
  if (!result.ok) return { ok: false, project, faults: result.faults }
  return { ok: true, project: result.project, inverse: result.inverse[0] as Operation }
}

/**
 * Applies a group of operations as one: all of them, or none, and one step of history. The
 * inverse undoes the group: each operation's inverse, last first.
 *
 * Each operation's own fields are checked as it comes, and so is every id staying unique, because
 * the next operation, and each inverse, finds what it changes by id. The project the whole group
 * makes is checked once, by `checkProject`. So a group can make a change no single operation
 * could: a `patch` and the exception it declares, set together. A refusal names the operation at
 * fault by its index, or the last one when the group as a whole is at fault.
 *
 * When the project handed in is one the checker accepted, or one `applyAll` made, the check reads
 * only what the group touched (`changedParts`, `CheckOptions.only`), which reports exactly what
 * the whole check would. So a change to one system of a large project costs what that system
 * costs, and a slider that applies a change on every move stays quick.
 */
export function applyAll(
  project: Project,
  ops: readonly Operation[],
  ctx: OpContext,
): ApplyAllResult {
  const staged = stage(project, ops, ctx)
  if (!staged.ok) return staged
  const current = staged.project
  if (current !== project) {
    const scoped = wasAccepted(project, ctx.registry)
    const checked = checkProject(
      current,
      ctx.registry,
      scoped ? { only: changedParts(project, current) } : {},
    )
    if ('faults' in checked) {
      return { ok: false, project, faults: checked.faults, index: Math.max(ops.length - 1, 0) }
    }
    rememberAccepted(current, ctx.registry)
  }
  return { ok: true, project: current, inverse: staged.inverse }
}

/**
 * The operations of a group applied one after another, each checked by its own fields and for ids
 * that stay unique, with the project they make left unchecked: `applyAll` less its last check.
 * The law of the scoped check reads the project a refused group would have made.
 */
export function stage(project: Project, ops: readonly Operation[], ctx: OpContext): ApplyAllResult {
  let current = project
  const inverse: Operation[] = []
  for (const [index, op] of ops.entries()) {
    const shape = operationFaults(op)
    if (shape.length > 0) return { ok: false, project, faults: shape, index }
    const step = (STEPS[op.type] as (project: Project, op: Operation, ctx: OpContext) => Step)(
      current,
      op,
      ctx,
    )
    if (Array.isArray(step)) return { ok: false, project, faults: step, index }
    const repeated = repeatedId(step.project)
    if (repeated !== undefined) {
      return {
        ok: false,
        project,
        faults: refusal(
          'op',
          `\`${repeated}\` would be the id of two parts of the project — every id names one thing`,
        ),
        index,
      }
    }
    current = step.project
    inverse.unshift(step.inverse)
  }
  return { ok: true, project: current, inverse }
}

/**
 * The first id the project holds twice, or `undefined`. It reads the ids the checker holds
 * unique: each screen with its states and nodes, each block with its nodes, the assets, the
 * canvas, the threads and their comments.
 */
function repeatedId(project: Project): string | undefined {
  const seen = new Set<string>()
  const repeated = (ids: Iterable<unknown>): string | undefined => {
    for (const id of ids) {
      if (typeof id !== 'string') continue
      if (seen.has(id)) return id
      seen.add(id)
    }
    return undefined
  }
  const groups: Iterable<unknown>[] = [
    ...Object.values(project.screens).flatMap((screen) => [
      [screen.id],
      (screen.states ?? []).map((state) => state.id),
      idsIn(screen.root),
    ]),
    ...Object.values(project.blocks).flatMap((block) => [[block.id], idsIn(block.root)]),
    Object.keys(project.assets),
    project.canvas.frames.map((frame) => frame.id),
    project.canvas.groups.map((group) => group.id),
    project.canvas.arrows.map((arrow) => arrow.id),
    project.canvas.notes.map((note) => note.id),
    ...project.comments.flatMap((thread) => [
      [thread.id],
      thread.comments.map((comment) => comment.id),
    ]),
  ]
  for (const ids of groups) {
    const found = repeated(ids)
    if (found !== undefined) return found
  }
  return undefined
}

/* ---- small immutable edits ----------------------------------------------- */

function inserted<T>(list: readonly T[], item: T, index: number | undefined): T[] | null {
  const at = index ?? list.length
  if (at > list.length) return null
  const next = [...list]
  next.splice(at, 0, item)
  return next
}

function without<T>(list: readonly T[], index: number): T[] {
  const next = [...list]
  next.splice(index, 1)
  return next
}

function replacedAt<T>(list: readonly T[], index: number, item: T): T[] {
  const next = [...list]
  next[index] = item
  return next
}

/** A record with a key set, or removed when the value is `undefined`. */
function withKey<T extends object>(record: T, key: string, value: unknown): T {
  const next = { ...record } as Record<string, unknown>
  if (value === undefined) delete next[key]
  else next[key] = value
  return next as T
}

/** A record with one entry renamed, keeping its place among the others. */
function renamedKey<T>(
  record: Record<string, T>,
  from: string,
  to: string,
  value: T,
): Record<string, T> {
  const next: Record<string, T> = {}
  for (const [key, item] of Object.entries(record))
    next[key === from ? to : key] = key === from ? value : item
  return next
}

/** A record with one entry removed. */
function withoutKey<T>(record: Record<string, T>, key: string): Record<string, T> {
  const { [key]: _left, ...rest } = record
  return rest
}

/* ---- the project --------------------------------------------------------- */

const projectStep = {
  'project.rename'(project: Project, op: Extract<Operation, { type: 'project.rename' }>): Step {
    if (op.name.trim() === '') return refusal('op.name', 'a project has a name')
    return {
      project: { ...project, manifest: { ...project.manifest, name: op.name } },
      inverse: { type: 'project.rename', name: project.manifest.name },
    }
  },
  'project.setMain'(project: Project, op: Extract<Operation, { type: 'project.setMain' }>): Step {
    return {
      project: {
        ...project,
        manifest: {
          ...project.manifest,
          main: { system: op.main.system, palette: op.main.palette },
        },
      },
      inverse: { type: 'project.setMain', main: project.manifest.main },
    }
  },
  'project.reorder'(project: Project, op: Extract<Operation, { type: 'project.reorder' }>): Step {
    const same = (next: readonly string[] | undefined, held: readonly string[]) =>
      next === undefined ||
      (next.length === held.length &&
        new Set(next).size === next.length &&
        held.every((id) => next.includes(id)))
    if (!same(op.screens, project.manifest.screens)) {
      return refusal('op.screens', 'a new order lists every screen once')
    }
    if (!same(op.blocks, project.manifest.blocks)) {
      return refusal('op.blocks', 'a new order lists every block once')
    }
    return {
      project: {
        ...project,
        manifest: {
          ...project.manifest,
          screens: op.screens ?? project.manifest.screens,
          blocks: op.blocks ?? project.manifest.blocks,
        },
      },
      inverse: {
        type: 'project.reorder',
        ...(op.screens === undefined ? {} : { screens: project.manifest.screens }),
        ...(op.blocks === undefined ? {} : { blocks: project.manifest.blocks }),
      },
    }
  },
}

/* ---- screens ------------------------------------------------------------- */

/** The faults of a screen's own fields that the spec validator does not read. */
function screenShapeFaults(screen: Record<string, unknown>, path: string): OperationFault[] {
  const faults: OperationFault[] = []
  if (typeof screen['id'] !== 'string')
    faults.push({ path: `${path}.id`, message: 'a screen has an id' })
  if (!isElementValue(screen['root'])) {
    faults.push({ path: `${path}.root`, message: 'a screen holds one element at its root' })
  }
  if (screen['theme'] !== undefined && !isKind(screen['theme'], 'pairing')) {
    faults.push({ path: `${path}.theme`, message: `is ${KIND_SENTENCES.pairing}` })
  }
  if (screen['states'] !== undefined) {
    if (!Array.isArray(screen['states']) || screen['states'].length === 0) {
      faults.push({ path: `${path}.states`, message: 'is a list of one state or more' })
    } else {
      screen['states'].forEach((state, index) =>
        faults.push(...stateShapeFaults(state, `${path}.states[${index}]`)),
      )
    }
  }
  if (!Array.isArray(screen['inputs'])) {
    faults.push({ path: `${path}.inputs`, message: 'a screen lists its inputs' })
  }
  return faults
}

function stateShapeFaults(state: unknown, path: string): OperationFault[] {
  if (
    !isRecord(state) ||
    typeof state['id'] !== 'string' ||
    typeof state['name'] !== 'string' ||
    !isRecord(state['data']) ||
    Object.keys(state).some((key) => !['id', 'name', 'data'].includes(key))
  ) {
    return [{ path, message: 'a state is `{ "id", "name", "data" }`' }]
  }
  return []
}

/** What points at a screen: frames, arrows and threads. */
function screenUsers(project: Project, id: string): string[] {
  const users: string[] = []
  for (const frame of project.canvas.frames)
    if (frame.screen === id) users.push(`the frame \`${frame.id}\``)
  for (const arrow of project.canvas.arrows) {
    if (arrow.from.screen === id || arrow.to.screen === id) users.push(`the arrow \`${arrow.id}\``)
  }
  for (const thread of project.comments) {
    if (!('note' in thread.on) && thread.on.screen === id) users.push(`the thread \`${thread.id}\``)
  }
  return users
}

function withScreen(project: Project, screen: Screen): Project {
  return { ...project, screens: { ...project.screens, [screen.id]: screen } }
}

const screenStep = {
  'screen.add'(project: Project, op: Extract<Operation, { type: 'screen.add' }>): Step {
    const shape = screenShapeFaults(op.screen as unknown as Record<string, unknown>, 'op.screen')
    if (shape.length > 0) return shape
    if (project.screens[op.screen.id] !== undefined) {
      return refusal('op.screen.id', `the project has a screen \`${op.screen.id}\` already`)
    }
    const order = inserted(project.manifest.screens, op.screen.id, op.index)
    if (order === null) return refusal('op.index', 'is past the end of the project’s screens')
    return {
      project: {
        ...withScreen(project, op.screen),
        manifest: { ...project.manifest, screens: order },
      },
      inverse: { type: 'screen.remove', id: op.screen.id },
    }
  },
  'screen.remove'(project: Project, op: Extract<Operation, { type: 'screen.remove' }>): Step {
    const screen = project.screens[op.id]
    if (screen === undefined) return refusal('op.id', 'the project has no such screen')
    const users = screenUsers(project, op.id)
    if (users.length > 0) {
      return refusal('op.id', `the screen is still used by ${users.join(', ')}`)
    }
    const index = project.manifest.screens.indexOf(op.id)
    return {
      project: {
        ...project,
        screens: withoutKey(project.screens, op.id),
        manifest: { ...project.manifest, screens: without(project.manifest.screens, index) },
      },
      inverse: { type: 'screen.add', screen, index },
    }
  },
  'screen.set'(project: Project, op: Extract<Operation, { type: 'screen.set' }>): Step {
    const screen = project.screens[op.id]
    if (screen === undefined) return refusal('op.id', 'the project has no such screen')
    if (!(SCREEN_FIELDS as readonly string[]).includes(op.field)) {
      return refusal('op.field', `a screen sets ${SCREEN_FIELDS.join(', ')}`)
    }
    const required = op.field === 'name' || op.field === 'purpose' || op.field === 'inputs'
    if (required && op.value === undefined)
      return refusal('op.value', `a screen has its ${op.field}`)
    if (op.field === 'theme' && op.value !== undefined && !isKind(op.value, 'pairing')) {
      return refusal('op.value', `is ${KIND_SENTENCES.pairing}`)
    }
    const before = (screen as unknown as Record<string, unknown>)[op.field]
    return {
      project: withScreen(project, withKey(screen, op.field, op.value)),
      inverse: {
        type: 'screen.set',
        id: op.id,
        field: op.field,
        ...(before === undefined ? {} : { value: before }),
      },
    }
  },
  'screen.replace'(project: Project, op: Extract<Operation, { type: 'screen.replace' }>): Step {
    const screen = project.screens[op.id]
    if (screen === undefined) return refusal('op.id', 'the project has no such screen')
    const shape = screenShapeFaults(op.screen as unknown as Record<string, unknown>, 'op.screen')
    if (shape.length > 0) return shape
    if (op.screen.id !== op.id) return refusal('op.screen.id', 'a screen keeps its id')
    return {
      project: withScreen(project, op.screen),
      inverse: { type: 'screen.replace', id: op.id, screen },
    }
  },
}

/* ---- elements ------------------------------------------------------------ */

/** The screen an element operation works in, and the place of the node it names. */
function locate(
  project: Project,
  screenId: string,
  id: string,
): { screen: Screen; place: Place } | OperationFault[] {
  const screen = project.screens[screenId]
  if (screen === undefined) return refusal('op.screen', 'the project has no such screen')
  const place = placeOf(screen.root, id)
  if (place === undefined) return refusal('op.id', `the screen holds no element \`${id}\``)
  return { screen, place }
}

/** The element a node is put into, by id, which must be an element of the screen. */
function parentElement(screen: Screen, id: string): ScreenElement | OperationFault[] {
  const place = placeOf(screen.root, id)
  if (place === undefined || !isElementValue(place.node)) {
    return refusal('op.parent', `the screen holds no element \`${id}\``)
  }
  return place.node
}

function withRoot(project: Project, screen: Screen, root: ScreenElement): Project {
  return withScreen(project, { ...screen, root })
}

/**
 * An element with a node put at a seat: into its children, or into a prop. A prop that holds one
 * value already takes no other: setting the prop to a list is how a slot comes to hold several.
 */
function putInto(
  element: ScreenElement,
  node: unknown,
  slot: string | undefined,
  index: number,
  list: boolean,
): ScreenElement | OperationFault[] {
  if (slot === undefined) {
    const children = inserted(element.children ?? [], node as ScreenValue, index)
    if (children === null) return refusal('op.index', 'is past the end of the children')
    return withChildren(element, children)
  }
  if (slot === 'children') return refusal('op.slot', 'children are put in with no `slot`')
  const held = element.props?.[slot]
  if (held === undefined) {
    if (index !== 0) return refusal('op.index', `the prop \`${slot}\` is empty, so the index is 0`)
    return withProps(element, { ...(element.props ?? {}), [slot]: list ? [node] : node })
  }
  if (!Array.isArray(held)) {
    return refusal(
      'op.slot',
      `the prop \`${slot}\` holds a value already; set it to a list to hold more`,
    )
  }
  const items = inserted(held, node as ScreenValue, index)
  if (items === null) return refusal('op.index', `is past the end of the prop \`${slot}\``)
  return withProps(element, { ...(element.props ?? {}), [slot]: items })
}

/** The insert that puts a node back where it was taken from. */
function insertBack(screen: Screen, place: Place, node: TreeNode): Operation {
  const parent = place.parent as ScreenElement
  const seat = place.seat
  if (seat.kind === 'children') {
    return {
      type: 'element.insert',
      screen: screen.id,
      parent: parent.id as string,
      index: seat.index,
      node,
    }
  }
  const prop = seat as Extract<typeof seat, { kind: 'prop' }>
  const alone = prop.list && (parent.props?.[prop.slot] as unknown[]).length === 1
  return {
    type: 'element.insert',
    screen: screen.id,
    parent: parent.id as string,
    slot: prop.slot,
    index: prop.index,
    node,
    ...(alone ? { list: true as const } : {}),
  }
}

/** Why a place cannot be taken from or put into, or `null`. */
function seatFault(place: Place, what: string): OperationFault[] | null {
  if (place.seat.kind === 'root') return refusal('op.id', `the root cannot be ${what}`)
  if (place.seat.kind === 'nested') {
    return refusal(
      'op.id',
      `the element sits inside a list or a choice drawn from an input, and cannot be ${what}`,
    )
  }
  return null
}

const elementStep = {
  'element.insert'(project: Project, op: Extract<Operation, { type: 'element.insert' }>): Step {
    const screen = project.screens[op.screen]
    if (screen === undefined) return refusal('op.screen', 'the project has no such screen')
    if (!isNode(op.node) || !isId(op.node.id)) {
      return refusal('op.node', 'a node is an element or a placed block, with its id')
    }
    const parent = parentElement(screen, op.parent)
    if (Array.isArray(parent)) return parent
    const written = putInto(parent, op.node, op.slot, op.index, op.list === true)
    if (Array.isArray(written)) return written
    return {
      project: withRoot(
        project,
        screen,
        rewriteNode(screen.root, op.parent, () => written),
      ),
      inverse: { type: 'element.remove', screen: op.screen, id: op.node.id as string },
    }
  },
  'element.remove'(project: Project, op: Extract<Operation, { type: 'element.remove' }>): Step {
    const found = locate(project, op.screen, op.id)
    if (Array.isArray(found)) return found
    const { screen, place } = found
    const seat = seatFault(place, 'removed')
    if (seat !== null) return seat
    const parent = place.parent as ScreenElement
    const root = rewriteNode(screen.root, parent.id as string, (node) =>
      takeFrom(node as ScreenElement, place.seat),
    )
    return {
      project: withRoot(project, screen, root),
      inverse: insertBack(screen, place, place.node),
    }
  },
  'element.move'(project: Project, op: Extract<Operation, { type: 'element.move' }>): Step {
    const found = locate(project, op.screen, op.id)
    if (Array.isArray(found)) return found
    const { screen, place } = found
    const seat = seatFault(place, 'moved')
    if (seat !== null) return seat
    if (idsIn(place.node).includes(op.parent)) {
      return refusal('op.parent', 'an element cannot move into itself')
    }
    const back = insertBack(screen, place, place.node) as Extract<
      Operation,
      { type: 'element.insert' }
    >
    const from = place.parent as ScreenElement
    const taken = rewriteNode(screen.root, from.id as string, (node) =>
      takeFrom(node as ScreenElement, place.seat),
    )
    const parent = parentElement({ ...screen, root: taken }, op.parent)
    if (Array.isArray(parent)) return parent
    const written = putInto(parent, place.node, op.slot, op.index, op.list === true)
    if (Array.isArray(written)) return written
    return {
      project: withRoot(
        project,
        screen,
        rewriteNode(taken, op.parent, () => written),
      ),
      inverse: {
        type: 'element.move',
        screen: op.screen,
        id: op.id,
        parent: back.parent,
        ...(back.slot === undefined ? {} : { slot: back.slot }),
        index: back.index,
        ...(back.list ? { list: true as const } : {}),
      },
    }
  },
  'element.wrap'(project: Project, op: Extract<Operation, { type: 'element.wrap' }>): Step {
    const found = locate(project, op.screen, op.id)
    if (Array.isArray(found)) return found
    const { screen, place } = found
    if (place.seat.kind === 'nested') return seatFault(place, 'wrapped') as OperationFault[]
    if (!isElementValue(op.wrapper) || !isId(op.wrapper.id)) {
      return refusal('op.wrapper', 'a wrapper is an element with its id')
    }
    if (op.wrapper.children !== undefined) {
      return refusal(
        'op.wrapper.children',
        'a wrapper comes with no children: it takes those it wraps',
      )
    }
    const count = op.count ?? 1
    if (count < 1) return refusal('op.count', 'a wrap takes one node or more')
    const wrapping = (items: readonly unknown[]): ScreenElement => ({
      ...op.wrapper,
      children: items as ScreenValue[],
    })
    let root: ScreenElement
    if (place.seat.kind === 'root') {
      if (count !== 1) return refusal('op.count', 'the root is one node')
      root = wrapping([screen.root])
    } else {
      const seat = place.seat
      const parent = place.parent as ScreenElement
      const listed =
        seat.kind === 'children'
          ? (parent.children ?? [])
          : seat.list
            ? (parent.props?.[seat.slot] as unknown[])
            : null
      if (listed === null) {
        if (count !== 1)
          return refusal(
            'op.count',
            `the prop \`${(seat as { slot: string }).slot}\` holds one node`,
          )
        root = rewriteNode(screen.root, parent.id as string, (node) =>
          withProps(node as ScreenElement, {
            ...((node as ScreenElement).props ?? {}),
            [(seat as { slot: string }).slot]: wrapping([place.node]),
          }),
        )
      } else {
        if (seat.index + count > listed.length)
          return refusal('op.count', 'is more than the nodes there')
        const items = [...listed]
        items.splice(seat.index, count, wrapping(listed.slice(seat.index, seat.index + count)))
        root = rewriteNode(screen.root, parent.id as string, (node) =>
          seat.kind === 'children'
            ? withChildren(node as ScreenElement, items)
            : withProps(node as ScreenElement, {
                ...((node as ScreenElement).props ?? {}),
                [seat.slot]: items,
              }),
        )
      }
    }
    return {
      project: withRoot(project, screen, root),
      inverse: { type: 'element.unwrap', screen: op.screen, id: op.wrapper.id as string },
    }
  },
  'element.unwrap'(project: Project, op: Extract<Operation, { type: 'element.unwrap' }>): Step {
    const found = locate(project, op.screen, op.id)
    if (Array.isArray(found)) return found
    const { screen, place } = found
    if (place.seat.kind === 'nested') return seatFault(place, 'unwrapped') as OperationFault[]
    const element = place.node
    if (!isElementValue(element))
      return refusal('op.id', 'a placed block holds no children to unwrap')
    const children = element.children ?? []
    const first = children[0]
    if (first === undefined)
      return refusal('op.id', 'the element has no children; remove it instead')
    if (!isNode(first) || !isId(first.id))
      return refusal('op.id', 'the element’s first child is not a node with an id')
    const { children: _children, ...wrapper } = element
    const inverse: Operation = {
      type: 'element.wrap',
      screen: op.screen,
      id: (first as TreeNode).id as string,
      wrapper: wrapper as ScreenElement,
      ...(children.length === 1 ? {} : { count: children.length }),
    }
    let root: ScreenElement
    const seat = place.seat
    if (seat.kind === 'root' || (seat.kind === 'prop' && !seat.list)) {
      if (children.length !== 1 || !isElementValue(first)) {
        return refusal(
          'op.id',
          'the element’s place holds one element, and it has several children',
        )
      }
      root =
        seat.kind === 'root'
          ? first
          : rewriteNode(screen.root, (place.parent as ScreenElement).id as string, (node) =>
              withProps(node as ScreenElement, {
                ...((node as ScreenElement).props ?? {}),
                [seat.slot]: first,
              }),
            )
    } else {
      const parent = place.parent as ScreenElement
      const listed =
        seat.kind === 'children'
          ? (parent.children ?? [])
          : (parent.props?.[seat.slot] as unknown[])
      const items = [...listed]
      items.splice(seat.index, 1, ...children)
      root = rewriteNode(screen.root, parent.id as string, (node) =>
        seat.kind === 'children'
          ? withChildren(node as ScreenElement, items)
          : withProps(node as ScreenElement, {
              ...((node as ScreenElement).props ?? {}),
              [seat.slot]: items,
            }),
      )
    }
    return { project: withRoot(project, screen, root), inverse }
  },
  'element.setProp'(project: Project, op: Extract<Operation, { type: 'element.setProp' }>): Step {
    const found = locate(project, op.screen, op.id)
    if (Array.isArray(found)) return found
    const { screen, place } = found
    if (!isElementValue(place.node)) return refusal('op.id', 'a placed block has no props')
    if (op.name === 'children') return refusal('op.name', 'children are not a prop')
    const before = place.node.props?.[op.name]
    const root = rewriteNode(screen.root, op.id, (node) =>
      withProps(
        node as ScreenElement,
        withKey((node as ScreenElement).props ?? {}, op.name, op.value),
      ),
    )
    return {
      project: withRoot(project, screen, root),
      inverse: {
        type: 'element.setProp',
        screen: op.screen,
        id: op.id,
        name: op.name,
        ...(before === undefined ? {} : { value: before }),
      },
    }
  },
  'element.setText'(project: Project, op: Extract<Operation, { type: 'element.setText' }>): Step {
    const found = locate(project, op.screen, op.id)
    if (Array.isArray(found)) return found
    const { screen, place } = found
    if (!isElementValue(place.node)) return refusal('op.id', 'a placed block has no text')
    const children = place.node.children ?? []
    const held = children[op.index]
    let next: unknown[]
    let inverse: Operation
    const base = { type: 'element.setText' as const, screen: op.screen, id: op.id, index: op.index }
    if (op.insert === true) {
      if (op.text === null) return refusal('op.text', 'text is inserted as a string')
      if (op.index > children.length) return refusal('op.index', 'is past the end of the children')
      next = [...children]
      next.splice(op.index, 0, op.text)
      inverse = { ...base, text: null }
    } else {
      if (typeof held !== 'string') return refusal('op.index', 'no text child is at this index')
      next =
        op.text === null ? without(children, op.index) : replacedAt(children, op.index, op.text)
      inverse = op.text === null ? { ...base, text: held, insert: true } : { ...base, text: held }
    }
    const root = rewriteNode(screen.root, op.id, (node) =>
      withChildren(node as ScreenElement, next),
    )
    return { project: withRoot(project, screen, root), inverse }
  },
  'element.setChildren'(
    project: Project,
    op: Extract<Operation, { type: 'element.setChildren' }>,
  ): Step {
    const found = locate(project, op.screen, op.id)
    if (Array.isArray(found)) return found
    const { screen, place } = found
    if (!isElementValue(place.node)) return refusal('op.id', 'a placed block has no children')
    const before = place.node.children ?? []
    const root = rewriteNode(screen.root, op.id, (node) =>
      withChildren(node as ScreenElement, op.children),
    )
    return {
      project: withRoot(project, screen, root),
      inverse: { type: 'element.setChildren', screen: op.screen, id: op.id, children: before },
    }
  },
  'element.setException'(
    project: Project,
    op: Extract<Operation, { type: 'element.setException' }>,
  ): Step {
    const found = locate(project, op.screen, op.id)
    if (Array.isArray(found)) return found
    const { screen, place } = found
    if (!isElementValue(place.node)) return refusal('op.id', 'a placed block takes no exception')
    const before = place.node.exception
    const root = rewriteNode(screen.root, op.id, (node) => withKey(node, 'exception', op.exception))
    return {
      project: withRoot(project, screen, root),
      inverse: {
        type: 'element.setException',
        screen: op.screen,
        id: op.id,
        ...(before === undefined ? {} : { exception: before }),
      },
    }
  },
  'element.setStates'(
    project: Project,
    op: Extract<Operation, { type: 'element.setStates' }>,
  ): Step {
    const found = locate(project, op.screen, op.id)
    if (Array.isArray(found)) return found
    const { screen, place } = found
    if (!isElementValue(place.node))
      return refusal('op.id', 'a placed block shows where it is placed')
    if (op.states !== undefined && new Set(op.states).size !== op.states.length) {
      return refusal('op.states', 'lists a state twice')
    }
    const before = place.node.states
    const root = rewriteNode(screen.root, op.id, (node) => withKey(node, 'states', op.states))
    return {
      project: withRoot(project, screen, root),
      inverse: {
        type: 'element.setStates',
        screen: op.screen,
        id: op.id,
        ...(before === undefined ? {} : { states: before }),
      },
    }
  },
}

/* ---- states -------------------------------------------------------------- */

/** What points at a screen's state: elements, frames, arrows and threads. */
function stateUsers(project: Project, screen: Screen, id: string): string[] {
  const users: string[] = []
  for (const place of places(screen.root)) {
    if (isElementValue(place.node) && place.node.states?.includes(id)) {
      users.push(`the element \`${place.node.id}\``)
    }
  }
  for (const frame of project.canvas.frames) {
    if (frame.screen === screen.id && frame.state === id) users.push(`the frame \`${frame.id}\``)
  }
  for (const arrow of project.canvas.arrows) {
    if (arrow.to.screen === screen.id && arrow.to.state === id)
      users.push(`the arrow \`${arrow.id}\``)
  }
  for (const thread of project.comments) {
    if (!('note' in thread.on) && thread.on.screen === screen.id && thread.on.state === id) {
      users.push(`the thread \`${thread.id}\``)
    }
  }
  return users
}

const stateStep = {
  'state.add'(project: Project, op: Extract<Operation, { type: 'state.add' }>): Step {
    const screen = project.screens[op.screen]
    if (screen === undefined) return refusal('op.screen', 'the project has no such screen')
    const shape = stateShapeFaults(op.state, 'op.state')
    if (shape.length > 0) return shape
    const states = inserted(screen.states ?? [], op.state, op.index)
    if (states === null) return refusal('op.index', 'is past the end of the screen’s states')
    return {
      project: withScreen(project, { ...screen, states }),
      inverse: { type: 'state.remove', screen: op.screen, id: op.state.id },
    }
  },
  'state.remove'(project: Project, op: Extract<Operation, { type: 'state.remove' }>): Step {
    const screen = project.screens[op.screen]
    if (screen === undefined) return refusal('op.screen', 'the project has no such screen')
    const index = (screen.states ?? []).findIndex((state) => state.id === op.id)
    const state = screen.states?.[index]
    if (state === undefined) return refusal('op.id', 'the screen has no such state')
    const users = stateUsers(project, screen, op.id)
    if (users.length > 0) return refusal('op.id', `the state is still used by ${users.join(', ')}`)
    const states = without(screen.states ?? [], index)
    return {
      project: withScreen(
        project,
        withKey(screen, 'states', states.length > 0 ? states : undefined),
      ),
      inverse: { type: 'state.add', screen: op.screen, state, index },
    }
  },
  'state.set'(project: Project, op: Extract<Operation, { type: 'state.set' }>): Step {
    const screen = project.screens[op.screen]
    if (screen === undefined) return refusal('op.screen', 'the project has no such screen')
    const index = (screen.states ?? []).findIndex((state) => state.id === op.id)
    const state = screen.states?.[index]
    if (state === undefined) return refusal('op.id', 'the screen has no such state')
    const next: ScreenState = {
      ...state,
      ...(op.name === undefined ? {} : { name: op.name }),
      ...(op.data === undefined ? {} : { data: op.data }),
    }
    return {
      project: withScreen(project, {
        ...screen,
        states: replacedAt(screen.states ?? [], index, next),
      }),
      inverse: {
        type: 'state.set',
        screen: op.screen,
        id: op.id,
        ...(op.name === undefined ? {} : { name: state.name }),
        ...(op.data === undefined ? {} : { data: state.data }),
      },
    }
  },
}

/* ---- systems and palettes ------------------------------------------------ */

type ThemeDocument = 'system' | 'palette'

/** What wears a system or a palette: the manifest, screens and frames; and systems and palettes that name a palette. */
function wearers(project: Project, document: ThemeDocument, name: string): string[] {
  const users: string[] = []
  const wears = (pairing: Pairing | undefined) => pairing?.[document] === name
  if (wears(project.manifest.main)) users.push('the project’s main pairing')
  for (const screen of Object.values(project.screens)) {
    if (wears(screen.theme)) users.push(`the screen \`${screen.id}\``)
  }
  for (const frame of project.canvas.frames)
    if (wears(frame.theme)) users.push(`the frame \`${frame.id}\``)
  if (document === 'palette') {
    for (const system of Object.values(project.systems)) {
      if (system.defaultPalette === name)
        users.push(`the system \`${system.name}\`, as its default`)
    }
    for (const palette of Object.values(project.palettes)) {
      if (palette.moreContrast === name)
        users.push(`the palette \`${palette.name}\`, as its more-contrast partner`)
    }
  }
  return users
}

/** Every pairing in the project with one name changed: the manifest's, the screens' and the frames'. */
function renamedEverywhere(
  project: Project,
  document: ThemeDocument,
  from: string,
  to: string,
): Project {
  const moved = <T extends Pairing | undefined>(pairing: T): T =>
    pairing !== undefined && pairing[document] === from
      ? ({ ...pairing, [document]: to } as T)
      : pairing
  const screens: Record<string, Screen> = {}
  for (const [id, screen] of Object.entries(project.screens)) {
    screens[id] =
      screen.theme === undefined || screen.theme[document] !== from
        ? screen
        : { ...screen, theme: moved(screen.theme) }
  }
  const frames = project.canvas.frames.map((frame) =>
    frame.theme === undefined || frame.theme[document] !== from
      ? frame
      : { ...frame, theme: moved(frame.theme) },
  )
  let next: Project = {
    ...project,
    manifest: { ...project.manifest, main: moved(project.manifest.main) },
    screens,
    canvas: { ...project.canvas, frames },
  }
  if (document === 'palette') {
    const systems: Record<string, System> = {}
    for (const [name, system] of Object.entries(next.systems)) {
      systems[name] = system.defaultPalette === from ? { ...system, defaultPalette: to } : system
    }
    const palettes: Record<string, Palette> = {}
    for (const [name, palette] of Object.entries(next.palettes)) {
      palettes[name] = palette.moreContrast === from ? { ...palette, moreContrast: to } : palette
    }
    next = { ...next, systems, palettes }
  }
  return next
}

/**
 * A document with the value at a path set, or removed when the value is `undefined`. A key that
 * is missing on the way is made as an empty object; an index names an item that exists. The
 * inverse removes the first key the change made, so undoing a change leaves no empty object
 * behind.
 */
function setAt(
  document: unknown,
  path: DocumentPath,
  value: unknown,
): { document: unknown; inverse: { path: DocumentPath; value?: unknown } } | OperationFault[] {
  if (path.length === 0) {
    return { document: value, inverse: { path: [], value: document } }
  }
  const [head, ...rest] = path as [string | number, ...DocumentPath]
  if (typeof head === 'number') {
    if (!Array.isArray(document) || head >= document.length) {
      return refusal('op.path', `no item ${head} is there to change`)
    }
    if (rest.length === 0 && value === undefined) {
      return refusal('op.path', 'an item is removed by setting its whole list')
    }
    const below = setAt(document[head], rest, value)
    if (Array.isArray(below)) return below
    return {
      document: replacedAt(document, head, below.document),
      inverse: {
        path: [head, ...below.inverse.path],
        ...('value' in below.inverse ? { value: below.inverse.value } : {}),
      },
    }
  }
  if (document !== undefined && !isRecord(document)) {
    return refusal('op.path', `\`${head}\` is a key of an object, and this is not one`)
  }
  const record = (document ?? {}) as Record<string, unknown>
  const held = record[head]
  if (rest.length === 0) {
    return {
      document: withKey(record, head, value),
      inverse: { path: [head], ...(held === undefined ? {} : { value: held }) },
    }
  }
  if (held === undefined && value === undefined) {
    return { document: record, inverse: { path: [head, ...rest] } }
  }
  if (held === undefined) {
    const below = setAt(undefined, rest, value)
    if (Array.isArray(below)) return below
    return { document: { ...record, [head]: below.document }, inverse: { path: [head] } }
  }
  const below = setAt(held, rest, value)
  if (Array.isArray(below)) return below
  return {
    document: { ...record, [head]: below.document },
    inverse: {
      path: [head, ...below.inverse.path],
      ...('value' in below.inverse ? { value: below.inverse.value } : {}),
    },
  }
}

const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/

function themeSteps<D extends ThemeDocument>(document: D) {
  const plural = document === 'system' ? 'systems' : 'palettes'
  type Doc = D extends 'system' ? System : Palette
  const held = (project: Project) => project[plural] as Record<string, Doc>
  const put = (project: Project, record: Record<string, Doc>): Project => ({
    ...project,
    [plural]: record,
  })
  return {
    add(project: Project, given: unknown): Step {
      if (!isRecord(given) || typeof given['name'] !== 'string') {
        return refusal(`op.${document}`, `a ${document} has a name`)
      }
      const name = given['name']
      if (held(project)[name] !== undefined) {
        return refusal(`op.${document}.name`, `the project has a ${document} \`${name}\` already`)
      }
      return {
        project: put(project, { ...held(project), [name]: given as Doc }),
        inverse: { type: `${document}.remove`, name } as Operation,
      }
    },
    remove(project: Project, name: string): Step {
      const doc = held(project)[name]
      if (doc === undefined) return refusal('op.name', `the project has no such ${document}`)
      const users = wearers(project, document, name)
      if (users.length > 0)
        return refusal('op.name', `the ${document} is still worn by ${users.join(', ')}`)
      return {
        project: put(project, withoutKey(held(project), name)),
        inverse: { type: `${document}.add`, [document]: doc } as unknown as Operation,
      }
    },
    rename(project: Project, from: string, to: string): Step {
      const doc = held(project)[from]
      if (doc === undefined) return refusal('op.from', `the project has no such ${document}`)
      if (!NAME.test(to)) return refusal('op.to', 'a name is kebab-case')
      if (held(project)[to] !== undefined)
        return refusal('op.to', `the project has a ${document} \`${to}\` already`)
      const moved = renamedEverywhere(project, document, from, to)
      return {
        project: put(
          moved,
          renamedKey(held(moved), from, to, { ...held(moved)[from], name: to } as Doc),
        ),
        inverse: { type: `${document}.rename`, from: to, to: from } as Operation,
      }
    },
    set(project: Project, name: string, path: DocumentPath, value: unknown): Step {
      const doc = held(project)[name]
      if (doc === undefined) return refusal('op.name', `the project has no such ${document}`)
      if (path[0] === 'name' || (path.length === 0 && isRecord(value) && value['name'] !== name)) {
        return refusal('op.path', `a ${document} is renamed by \`${document}.rename\``)
      }
      if (path.length === 0 && !isRecord(value))
        return refusal('op.value', `a ${document} is an object`)
      const written = setAt(doc, path, value)
      if (Array.isArray(written)) return written
      return {
        project: put(project, { ...held(project), [name]: written.document as Doc }),
        inverse: {
          type: `${document}.set`,
          name,
          path: written.inverse.path,
          ...('value' in written.inverse ? { value: written.inverse.value } : {}),
        } as Operation,
      }
    },
  }
}

const systems = themeSteps('system')
const palettes = themeSteps('palette')

const themeStep = {
  'system.add': (project: Project, op: Extract<Operation, { type: 'system.add' }>) =>
    systems.add(project, op.system),
  'system.remove': (project: Project, op: Extract<Operation, { type: 'system.remove' }>) =>
    systems.remove(project, op.name),
  'system.rename': (project: Project, op: Extract<Operation, { type: 'system.rename' }>) =>
    systems.rename(project, op.from, op.to),
  'system.set': (project: Project, op: Extract<Operation, { type: 'system.set' }>) =>
    systems.set(project, op.name, op.path, op.value),
  'palette.add': (project: Project, op: Extract<Operation, { type: 'palette.add' }>) =>
    palettes.add(project, op.palette),
  'palette.remove': (project: Project, op: Extract<Operation, { type: 'palette.remove' }>) =>
    palettes.remove(project, op.name),
  'palette.rename': (project: Project, op: Extract<Operation, { type: 'palette.rename' }>) =>
    palettes.rename(project, op.from, op.to),
  'palette.set': (project: Project, op: Extract<Operation, { type: 'palette.set' }>) =>
    palettes.set(project, op.name, op.path, op.value),
}

/* ---- blocks and assets --------------------------------------------------- */

/** What places a block: screens and other blocks. */
function blockUsers(project: Project, id: string): string[] {
  return [
    ...Object.values(project.screens)
      .filter((screen) => placedBlocks(screen.root).includes(id))
      .map((screen) => `the screen \`${screen.id}\``),
    ...Object.values(project.blocks)
      .filter((block) => block.id !== id && placedBlocks(block.root).includes(id))
      .map((block) => `the block \`${block.id}\``),
  ]
}

const blockStep = {
  'block.add'(project: Project, op: Extract<Operation, { type: 'block.add' }>): Step {
    const block = op.block
    if (
      typeof block.id !== 'string' ||
      typeof block.name !== 'string' ||
      !isElementValue(block.root)
    ) {
      return refusal('op.block', 'a block has an id, a name and one element at its root')
    }
    if (block.purpose !== undefined && typeof block.purpose !== 'string') {
      return refusal('op.block.purpose', 'is a sentence')
    }
    if (project.blocks[block.id] !== undefined)
      return refusal('op.block.id', 'the project has this block already')
    const order = inserted(project.manifest.blocks, block.id, op.index)
    if (order === null) return refusal('op.index', 'is past the end of the project’s blocks')
    return {
      project: {
        ...project,
        blocks: { ...project.blocks, [block.id]: block },
        manifest: { ...project.manifest, blocks: order },
      },
      inverse: { type: 'block.remove', id: block.id },
    }
  },
  'block.remove'(project: Project, op: Extract<Operation, { type: 'block.remove' }>): Step {
    const block = project.blocks[op.id]
    if (block === undefined) return refusal('op.id', 'the project has no such block')
    const users = blockUsers(project, op.id)
    if (users.length > 0)
      return refusal('op.id', `the block is still placed by ${users.join(', ')}`)
    const index = project.manifest.blocks.indexOf(op.id)
    return {
      project: {
        ...project,
        blocks: withoutKey(project.blocks, op.id),
        manifest: { ...project.manifest, blocks: without(project.manifest.blocks, index) },
      },
      inverse: { type: 'block.add', block, index },
    }
  },
  'block.set'(project: Project, op: Extract<Operation, { type: 'block.set' }>): Step {
    const block = project.blocks[op.id]
    if (block === undefined) return refusal('op.id', 'the project has no such block')
    if (op.root !== undefined && !isElementValue(op.root))
      return refusal('op.root', 'a block holds one element')
    let next: Block = block
    if (op.root !== undefined) next = { ...next, root: op.root }
    if (op.name !== undefined) next = { ...next, name: op.name }
    if (op.purpose !== undefined) next = withKey(next, 'purpose', op.purpose ?? undefined)
    return {
      project: { ...project, blocks: { ...project.blocks, [op.id]: next } },
      inverse: {
        type: 'block.set',
        id: op.id,
        ...(op.root === undefined ? {} : { root: block.root }),
        ...(op.name === undefined ? {} : { name: block.name }),
        ...(op.purpose === undefined ? {} : { purpose: block.purpose ?? null }),
      },
    }
  },
  'asset.add'(project: Project, op: Extract<Operation, { type: 'asset.add' }>): Step {
    const asset = op.asset
    if (
      typeof asset.id !== 'string' ||
      !(ASSET_KINDS as readonly string[]).includes(asset.kind) ||
      typeof asset.name !== 'string'
    ) {
      return refusal(
        'op.asset',
        'an asset has an id, a kind (font, icon or image), a name and a file',
      )
    }
    if (project.assets[asset.id] !== undefined)
      return refusal('op.asset.id', 'the project has this asset already')
    const bytes = fromBase64(op.data)
    if (bytes === null) return refusal('op.data', 'is the file’s bytes in base64')
    const size = sizeFault(asset.kind, bytes.length)
    if (size !== null) return refusal('op.data', size)
    return {
      project: {
        ...project,
        assets: { ...project.assets, [asset.id]: asset },
        files: { ...project.files, [asset.id]: bytes },
      },
      inverse: { type: 'asset.remove', id: asset.id },
    }
  },
  'asset.remove'(project: Project, op: Extract<Operation, { type: 'asset.remove' }>): Step {
    const asset = project.assets[op.id]
    const bytes = project.files[op.id]
    if (asset === undefined || bytes === undefined)
      return refusal('op.id', 'the project has no such asset')
    const users = [
      ...Object.values(project.screens)
        .filter((screen) => namedAssets(screen.root).includes(op.id))
        .map((screen) => `the screen \`${screen.id}\``),
      ...Object.values(project.blocks)
        .filter((block) => namedAssets(block.root).includes(op.id))
        .map((block) => `the block \`${block.id}\``),
    ]
    if (users.length > 0) return refusal('op.id', `the asset is still used by ${users.join(', ')}`)
    return {
      project: {
        ...project,
        assets: withoutKey(project.assets, op.id),
        files: withoutKey(project.files, op.id),
      },
      inverse: { type: 'asset.add', asset, data: toBase64(bytes) },
    }
  },
}

/* ---- the canvas and the comments ----------------------------------------- */

type CanvasList = 'frames' | 'groups' | 'arrows' | 'notes'

function canvasAdd<K extends CanvasList>(list: K, singular: string) {
  return (
    project: Project,
    item: Project['canvas'][K][number],
    index: number | undefined,
    given: string,
  ): Step => {
    if (!isRecord(item) || typeof item.id !== 'string')
      return refusal(`op.${given}`, `a ${singular} has an id`)
    const items = inserted(project.canvas[list] as unknown[], item, index)
    if (items === null) return refusal('op.index', `is past the end of the ${list}`)
    return {
      project: { ...project, canvas: { ...project.canvas, [list]: items } },
      inverse: { type: `${singular}.remove`, id: item.id } as Operation,
    }
  }
}

function canvasRemove<K extends CanvasList>(
  list: K,
  singular: string,
  users: (project: Project, id: string) => string[],
) {
  return (project: Project, id: string): Step => {
    const items = project.canvas[list] as { id: string }[]
    const index = items.findIndex((item) => item.id === id)
    const item = items[index]
    if (item === undefined) return refusal('op.id', `the canvas has no such ${singular}`)
    const using = users(project, id)
    if (using.length > 0)
      return refusal('op.id', `the ${singular} is still used by ${using.join(', ')}`)
    return {
      project: { ...project, canvas: { ...project.canvas, [list]: without(items, index) } },
      inverse: { type: `${singular}.add`, [singular]: item, index } as Operation,
    }
  }
}

/** A canvas item with fields changed, and the inverse that changes them back. */
function canvasSet<K extends CanvasList>(
  project: Project,
  list: K,
  id: string,
  changes: Record<string, unknown>,
  inverseOf: (before: Record<string, unknown>) => Operation,
): Step {
  const items = project.canvas[list] as unknown as Record<string, unknown>[]
  const index = items.findIndex((item) => item['id'] === id)
  const item = items[index]
  if (item === undefined) return refusal('op.id', 'the canvas has no such item')
  let next = item
  for (const [key, value] of Object.entries(changes)) next = withKey(next, key, value)
  return {
    project: { ...project, canvas: { ...project.canvas, [list]: replacedAt(items, index, next) } },
    inverse: inverseOf(item),
  }
}

const REQUIRED_FRAME_FIELDS: readonly string[] = ['screen', 'x', 'y', 'width', 'height']

const canvasStep = {
  'frame.add': (project: Project, op: Extract<Operation, { type: 'frame.add' }>) =>
    canvasAdd('frames', 'frame')(project, op.frame, op.index, 'frame'),
  'frame.remove': (project: Project, op: Extract<Operation, { type: 'frame.remove' }>) =>
    canvasRemove('frames', 'frame', (p, id) =>
      p.canvas.groups
        .filter((group) => group.frames.includes(id))
        .map((group) => `the group \`${group.id}\``),
    )(project, op.id),
  'frame.set'(project: Project, op: Extract<Operation, { type: 'frame.set' }>): Step {
    if (!(FRAME_FIELDS as readonly string[]).includes(op.field)) {
      return refusal('op.field', `a frame sets ${FRAME_FIELDS.join(', ')}`)
    }
    if (op.value === undefined && REQUIRED_FRAME_FIELDS.includes(op.field)) {
      return refusal('op.value', `a frame has its ${op.field}`)
    }
    return canvasSet(project, 'frames', op.id, { [op.field]: op.value }, (before) => ({
      type: 'frame.set',
      id: op.id,
      field: op.field,
      ...(before[op.field] === undefined ? {} : { value: before[op.field] }),
    }))
  },
  'group.add': (project: Project, op: Extract<Operation, { type: 'group.add' }>) =>
    canvasAdd('groups', 'group')(project, op.group, op.index, 'group'),
  'group.remove': (project: Project, op: Extract<Operation, { type: 'group.remove' }>) =>
    canvasRemove('groups', 'group', () => [])(project, op.id),
  'group.set': (project: Project, op: Extract<Operation, { type: 'group.set' }>) =>
    canvasSet(
      project,
      'groups',
      op.id,
      {
        ...(op.name === undefined ? {} : { name: op.name }),
        ...(op.frames === undefined ? {} : { frames: op.frames }),
      },
      (before) => ({
        type: 'group.set',
        id: op.id,
        ...(op.name === undefined ? {} : { name: before['name'] as string }),
        ...(op.frames === undefined ? {} : { frames: before['frames'] as string[] }),
      }),
    ),
  'arrow.add': (project: Project, op: Extract<Operation, { type: 'arrow.add' }>) =>
    !isRecord(op.arrow.from) || !isRecord(op.arrow.to)
      ? refusal('op.arrow', 'an arrow runs from an element of a screen to a screen')
      : canvasAdd('arrows', 'arrow')(project, op.arrow, op.index, 'arrow'),
  'arrow.remove': (project: Project, op: Extract<Operation, { type: 'arrow.remove' }>) =>
    canvasRemove('arrows', 'arrow', () => [])(project, op.id),
  'arrow.set': (project: Project, op: Extract<Operation, { type: 'arrow.set' }>) =>
    canvasSet(
      project,
      'arrows',
      op.id,
      {
        ...(op.from === undefined ? {} : { from: op.from }),
        ...(op.to === undefined ? {} : { to: op.to }),
      },
      (before) => ({
        type: 'arrow.set',
        id: op.id,
        ...(op.from === undefined ? {} : { from: before['from'] as Arrow['from'] }),
        ...(op.to === undefined ? {} : { to: before['to'] as Arrow['to'] }),
      }),
    ),
  'note.add': (project: Project, op: Extract<Operation, { type: 'note.add' }>) =>
    canvasAdd('notes', 'note')(project, op.note, op.index, 'note'),
  'note.remove': (project: Project, op: Extract<Operation, { type: 'note.remove' }>) =>
    canvasRemove('notes', 'note', (p, id) =>
      p.comments
        .filter((thread) => 'note' in thread.on && thread.on.note === id)
        .map((thread) => `the thread \`${thread.id}\``),
    )(project, op.id),
  'note.set'(project: Project, op: Extract<Operation, { type: 'note.set' }>): Step {
    if (!(NOTE_FIELDS as readonly string[]).includes(op.field)) {
      return refusal('op.field', `a note sets ${NOTE_FIELDS.join(', ')}`)
    }
    return canvasSet(project, 'notes', op.id, { [op.field]: op.value }, (before) => ({
      type: 'note.set',
      id: op.id,
      field: op.field,
      value: before[op.field],
    }))
  },
}

const commentStep = {
  'thread.add'(project: Project, op: Extract<Operation, { type: 'thread.add' }>): Step {
    const thread = op.thread
    if (typeof thread.id !== 'string' || !isRecord(thread.on) || !Array.isArray(thread.comments)) {
      return refusal('op.thread', 'a thread has an id, what it is on, and its comments')
    }
    const comments = inserted(project.comments, thread, op.index)
    if (comments === null) return refusal('op.index', 'is past the end of the threads')
    return {
      project: { ...project, comments },
      inverse: { type: 'thread.remove', id: thread.id },
    }
  },
  'thread.remove'(project: Project, op: Extract<Operation, { type: 'thread.remove' }>): Step {
    const index = project.comments.findIndex((thread) => thread.id === op.id)
    const thread = project.comments[index]
    if (thread === undefined) return refusal('op.id', 'the project has no such thread')
    return {
      project: { ...project, comments: without(project.comments, index) },
      inverse: { type: 'thread.add', thread, index },
    }
  },
  'thread.resolve'(project: Project, op: Extract<Operation, { type: 'thread.resolve' }>): Step {
    const index = project.comments.findIndex((thread) => thread.id === op.id)
    const thread = project.comments[index]
    if (thread === undefined) return refusal('op.id', 'the project has no such thread')
    return {
      project: {
        ...project,
        comments: replacedAt(project.comments, index, { ...thread, resolved: op.resolved }),
      },
      inverse: { type: 'thread.resolve', id: op.id, resolved: thread.resolved },
    }
  },
  'comment.add'(project: Project, op: Extract<Operation, { type: 'comment.add' }>): Step {
    const index = project.comments.findIndex((thread) => thread.id === op.thread)
    const thread = project.comments[index]
    if (thread === undefined) return refusal('op.thread', 'the project has no such thread')
    const comment = op.comment
    if (typeof comment.id !== 'string' || typeof comment.at !== 'string') {
      return refusal('op.comment', 'a comment has an id, an author, a time and text')
    }
    const comments = inserted(thread.comments, comment, op.index)
    if (comments === null) return refusal('op.index', 'is past the end of the thread')
    return {
      project: {
        ...project,
        comments: replacedAt(project.comments, index, { ...thread, comments }),
      },
      inverse: { type: 'comment.remove', thread: op.thread, id: comment.id },
    }
  },
  'comment.remove'(project: Project, op: Extract<Operation, { type: 'comment.remove' }>): Step {
    const index = project.comments.findIndex((thread) => thread.id === op.thread)
    const thread = project.comments[index]
    if (thread === undefined) return refusal('op.thread', 'the project has no such thread')
    const position = thread.comments.findIndex((comment) => comment.id === op.id)
    const comment = thread.comments[position]
    if (comment === undefined) return refusal('op.id', 'the thread has no such comment')
    return {
      project: {
        ...project,
        comments: replacedAt(project.comments, index, {
          ...thread,
          comments: without(thread.comments, position),
        }),
      },
      inverse: { type: 'comment.add', thread: op.thread, comment, index: position },
    }
  },
}

/** Each operation's change, by type. */
const STEPS: {
  [T in OperationType]: (
    project: Project,
    op: Extract<Operation, { type: T }>,
    ctx: OpContext,
  ) => Step
} = {
  ...projectStep,
  ...screenStep,
  ...elementStep,
  ...stateStep,
  ...themeStep,
  ...blockStep,
  ...canvasStep,
  ...commentStep,
}

/* -------------------------------------------------------------------------- */
/* Helpers that build operations                                              */
/* -------------------------------------------------------------------------- */

export type Built = { ok: true; ops: Operation[] } | { ok: false; faults: OperationFault[] }

/** A tree with every id replaced by a fresh one, and the map from each old id to its new one. */
export function freshIds<T>(
  value: T,
  make: (kind: IdKind) => string,
  map = new Map<string, string>(),
): { value: T; ids: Map<string, string> } {
  const walk = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(walk)
    if (!isRecord(item)) return item
    const next: Record<string, unknown> = {}
    for (const [key, field] of Object.entries(item)) {
      if (key === 'id' && isNode(item) && typeof field === 'string') {
        const fresh = make('element')
        map.set(field, fresh)
        next[key] = fresh
      } else next[key] = walk(field)
    }
    return next
  }
  return { value: walk(value) as T, ids: map }
}

/** A screen name the project does not have yet: the name, then the name with a number. */
function freeName(project: Project, name: string): string {
  const taken = new Set(Object.values(project.screens).map((screen) => kebab(screen.name)))
  if (!taken.has(kebab(name))) return name
  for (let n = 2; ; n += 1) if (!taken.has(kebab(`${name}${n}`))) return `${name}${n}`
}

const pascal = (name: string) =>
  name
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join('')

/**
 * The operations that add a copy of a screen: the screen with fresh ids for itself, its states
 * and its elements, under a free name, after the original in the project's order; and a frame for
 * it beside the original's frames, when the original has one.
 */
export function duplicateScreen(
  project: Project,
  id: string,
  ctx: Pick<OpContext, 'newId'>,
  changes: { name?: string; theme?: Pairing } = {},
): Built {
  const screen = project.screens[id]
  if (screen === undefined)
    return { ok: false, faults: refusal('id', 'the project has no such screen') }
  const make = ctx.newId ?? newId
  const states = new Map<string, string>()
  const copiedStates = screen.states?.map((state) => {
    const fresh = make('state')
    states.set(state.id, fresh)
    return { ...state, id: fresh }
  })
  const { value: root } = freshIds(screen.root, make)
  const remapStates = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(remapStates)
    if (!isRecord(value)) return value
    const next: Record<string, unknown> = {}
    for (const [key, field] of Object.entries(value)) {
      next[key] =
        key === 'states' && isElementValue(value) && Array.isArray(field)
          ? field.map((state) => states.get(state as string) ?? state)
          : remapStates(field)
    }
    return next
  }
  const copy: Screen = {
    ...screen,
    id: make('screen'),
    name: freeName(project, changes.name ?? `${screen.name}Copy`),
    ...(changes.theme === undefined ? {} : { theme: changes.theme }),
    ...(copiedStates === undefined ? {} : { states: copiedStates }),
    root: remapStates(root) as ScreenElement,
  }
  const ops: Operation[] = [
    { type: 'screen.add', screen: copy, index: project.manifest.screens.indexOf(id) + 1 },
  ]
  const frames = project.canvas.frames.filter((frame) => frame.screen === id)
  const first = frames[0]
  if (first !== undefined) {
    const right = Math.max(...frames.map((frame) => frame.x + frame.width))
    const { state, ...rest } = first
    const mapped = state === undefined ? undefined : states.get(state)
    ops.push({
      type: 'frame.add',
      frame: {
        ...rest,
        id: make('frame'),
        screen: copy.id,
        x: right + 80,
        ...(mapped === undefined ? {} : { state: mapped }),
      },
    })
  }
  return { ok: true, ops }
}

/** The operations that add a copy of a screen that wears another pairing, named after its system. */
export function cloneToSystem(
  project: Project,
  id: string,
  pairing: Pairing,
  ctx: Pick<OpContext, 'newId'>,
): Built {
  const screen = project.screens[id]
  if (screen === undefined)
    return { ok: false, faults: refusal('id', 'the project has no such screen') }
  if (
    project.systems[pairing.system] === undefined ||
    project.palettes[pairing.palette] === undefined
  ) {
    return { ok: false, faults: refusal('pairing', 'the project has no such system or palette') }
  }
  return duplicateScreen(project, id, ctx, {
    name: `${screen.name}${pascal(pairing.system)}`,
    theme: pairing,
  })
}

/**
 * The operations that remove a screen and everything that points at it: the arrows that start or
 * end on it, the threads on it, its frames, and those frames from their groups.
 */
export function removeScreen(project: Project, id: string): Built {
  if (project.screens[id] === undefined)
    return { ok: false, faults: refusal('id', 'the project has no such screen') }
  const frames = new Set(
    project.canvas.frames.filter((frame) => frame.screen === id).map((frame) => frame.id),
  )
  const ops: Operation[] = []
  for (const group of project.canvas.groups) {
    if (group.frames.some((frame) => frames.has(frame))) {
      ops.push({
        type: 'group.set',
        id: group.id,
        frames: group.frames.filter((frame) => !frames.has(frame)),
      })
    }
  }
  for (const arrow of project.canvas.arrows) {
    if (arrow.from.screen === id || arrow.to.screen === id)
      ops.push({ type: 'arrow.remove', id: arrow.id })
  }
  for (const thread of project.comments) {
    if (!('note' in thread.on) && thread.on.screen === id)
      ops.push({ type: 'thread.remove', id: thread.id })
  }
  for (const frame of frames) ops.push({ type: 'frame.remove', id: frame })
  ops.push({ type: 'screen.remove', id })
  return { ok: true, ops }
}

/**
 * The operations that remove an element and the arrows that start on it or on anything it holds.
 * Threads on it are kept, and lose their place.
 */
export function removeElement(project: Project, screen: string, id: string): Built {
  const held = project.screens[screen]
  const place = held === undefined ? undefined : placeOf(held.root, id)
  if (place === undefined)
    return { ok: false, faults: refusal('id', 'the screen holds no such element') }
  const gone = new Set(idsIn(place.node))
  const ops: Operation[] = project.canvas.arrows
    .filter((arrow) => arrow.from.screen === screen && gone.has(arrow.from.element))
    .map((arrow) => ({ type: 'arrow.remove', id: arrow.id }))
  ops.push({ type: 'element.remove', screen, id })
  return { ok: true, ops }
}

/* ---- a new element -------------------------------------------------------- */

/** One literal from a printed union (`"solid"`, `4`, `true`, `null`), or `undefined`. */
function literalOf(branch: string): string | number | boolean | null | undefined {
  const trimmed = branch.trim()
  if (/^"[^"]*"$/.test(trimmed)) return trimmed.slice(1, -1)
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed)
  if (trimmed === 'true') return true
  if (trimmed === 'false') return false
  if (trimmed === 'null') return null
  return undefined
}

/** A readable first value for a required string, chosen by the prop's name. */
function stringSeed(name: string, member: string): string {
  if (/label|title|name/i.test(name)) return member
  if (/description|purpose/i.test(name)) return 'A short description.'
  if (/placeholder/i.test(name)) return 'Type here…'
  return 'Text'
}

/**
 * A first value for a required prop, or a sentence that says why none can be written: a handler
 * or data shaped for code.
 */
export function seedFor(
  prop: { name: string; type: string },
  member: string,
  registry: ProjectRegistry,
  make: (kind: IdKind) => string,
): { value: ScreenValue } | { fault: string } {
  const type = prop.type.replace(/\s*\|\s*undefined\s*$/, '').trim()
  if (type.includes('=>'))
    return { fault: `requires a handler (\`${prop.name}\`) a design cannot say` }
  if (type === 'string') return { value: stringSeed(prop.name, member) }
  if (type === 'number') return { value: 0 }
  if (type === 'boolean') return { value: false }
  if (type === 'number[]' || type === 'readonly number[]') return { value: [3, 5, 4, 8, 6, 7] }
  if (/\bReact(Node|Element)\b/.test(type)) {
    return {
      value: { id: make('element'), component: 'Text', children: ['Content'] } as ScreenValue,
    }
  }
  const branches = type.split('|').map(literalOf)
  if (branches.every((branch) => branch !== undefined)) {
    const roles = new Set(registry.icons.roles.map((role) => role.name))
    const strings = branches.filter((branch): branch is string => typeof branch === 'string')
    if (strings.length > 20 && strings.every((branch) => roles.has(branch)))
      return { value: 'confirm' }
    if (branches.length === 2 && branches.includes(true) && branches.includes(false))
      return { value: false }
    return { value: (branches.find((branch) => branch !== null) ?? null) as ScreenValue }
  }
  return { fault: `requires \`${prop.name}\`, which needs data shaped for code` }
}

/**
 * A new element of a member or a compound part, with its id and a first value for every prop it
 * requires, and a line of text when it requires children, so it is lawful from the moment it is
 * put in. A member that requires a handler or data shaped for code is refused with the reason:
 * a design document cannot say either.
 */
export function newElement(
  member: string,
  registry: ProjectRegistry,
  ctx: Pick<OpContext, 'newId'> = {},
): { ok: true; element: ScreenElement } | { ok: false; faults: OperationFault[] } {
  const make = ctx.newId ?? newId
  const [owner, part] = member.split('.') as [string, string | undefined]
  const component = registry.components.find((candidate) => candidate.name === owner)
  const primitive = registry.exceptions.primitives.find((candidate) => candidate.name === owner)
  const props =
    part === undefined
      ? (component?.props ?? primitive?.props)
      : component?.parts.find((candidate) => candidate.name === part)?.props
  if (props === undefined) {
    return { ok: false, faults: refusal('member', `the vocabulary has no member \`${member}\``) }
  }
  const values: Record<string, ScreenValue> = {}
  const faults: OperationFault[] = []
  for (const prop of props) {
    if (prop.optional || prop.name === 'children' || prop.name.includes('.')) continue
    const seed = seedFor(prop, member, registry, make)
    if ('fault' in seed) faults.push({ path: `props.${prop.name}`, message: seed.fault })
    else values[prop.name] = seed.value
  }
  if (faults.length > 0) return { ok: false, faults }
  const children = props.find((prop) => prop.name === 'children')
  return {
    ok: true,
    element: {
      id: make('element'),
      component: member,
      ...(Object.keys(values).length > 0 ? { props: values } : {}),
      ...(children !== undefined && !children.optional ? { children: [member] } : {}),
    },
  }
}
