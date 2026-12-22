/**
 * The history of a project: the undo and redo stacks of an open session, and the log a project
 * keeps in its `history/` folder.
 *
 * An entry is one step of undo: the group of operations a change applied and the group that
 * undoes it. A continued edit, such as typing in one field or dragging one frame, commits under a
 * tag, and each commit with the tag of the step before merges into that step, so one undo takes
 * the whole edit back.
 *
 * The log is the record of every group applied to the project, in order, each with a sequence
 * number from 1. A snapshot of the whole project is kept every so many entries, and the project
 * after any entry is the snapshot before it with the entries since applied again. A named version
 * points at a snapshot. Compaction keeps the log under a size by dropping its oldest snapshot and
 * the entries up to the next one, and keeps every snapshot a version points at.
 *
 * `restore` turns any project into another by operations, so going back to a version is one more
 * step of history that can itself be undone.
 */

import { fromBase64, toBase64 } from './base64'
import { newId } from './ids'
import type { Block, Project, Screen } from './model'
import { applyAll, type Built, type OpContext, type Operation, type OperationFault } from './ops'
import { equal, isRecord, places, type Place } from './places'
import { isElementValue, namedAssets, placedBlocks } from './tree'

/* -------------------------------------------------------------------------- */
/* Undo and redo                                                              */
/* -------------------------------------------------------------------------- */

/** How many steps of undo a session keeps when it names no other number. */
export const HISTORY_LIMIT = 100

/** One step of undo: what a change applied and what takes it back. */
export interface HistoryEntry {
  /** A lasting id, `hst_` and eight characters; a merged step keeps the id of its first commit. */
  id: string
  /** When the step was committed, as an ISO 8601 time. */
  at: string
  /** What the step did, in words a person reads in a list of steps. */
  label: string
  ops: Operation[]
  /** The group that undoes `ops`, applied in order. */
  inverse: Operation[]
  /** The continued edit the step belongs to; a commit with the same tag merges into it. */
  tag?: string
}

/** The undo and redo stacks of one session. */
export interface History {
  /** The steps that undo takes back, the latest last. */
  past: HistoryEntry[]
  /** The steps that redo applies again, the next first. */
  future: HistoryEntry[]
  /** The tag of the last commit, while the edit it names may continue. Undo and redo end it. */
  tag?: string
  /** The most steps `past` keeps; the oldest go first. */
  limit: number
}

/** An empty history that keeps at most `limit` steps of undo. */
export function createHistory(limit = HISTORY_LIMIT): History {
  return { past: [], future: [], limit }
}

/** What a caller says about a step it commits. */
export interface StepDetails {
  label: string
  tag?: string
  /** The time of the step; now when left out. */
  at?: string
  /** The step's id; a fresh one when left out. */
  id?: string
}

/** A history entry for a group of operations and its inverse. */
export function historyEntry(
  ops: Operation[],
  inverse: Operation[],
  details: StepDetails,
): HistoryEntry {
  return {
    id: details.id ?? newId('history'),
    at: details.at ?? new Date().toISOString(),
    label: details.label,
    ops,
    inverse,
    ...(details.tag === undefined ? {} : { tag: details.tag }),
  }
}

/**
 * The key of an operation that sets one value to another, whatever it was: two such operations
 * with the same key, one after the other, do what the second alone does. Other operations have
 * no key.
 */
function setterKey(op: Operation): string | undefined {
  switch (op.type) {
    case 'project.rename':
    case 'project.setMain':
      return op.type
    case 'screen.set':
      return `${op.type} ${op.id} ${op.field}`
    case 'element.setProp':
      return `${op.type} ${op.screen} ${op.id} ${op.name}`
    case 'element.setText':
      return op.insert === true || op.text === null
        ? undefined
        : `${op.type} ${op.screen} ${op.id} ${op.index}`
    case 'element.setChildren':
    case 'element.setException':
    case 'element.setStates':
      return `${op.type} ${op.screen} ${op.id}`
    case 'system.set':
    case 'palette.set':
      return `${op.type} ${op.name} ${JSON.stringify(op.path)}`
    case 'frame.set':
    case 'note.set':
      return `${op.type} ${op.id} ${op.field}`
    default:
      return undefined
  }
}

/** Whether a group only sets the values another group set, each in the same order. */
function setsTheSame(before: readonly Operation[], after: readonly Operation[]): boolean {
  if (before.length !== after.length || before.length === 0) return false
  return before.every((op, index) => {
    const key = setterKey(op)
    return key !== undefined && key === setterKey(after[index] as Operation)
  })
}

/**
 * The history with a step committed: on top of the past, with the future cleared. A step whose
 * tag is the tag of the last commit merges into the last step instead, so a continued edit is one
 * step of undo. When the merged groups only set the same values, the step keeps the latest
 * values and the first inverse; otherwise it keeps both groups, in order.
 */
export function commit(history: History, entry: HistoryEntry): History {
  const last = history.past.at(-1)
  if (entry.tag !== undefined && history.tag === entry.tag && last !== undefined) {
    const merged: HistoryEntry = setsTheSame(last.ops, entry.ops)
      ? { ...last, at: entry.at, label: entry.label, ops: entry.ops }
      : {
          ...last,
          at: entry.at,
          label: entry.label,
          ops: [...last.ops, ...entry.ops],
          inverse: [...entry.inverse, ...last.inverse],
        }
    return { ...history, past: [...history.past.slice(0, -1), merged], future: [], tag: entry.tag }
  }
  const past = [...history.past, entry]
  const { tag: _ended, ...rest } = history
  return {
    ...rest,
    past: past.length > history.limit ? past.slice(past.length - history.limit) : past,
    future: [],
    ...(entry.tag === undefined ? {} : { tag: entry.tag }),
  }
}

export type HistoryResult =
  | { ok: true; project: Project; history: History; entry: HistoryEntry }
  | { ok: false; project: Project; history: History; faults: OperationFault[] }

/**
 * Applies a group of operations and commits it as one step. On refusal the project and the
 * history come back as they were, with the faults.
 */
export function perform(
  project: Project,
  history: History,
  ops: Operation[],
  details: StepDetails,
  ctx: OpContext,
): HistoryResult {
  const result = applyAll(project, ops, ctx)
  if (!result.ok) return { ok: false, project, history, faults: result.faults }
  const entry = historyEntry(ops, result.inverse, details)
  const next = commit(history, entry)
  return {
    ok: true,
    project: result.project,
    history: next,
    entry: next.past.at(-1) as HistoryEntry,
  }
}

const nothingTo = (what: string): OperationFault[] => [
  { path: 'history', message: `there is nothing to ${what}` },
]

/**
 * Takes the last step back: applies its inverse and moves it to the future. The entry returned is
 * the step as the log records it: the inverse applied, under a label that says it was undone.
 */
export function undo(project: Project, history: History, ctx: OpContext): HistoryResult {
  const last = history.past.at(-1)
  if (last === undefined) return { ok: false, project, history, faults: nothingTo('undo') }
  const result = applyAll(project, last.inverse, ctx)
  if (!result.ok) return { ok: false, project, history, faults: result.faults }
  const { tag: _ended, ...rest } = history
  return {
    ok: true,
    project: result.project,
    history: { ...rest, past: history.past.slice(0, -1), future: [last, ...history.future] },
    entry: historyEntry(last.inverse, last.ops, { label: `Undo ${last.label}` }),
  }
}

/** Applies the next undone step again and moves it back to the past. */
export function redo(project: Project, history: History, ctx: OpContext): HistoryResult {
  const next = history.future[0]
  if (next === undefined) return { ok: false, project, history, faults: nothingTo('redo') }
  const result = applyAll(project, next.ops, ctx)
  if (!result.ok) return { ok: false, project, history, faults: result.faults }
  const { tag: _ended, ...rest } = history
  return {
    ok: true,
    project: result.project,
    history: { ...rest, past: [...history.past, next], future: history.future.slice(1) },
    entry: historyEntry(next.ops, next.inverse, { label: `Redo ${next.label}` }),
  }
}

/* -------------------------------------------------------------------------- */
/* The log                                                                    */
/* -------------------------------------------------------------------------- */

/** The format of every file the log writes. */
export const LOG_FORMAT = 'polymorph-history/1'

/** A logged step: a history entry and its place in the log, from 1. */
export interface LogEntry extends HistoryEntry {
  seq: number
}

/** The whole project after the entry `seq`; `seq` 0 is the project when the log began. */
export interface Snapshot {
  seq: number
  project: Project
}

/** A named version: a snapshot a person named, kept through every compaction. */
export interface Version {
  id: string
  name: string
  at: string
  /** The `seq` of the snapshot the version names. */
  snapshot: number
}

/** The log of a project, as `history/` holds it. */
export interface Log {
  /** Every entry from the oldest snapshot the entries continue from to the latest, in order. */
  entries: LogEntry[]
  /** Every kept snapshot, in order of `seq`. */
  snapshots: Snapshot[]
  versions: Version[]
}

export interface LogOptions {
  /** A snapshot is kept after every entry whose `seq` is a multiple of this. */
  snapshotEvery?: number
  /** How many entries one file of `history/log/` holds. */
  chunk?: number
  /** The most characters the written log may hold before compaction drops its oldest part. */
  sizeLimit?: number
}

const DEFAULTS: Required<LogOptions> = {
  snapshotEvery: 50,
  chunk: 100,
  sizeLimit: 20_000_000,
}

/** A log that begins at this project. */
export function startLog(project: Project): Log {
  return { entries: [], snapshots: [{ seq: 0, project }], versions: [] }
}

/** The `seq` of the latest step the log holds. */
export function head(log: Log): number {
  return Math.max(log.entries.at(-1)?.seq ?? 0, log.snapshots.at(-1)?.seq ?? 0)
}

/** The `seq` of the snapshot the entries continue from. */
function base(log: Log): number {
  const first = log.entries[0]
  return first === undefined ? head(log) : first.seq - 1
}

const pinned = (log: Log, seq: number) => log.versions.some((version) => version.snapshot === seq)

/**
 * The log with a step recorded, given the project after the step. A step that has the id of the
 * last entry is that entry continued (a commit merged into it) and replaces it, with its snapshot
 * when it has one, unless a version names that snapshot. A snapshot is kept every
 * `snapshotEvery` entries, and the log is compacted to `sizeLimit` when one is.
 */
export function record(
  log: Log,
  entry: HistoryEntry,
  after: Project,
  options: LogOptions = {},
): Log {
  const { snapshotEvery, sizeLimit } = { ...DEFAULTS, ...options }
  const last = log.entries.at(-1)
  if (last !== undefined && last.id === entry.id && !pinned(log, last.seq)) {
    return {
      ...log,
      entries: [...log.entries.slice(0, -1), { ...entry, seq: last.seq }],
      snapshots: log.snapshots.map((snapshot) =>
        snapshot.seq === last.seq ? { seq: last.seq, project: after } : snapshot,
      ),
    }
  }
  const seq = head(log) + 1
  const next: Log = { ...log, entries: [...log.entries, { ...entry, seq }] }
  if (seq % snapshotEvery !== 0) return next
  return compact({ ...next, snapshots: [...next.snapshots, { seq, project: after }] }, sizeLimit)
}

/**
 * The log with a version named: a snapshot of the project at the head of the log, which every
 * compaction keeps.
 */
export function nameVersion(
  log: Log,
  name: string,
  project: Project,
  details: { id?: string; at?: string } = {},
): { log: Log; version: Version } {
  const seq = head(log)
  const version: Version = {
    id: details.id ?? newId('version'),
    name,
    at: details.at ?? new Date().toISOString(),
    snapshot: seq,
  }
  const snapshots = log.snapshots.some((snapshot) => snapshot.seq === seq)
    ? log.snapshots
    : [...log.snapshots, { seq, project }]
  return { log: { ...log, snapshots, versions: [...log.versions, version] }, version }
}

/** The log without a version; its snapshot goes at the next compaction unless another needs it. */
export function forgetVersion(log: Log, id: string): Log {
  return { ...log, versions: log.versions.filter((version) => version.id !== id) }
}

/** The characters one entry or snapshot takes in the written log. */
const sizes = new WeakMap<object, number>()
function sizeOf(item: LogEntry | Snapshot): number {
  const known = sizes.get(item)
  if (known !== undefined) return known
  const size =
    'project' in item
      ? JSON.stringify(writtenProject(item.project)).length
      : JSON.stringify(item).length
  sizes.set(item, size)
  return size
}

/** The characters the whole log takes when written. */
export function logSize(log: Log): number {
  return (
    log.entries.reduce((sum, entry) => sum + sizeOf(entry), 0) +
    log.snapshots.reduce((sum, snapshot) => sum + sizeOf(snapshot), 0)
  )
}

/**
 * The log under a size: while it is larger, the snapshot the entries continue from moves to the
 * next kept snapshot, and the entries up to it go. A snapshot older than the new start goes too,
 * unless a version names it. The latest snapshot always stays, so a log over its size after
 * every compaction keeps the entries since then.
 */
export function compact(log: Log, sizeLimit = DEFAULTS.sizeLimit): Log {
  let current = log
  while (logSize(current) > sizeLimit) {
    const start = base(current)
    const next = current.snapshots.find((snapshot) => snapshot.seq > start)
    if (next === undefined) break
    current = {
      ...current,
      entries: current.entries.filter((entry) => entry.seq > next.seq),
      snapshots: current.snapshots.filter(
        (snapshot) => snapshot.seq >= next.seq || pinned(current, snapshot.seq),
      ),
    }
  }
  return current
}

export type ProjectAtResult =
  { ok: true; project: Project } | { ok: false; faults: OperationFault[] }

/**
 * The project after the entry `seq`: the latest snapshot at or before it, with the entries since
 * applied again. A step the log no longer holds, because compaction dropped it, is refused.
 */
export function projectAt(log: Log, seq: number, ctx: OpContext): ProjectAtResult {
  const exact = log.snapshots.find((snapshot) => snapshot.seq === seq)
  if (exact !== undefined) return { ok: true, project: exact.project }
  const from = [...log.snapshots].reverse().find((snapshot) => snapshot.seq < seq)
  if (seq > head(log) || from === undefined || from.seq < base(log)) {
    return {
      ok: false,
      faults: [{ path: 'seq', message: `the log no longer holds the project after step ${seq}` }],
    }
  }
  const ops = log.entries
    .filter((entry) => entry.seq > from.seq && entry.seq <= seq)
    .flatMap((entry) => entry.ops)
  const result = applyAll(from.project, ops, ctx)
  return result.ok ? { ok: true, project: result.project } : { ok: false, faults: result.faults }
}

/* ---- writing and reading `history/` ---------------------------------------- */

/** A project as JSON holds it: each file's bytes in base64. */
function writtenProject(project: Project): unknown {
  return {
    ...project,
    files: Object.fromEntries(
      Object.entries(project.files).map(([id, bytes]) => [id, toBase64(bytes)]),
    ),
  }
}

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`

/** The file that keeps `history/` out of git; a team that wants its history in git deletes it. */
export const HISTORY_IGNORE = { path: 'history/.gitignore', contents: '*\n' } as const

/**
 * The files of `history/`, by path: `.gitignore` (`*`, so the folder stays out of git),
 * `versions.json`, the entries in chunks at `log/<n>.json`, where `n` is the first `seq` the chunk
 * holds room for, and each snapshot at `snapshots/<seq>.json`. A chunk's name depends only on the
 * entries it holds room for, so recording a step rewrites one chunk.
 */
export function toLog(log: Log, options: Pick<LogOptions, 'chunk'> = {}): Map<string, string> {
  const { chunk } = { ...DEFAULTS, ...options }
  const files = new Map<string, string>()
  files.set(HISTORY_IGNORE.path, HISTORY_IGNORE.contents)
  files.set('history/versions.json', json({ format: LOG_FORMAT, versions: log.versions }))
  const chunks = new Map<number, LogEntry[]>()
  for (const entry of log.entries) {
    const from = Math.floor((entry.seq - 1) / chunk) * chunk + 1
    chunks.set(from, [...(chunks.get(from) ?? []), entry])
  }
  for (const [from, entries] of chunks) {
    files.set(`history/log/${from}.json`, json({ format: LOG_FORMAT, from, entries }))
  }
  for (const snapshot of log.snapshots) {
    files.set(
      `history/snapshots/${snapshot.seq}.json`,
      json({ format: LOG_FORMAT, seq: snapshot.seq, project: writtenProject(snapshot.project) }),
    )
  }
  return files
}

export type FromLogResult = { ok: true; log: Log } | { ok: false; faults: OperationFault[] }

/**
 * The log `toLog` wrote, read back from the files of `history/`. A file in another format, an
 * entry out of order, a version that names a missing snapshot, or entries that do not continue
 * from a snapshot is refused, naming the file. Files outside `history/` are ignored. An empty
 * folder has no log, and is refused too.
 */
export function fromLog(
  files: ReadonlyMap<string, string> | Record<string, string>,
): FromLogResult {
  const all = files instanceof Map ? [...files] : Object.entries(files)
  const faults: OperationFault[] = []
  const read = (path: string, text: string): Record<string, unknown> | undefined => {
    let value: unknown
    try {
      value = JSON.parse(text)
    } catch {
      faults.push({ path, message: 'is not JSON' })
      return undefined
    }
    if (!isRecord(value) || value['format'] !== LOG_FORMAT) {
      faults.push({ path, message: `is not a \`${LOG_FORMAT}\` file` })
      return undefined
    }
    return value
  }
  const entries: LogEntry[] = []
  const snapshots: Snapshot[] = []
  let versions: Version[] = []
  for (const [path, text] of all) {
    if (path === 'history/versions.json') {
      const file = read(path, text)
      if (file !== undefined) {
        if (Array.isArray(file['versions'])) versions = file['versions'] as Version[]
        else faults.push({ path, message: 'lists the versions under `versions`' })
      }
    } else if (/^history\/log\/\d+\.json$/.test(path)) {
      const file = read(path, text)
      if (file !== undefined) {
        if (Array.isArray(file['entries'])) entries.push(...(file['entries'] as LogEntry[]))
        else faults.push({ path, message: 'lists its entries under `entries`' })
      }
    } else if (/^history\/snapshots\/\d+\.json$/.test(path)) {
      const file = read(path, text)
      if (file === undefined) continue
      const project = readProject(file['project'])
      if (typeof file['seq'] !== 'number' || project === undefined) {
        faults.push({ path, message: 'holds a `seq` and the whole project' })
      } else snapshots.push({ seq: file['seq'], project })
    }
  }
  entries.sort((a, b) => a.seq - b.seq)
  snapshots.sort((a, b) => a.seq - b.seq)
  if (snapshots.length === 0 && faults.length === 0) {
    faults.push({ path: 'history/snapshots', message: 'a log holds at least one snapshot' })
  }
  entries.forEach((entry, index) => {
    if (index > 0 && entry.seq !== (entries[index - 1] as LogEntry).seq + 1) {
      faults.push({ path: 'history/log', message: `the entry before step ${entry.seq} is missing` })
    }
  })
  const first = entries[0]
  if (first !== undefined && !snapshots.some((snapshot) => snapshot.seq === first.seq - 1)) {
    faults.push({
      path: 'history/log',
      message: `the entries begin at step ${first.seq}, and no snapshot holds step ${first.seq - 1}`,
    })
  }
  for (const version of versions) {
    if (!snapshots.some((snapshot) => snapshot.seq === version.snapshot)) {
      faults.push({
        path: 'history/versions.json',
        message: `the version \`${version.name}\` names step ${version.snapshot}, which no snapshot holds`,
      })
    }
  }
  return faults.length > 0
    ? { ok: false, faults }
    : { ok: true, log: { entries, snapshots, versions } }
}

function readProject(value: unknown): Project | undefined {
  if (!isRecord(value) || !isRecord(value['files'])) return undefined
  const files: Record<string, Uint8Array> = {}
  for (const [id, text] of Object.entries(value['files'])) {
    const bytes = typeof text === 'string' ? fromBase64(text) : null
    if (bytes === null) return undefined
    files[id] = bytes
  }
  return { ...(value as unknown as Project), files }
}

/* -------------------------------------------------------------------------- */
/* Restoring                                                                  */
/* -------------------------------------------------------------------------- */

/** A screen or a block: something that holds an element tree. */
type Holder = { kind: 'screen'; id: string } | { kind: 'block'; id: string }
const holderKey = (holder: Holder) => `${holder.kind} ${holder.id}`

/** The ids a screen or a block holds besides its own: its states' and its nodes'. */
function heldIds(holder: Screen | Block): string[] {
  const states = 'states' in holder && Array.isArray(holder.states) ? holder.states : []
  const nodes = isElementValue(holder.root) ? places(holder.root) : []
  return [
    ...states.map((state) => state.id),
    ...nodes.map((place: Place) => place.node.id as string),
  ]
}

/** Names in an order where each comes after every name it points at, by `refersTo`. */
function removalOrder(names: string[], refersTo: (name: string) => string[]): string[] {
  const left = new Set(names)
  const order: string[] = []
  while (left.size > 0) {
    const next =
      [...left].find(
        (name) => ![...left].some((other) => other !== name && refersTo(other).includes(name)),
      ) ?? ([...left][0] as string)
    order.push(next)
    left.delete(next)
  }
  return order
}

/**
 * The group of operations that turns one project into another: equal to `target` in everything
 * an operation can set, which is all but the manifest's `format` and `polymorph`. The group is
 * checked by applying it, and a group that would not apply or not arrive at `target` is refused.
 *
 * The order keeps every operation lawful on its own: the canvas lists and the comment threads
 * that differ are cleared first and added back last, in the target's order; systems, palettes,
 * assets and blocks the target adds come before the screens that use them; what the target drops
 * is removed after nothing uses it. A screen or block whose new tree holds an id another one still
 * holds waits for that one; when two wait for each other, one is first emptied to a placeholder
 * root.
 */
export function restore(project: Project, target: Project, ctx: OpContext): Built {
  const make = ctx.newId ?? newId
  const ops: Operation[] = []
  const canvas = project.canvas
  const goal = target.canvas

  // The canvas lists and the threads that differ, and those that point into one that is cleared.
  const clearFrames = !equal(canvas.frames, goal.frames)
  const clearNotes = !equal(canvas.notes, goal.notes)
  const clearGroups = clearFrames || !equal(canvas.groups, goal.groups)
  const clearArrows = !equal(canvas.arrows, goal.arrows)
  const clearThreads = clearNotes || !equal(project.comments, target.comments)
  if (clearThreads)
    for (const thread of project.comments) ops.push({ type: 'thread.remove', id: thread.id })
  if (clearArrows)
    for (const arrow of canvas.arrows) ops.push({ type: 'arrow.remove', id: arrow.id })
  if (clearGroups)
    for (const group of canvas.groups) ops.push({ type: 'group.remove', id: group.id })
  if (clearFrames)
    for (const frame of canvas.frames) ops.push({ type: 'frame.remove', id: frame.id })
  if (clearNotes) for (const note of canvas.notes) ops.push({ type: 'note.remove', id: note.id })

  for (const id of project.manifest.screens) {
    if (target.screens[id] === undefined) ops.push({ type: 'screen.remove', id })
  }

  for (const document of ['palette', 'system'] as const) {
    const now = document === 'palette' ? project.palettes : project.systems
    const then = document === 'palette' ? target.palettes : target.systems
    for (const [name, value] of Object.entries(then)) {
      if (now[name] === undefined) {
        ops.push({ type: `${document}.add`, [document]: value } as unknown as Operation)
      } else if (!equal(now[name], value)) {
        ops.push({ type: `${document}.set`, name, path: [], value } as Operation)
      }
    }
  }

  // An asset that changed under the same id is removed and added again, so whatever uses it is
  // emptied first and written again with the rest.
  const changedAssets = Object.keys(target.assets).filter(
    (id) =>
      project.assets[id] !== undefined &&
      (!equal(project.assets[id], target.assets[id]) ||
        !equal(project.files[id], target.files[id])),
  )
  const usesChanged = (holder: Screen | Block) =>
    namedAssets(holder.root).some((id) => changedAssets.includes(id))

  // The screens and blocks to write, and every id each holds now.
  const pending = new Map<string, { holder: Holder; next: Screen | Block; exists: boolean }>()
  for (const id of target.manifest.screens) {
    const next = target.screens[id] as Screen
    const now = project.screens[id]
    if (now === undefined || !equal(now, next) || usesChanged(now)) {
      pending.set(holderKey({ kind: 'screen', id }), {
        holder: { kind: 'screen', id },
        next,
        exists: now !== undefined,
      })
    }
  }
  for (const id of target.manifest.blocks) {
    const next = target.blocks[id] as Block
    const now = project.blocks[id]
    if (now === undefined || !equal(now, next) || usesChanged(now)) {
      pending.set(holderKey({ kind: 'block', id }), {
        holder: { kind: 'block', id },
        next,
        exists: now !== undefined,
      })
    }
  }
  const dropped = project.manifest.blocks.filter((id) => target.blocks[id] === undefined)
  const held = new Map<string, string>()
  for (const screen of Object.values(project.screens)) {
    if (target.screens[screen.id] === undefined) continue
    for (const id of heldIds(screen)) held.set(id, holderKey({ kind: 'screen', id: screen.id }))
  }
  for (const block of Object.values(project.blocks)) {
    for (const id of heldIds(block)) held.set(id, holderKey({ kind: 'block', id: block.id }))
  }
  const release = (key: string) => {
    for (const [id, owner] of held) if (owner === key) held.delete(id)
  }
  const placeholder = () => ({ id: make('element'), component: 'Stack' })
  const empty = (key: string) => {
    const [kind, id] = key.split(' ') as ['screen' | 'block', string]
    if (kind === 'screen') {
      const { states: _gone, ...screen } = project.screens[id] as Screen
      ops.push({ type: 'screen.replace', id, screen: { ...screen, root: placeholder() } as Screen })
    } else ops.push({ type: 'block.set', id, root: placeholder() })
    release(key)
  }

  for (const key of pending.keys()) {
    const now = key.startsWith('screen ')
      ? project.screens[key.slice(7)]
      : project.blocks[key.slice(6)]
    if (now !== undefined && usesChanged(now)) empty(key)
  }
  for (const id of changedAssets) ops.push({ type: 'asset.remove', id })
  for (const [id, asset] of Object.entries(target.assets)) {
    if (project.assets[id] === undefined || changedAssets.includes(id)) {
      ops.push({ type: 'asset.add', asset, data: toBase64(target.files[id] as Uint8Array) })
    }
  }

  while (pending.size > 0) {
    let wrote = false
    for (const [key, { holder, next, exists }] of pending) {
      const blocked = heldIds(next).some((id) => {
        const owner = held.get(id)
        return owner !== undefined && owner !== key
      })
      if (blocked) continue
      if (holder.kind === 'screen') {
        ops.push(
          exists
            ? { type: 'screen.replace', id: holder.id, screen: next as Screen }
            : { type: 'screen.add', screen: next as Screen },
        )
      } else {
        const block = next as Block
        const now = project.blocks[holder.id]
        ops.push(
          now === undefined
            ? { type: 'block.add', block }
            : {
                type: 'block.set',
                id: holder.id,
                root: block.root,
                name: block.name,
                purpose: block.purpose ?? null,
              },
        )
      }
      release(key)
      for (const id of heldIds(next)) held.set(id, key)
      pending.delete(key)
      wrote = true
    }
    if (wrote) continue
    // Every screen and block left waits for another: empty one that holds what the first needs.
    const [firstKey, first] = [...pending][0] as [string, { next: Screen | Block }]
    const owner = heldIds(first.next)
      .map((id) => held.get(id))
      .find((key) => key !== undefined && key !== firstKey) as string
    empty(owner)
  }

  if (project.manifest.name !== target.manifest.name) {
    ops.push({ type: 'project.rename', name: target.manifest.name })
  }
  if (!equal(project.manifest.main, target.manifest.main)) {
    ops.push({ type: 'project.setMain', main: target.manifest.main })
  }

  // What the target drops, once nothing uses it: blocks after the blocks that place them,
  // palettes after the palettes that name them as their more-contrast partner.
  const rootNow = (id: string) => (target.blocks[id] ?? project.blocks[id])?.root ?? null
  for (const id of removalOrder(dropped, (block) => placedBlocks(rootNow(block)))) {
    ops.push({ type: 'block.remove', id })
  }
  for (const id of Object.keys(project.assets)) {
    if (target.assets[id] === undefined) ops.push({ type: 'asset.remove', id })
  }
  for (const name of Object.keys(project.systems)) {
    if (target.systems[name] === undefined) ops.push({ type: 'system.remove', name })
  }
  const droppedPalettes = Object.keys(project.palettes).filter(
    (name) => target.palettes[name] === undefined,
  )
  for (const name of removalOrder(droppedPalettes, (palette) => {
    const partner = project.palettes[palette]?.moreContrast
    return partner === undefined ? [] : [partner]
  })) {
    ops.push({ type: 'palette.remove', name })
  }

  const screensNow = [
    ...project.manifest.screens.filter((id) => target.screens[id] !== undefined),
    ...target.manifest.screens.filter((id) => project.screens[id] === undefined),
  ]
  if (!equal(screensNow, target.manifest.screens)) {
    ops.push({ type: 'project.reorder', screens: target.manifest.screens })
  }
  const blocksNow = [
    ...project.manifest.blocks.filter((id) => target.blocks[id] !== undefined),
    ...target.manifest.blocks.filter((id) => project.blocks[id] === undefined),
  ]
  if (!equal(blocksNow, target.manifest.blocks)) {
    ops.push({ type: 'project.reorder', blocks: target.manifest.blocks })
  }

  if (clearNotes) for (const note of goal.notes) ops.push({ type: 'note.add', note })
  if (clearFrames) for (const frame of goal.frames) ops.push({ type: 'frame.add', frame })
  if (clearGroups) for (const group of goal.groups) ops.push({ type: 'group.add', group })
  if (clearArrows) for (const arrow of goal.arrows) ops.push({ type: 'arrow.add', arrow })
  if (clearThreads) for (const thread of target.comments) ops.push({ type: 'thread.add', thread })

  const result = applyAll(project, ops, ctx)
  if (!result.ok) return { ok: false, faults: result.faults }
  if (!sameContent(result.project, target)) {
    return {
      ok: false,
      faults: [{ path: 'target', message: 'the operations do not arrive at the version' }],
    }
  }
  return { ok: true, ops }
}

/** Whether two projects are equal in everything an operation can set. */
export function sameContent(a: Project, b: Project): boolean {
  const { format: _af, polymorph: _ap, ...manifestA } = a.manifest
  const { format: _bf, polymorph: _bp, ...manifestB } = b.manifest
  return equal({ ...a, manifest: manifestA }, { ...b, manifest: manifestB })
}

/** The group that turns a project into a named version of the log. */
export function restoreVersion(project: Project, log: Log, id: string, ctx: OpContext): Built {
  const version = log.versions.find((candidate) => candidate.id === id)
  const snapshot = log.snapshots.find((candidate) => candidate.seq === version?.snapshot)
  if (version === undefined || snapshot === undefined) {
    return { ok: false, faults: [{ path: 'version', message: `the log has no version \`${id}\`` }] }
  }
  return restore(project, snapshot.project, ctx)
}

/* -------------------------------------------------------------------------- */
/* Comparing                                                                  */
/* -------------------------------------------------------------------------- */

/** What changed in one part of a project, by id or by name. */
export interface Changes {
  added: string[]
  removed: string[]
  changed: string[]
}

/** What changed inside one screen or block, by element id. */
export interface TreeChanges extends Changes {
  /** Elements that kept their id and changed their parent, their slot or their place in it. */
  moved: string[]
}

/** What changed between two projects, part by part, as the files of the folder divide it. */
export interface Comparison {
  /** The manifest's fields that changed: `name`, `main`, the order of `screens` or of `blocks`. */
  project: string[]
  screens: Changes & { elements: Record<string, TreeChanges> }
  systems: Changes
  palettes: Changes
  blocks: Changes & { elements: Record<string, TreeChanges> }
  assets: Changes
  canvas: { frames: Changes; groups: Changes; arrows: Changes; notes: Changes }
  comments: Changes
  /** Whether nothing changed. */
  same: boolean
}

function changes<T>(
  a: Record<string, T>,
  b: Record<string, T>,
  order: (record: Record<string, T>) => string[],
): Changes {
  const before = order(a)
  const after = order(b)
  return {
    added: after.filter((key) => a[key] === undefined),
    removed: before.filter((key) => b[key] === undefined),
    changed: after.filter((key) => a[key] !== undefined && !equal(a[key], b[key])),
  }
}

const byId = <T extends { id: string }>(list: readonly T[]) =>
  Object.fromEntries(list.map((item) => [item.id, item]))
const keysOf = <T>(record: Record<string, T>) => Object.keys(record)

/** A node with every node inside it reduced to its id: what the node itself says. */
function ownContent(node: unknown): unknown {
  const reduce = (value: unknown, top: boolean): unknown => {
    if (Array.isArray(value)) return value.map((item) => reduce(item, false))
    if (!isRecord(value)) return value
    if (!top && typeof value['id'] === 'string' && (isElementValue(value) || '$block' in value)) {
      return { id: value['id'] }
    }
    return Object.fromEntries(
      Object.entries(value).map(([key, field]) => [key, reduce(field, false)]),
    )
  }
  return reduce(node, true)
}

/** Where a node sits, without its index: its parent and the list or prop that holds it. */
function holdingKey(place: Place): string {
  const seat = place.seat
  const slot = seat.kind === 'prop' ? `prop ${seat.slot}` : seat.kind
  return `${place.parent?.id ?? ''} ${slot}`
}

/** The items of a list that keep their order in another: the longest common subsequence. */
function keptInOrder(before: readonly string[], after: readonly string[]): Set<string> {
  const lengths = before.map(() => after.map(() => 0))
  const at = (i: number, j: number) => (i < 0 || j < 0 ? 0 : (lengths[i]?.[j] ?? 0))
  before.forEach((item, i) => {
    after.forEach((other, j) => {
      ;(lengths[i] as number[])[j] =
        item === other ? at(i - 1, j - 1) + 1 : Math.max(at(i - 1, j), at(i, j - 1))
    })
  })
  const kept = new Set<string>()
  for (let i = before.length - 1, j = after.length - 1; i >= 0 && j >= 0;) {
    if (before[i] === after[j]) {
      kept.add(before[i] as string)
      i -= 1
      j -= 1
    } else if (at(i - 1, j) >= at(i, j - 1)) i -= 1
    else j -= 1
  }
  return kept
}

/**
 * What changed inside a tree, element by element. An element moved when it has another parent,
 * or another list or prop to sit in, or when it left the order the elements that stayed beside
 * it keep: moving one element up a list moves that one, not every element it passed.
 */
function treeChanges(a: Screen | Block, b: Screen | Block): TreeChanges {
  const before = isElementValue(a.root) ? places(a.root) : []
  const after = isElementValue(b.root) ? places(b.root) : []
  const was = new Map(before.map((place) => [place.node.id as string, place]))
  const is = new Map(after.map((place) => [place.node.id as string, place]))
  const moved = new Set<string>()
  const stayed = new Map<string, { before: string[]; after: string[] }>()
  for (const [id, place] of is) {
    const old = was.get(id)
    if (old === undefined) continue
    const key = holdingKey(place)
    if (holdingKey(old) !== key) moved.add(id)
    else stayed.set(key, stayed.get(key) ?? { before: [], after: [] })
  }
  for (const [key, lists] of stayed) {
    const ids = (list: Place[], other: Map<string, Place>) =>
      list
        .filter((place) => holdingKey(place) === key)
        .map((place) => place.node.id as string)
        .filter((id) => other.has(id) && holdingKey(other.get(id) as Place) === key)
    lists.before = ids(before, is)
    lists.after = ids(after, was)
    const kept = keptInOrder(lists.before, lists.after)
    for (const id of lists.after) if (!kept.has(id)) moved.add(id)
  }
  return {
    added: [...is.keys()].filter((id) => !was.has(id)),
    removed: [...was.keys()].filter((id) => !is.has(id)),
    changed: [...is.keys()].filter(
      (id) => was.has(id) && !equal(ownContent(was.get(id)?.node), ownContent(is.get(id)?.node)),
    ),
    moved: [...is.keys()].filter((id) => moved.has(id)),
  }
}

/**
 * What changed from one project to another, as data: for each part, what was added, removed and
 * changed, by id or by name, in the order the later project holds them; for each screen and block
 * that changed, the elements that were added, removed, changed or moved.
 */
export function compare(a: Project, b: Project): Comparison {
  const project: string[] = []
  if (a.manifest.name !== b.manifest.name) project.push('name')
  if (!equal(a.manifest.main, b.manifest.main)) project.push('main')
  const common = (x: string[], y: string[]) => {
    const both = x.filter((id) => y.includes(id))
    return !equal(
      both,
      y.filter((id) => x.includes(id)),
    )
  }
  if (common(a.manifest.screens, b.manifest.screens)) project.push('screens')
  if (common(a.manifest.blocks, b.manifest.blocks)) project.push('blocks')

  const screens = changes(a.screens, b.screens, (record) =>
    record === a.screens ? a.manifest.screens : b.manifest.screens,
  )
  const blocks = changes(a.blocks, b.blocks, (record) =>
    record === a.blocks ? a.manifest.blocks : b.manifest.blocks,
  )
  const assets = changes(
    Object.fromEntries(
      Object.entries(a.assets).map(([id, asset]) => [id, { asset, bytes: a.files[id] }]),
    ),
    Object.fromEntries(
      Object.entries(b.assets).map(([id, asset]) => [id, { asset, bytes: b.files[id] }]),
    ),
    keysOf,
  )
  const comparison: Comparison = {
    project,
    screens: {
      ...screens,
      elements: Object.fromEntries(
        screens.changed.map((id) => [
          id,
          treeChanges(a.screens[id] as Screen, b.screens[id] as Screen),
        ]),
      ),
    },
    systems: changes(a.systems, b.systems, keysOf),
    palettes: changes(a.palettes, b.palettes, keysOf),
    blocks: {
      ...blocks,
      elements: Object.fromEntries(
        blocks.changed.map((id) => [id, treeChanges(a.blocks[id] as Block, b.blocks[id] as Block)]),
      ),
    },
    assets,
    canvas: {
      frames: changes(byId(a.canvas.frames), byId(b.canvas.frames), keysOf),
      groups: changes(byId(a.canvas.groups), byId(b.canvas.groups), keysOf),
      arrows: changes(byId(a.canvas.arrows), byId(b.canvas.arrows), keysOf),
      notes: changes(byId(a.canvas.notes), byId(b.canvas.notes), keysOf),
    },
    comments: changes(byId(a.comments), byId(b.comments), keysOf),
    same: false,
  }
  const lists: Changes[] = [
    comparison.screens,
    comparison.systems,
    comparison.palettes,
    comparison.blocks,
    comparison.assets,
    ...Object.values(comparison.canvas),
    comparison.comments,
  ]
  comparison.same =
    project.length === 0 &&
    lists.every((list) => list.added.length + list.removed.length + list.changed.length === 0) &&
    !(['frames', 'groups', 'arrows', 'notes'] as const).some(
      (list) =>
        !equal(
          a.canvas[list].map((item) => item.id),
          b.canvas[list].map((item) => item.id),
        ),
    ) &&
    equal(
      a.comments.map((thread) => thread.id),
      b.comments.map((thread) => thread.id),
    )
  return comparison
}
