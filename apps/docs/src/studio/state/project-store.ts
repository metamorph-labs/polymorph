import {
  commit,
  createHistory,
  nameVersion as nameLogVersion,
  perform,
  record,
  redo as redoStep,
  startLog,
  undo as undoStep,
  type History,
  type HistoryEntry,
  type HistoryResult,
  type Log,
  type LostThread,
  type Operation,
  type OperationFault,
  type Project,
  type ProjectRegistry,
  type StepDetails,
  type Version,
} from '@polymorph/project'

import type { ChangeLine } from '../repo/changes'
import type { OutsideConflict } from '../repo/conflicts'
import type { SavedProject } from '../storage/autosave'

/**
 * Studio's project store: the open project, its undo history and its log, where it is kept and
 * how far each place has saved it. It is one external store, read with `useSyncExternalStore`
 * (`context.tsx`), and every change to a project goes through `dispatch`, `undo` or `redo`, which
 * apply operations with the core (`@polymorph/project`), so a change is checked, undoable and
 * logged the same way wherever in Studio it starts.
 *
 * The store knows nothing of folders, files or the browser's database. It counts changes
 * (`revision`) and tells its owner (`onChange`) after each one, and the session (`session.ts`)
 * saves and reports back what each place holds (`saved`). What a person sees of the page, the
 * selection, the zoom and the open panels, is the view store's (`view-store.ts`), never this one's,
 * so none of it reaches the project's files or its history.
 */

/** Where the open project is kept, beside the browser's own copy. */
export type Place =
  { kind: 'none' } | { kind: 'folder'; name: string } | { kind: 'file'; name: string }

export type { OutsideConflict } from '../repo/conflicts'

/**
 * The question a change made outside Studio asks, while it waits for an answer: one for each thing
 * both it and Studio changed (`repo/conflicts.ts`).
 */
export interface OutsideQuestion {
  conflicts: OutsideConflict[]
}

/** A change made outside Studio that Studio took in, told in a designer's words. */
export interface OutsideArrival {
  /** The id of the history step that took it in. */
  step: string
  /** When Studio took it in, in milliseconds since the epoch. */
  at: number
  /** What it changed, a line each (`repo/changes.ts`). */
  lines: ChangeLine[]
  /** Whether it met a change of Studio's own, which the person answered. */
  answered: boolean
}

/** A change made outside Studio that does not make a project Studio can open yet. */
export interface OutsideWait {
  /** Why, in a sentence. */
  reason: string
}

/** A theme or a screen a link carries, waiting for the person to say whether to add it. */
export interface LinkOffer {
  kind: 'theme' | 'screen'
  /** What arrives, in words: "the system `brew` and the palette `crema`". */
  arrives: string
}

export interface ProjectState {
  /** The open project, or `null` while none is open. */
  project: Project | null
  history: History
  /** The project's log, which its `history/` folder keeps; `null` while none is open. */
  log: Log | null
  /** Threads whose element or state is gone, as the checker last listed them. */
  lost: LostThread[]
  place: Place
  /** Counts the changes to the project's files, its history's included, since it was opened. */
  revision: number
  /** The revision the place holds: the folder after its last write, the file after its download. */
  placeRevision: number
  /** The revision the browser's own copy holds. */
  browserRevision: number
  /** Whether this tab writes the project. A tab that opens a project another tab holds does not. */
  writable: boolean
  /** Whether the tab that held the project has let it go, so this read-only tab may take it over. */
  canTakeOver: boolean
  /** The projects the browser holds a copy of, the most recent first, for Reopen and Restore. */
  recent: SavedProject[]
  /** A change made outside Studio that met Studio's own, waiting for the person's choice. */
  outside: OutsideQuestion | null
  /** The latest change made outside Studio that Studio took in, for the notice that tells it. */
  arrived: OutsideArrival | null
  /**
   * A change made outside Studio that does not make a project yet. Studio keeps its own version,
   * writes nothing to the folder, and takes the change in once the folder makes a project again.
   */
  waiting: OutsideWait | null
  /** A link's theme or screen, waiting for the person's yes. */
  offer: LinkOffer | null
}

/** What a change came to: applied, or refused with the checker's faults. */
export type DispatchResult = { ok: true } | { ok: false; faults: OperationFault[] }

/** What the save mark says. */
export type SaveMark =
  | { kind: 'place'; place: Exclude<Place, { kind: 'none' }> }
  | { kind: 'browser' }
  | { kind: 'unsaved' }

export interface ProjectStoreOptions {
  /** The vocabulary the project's screens are checked against. */
  registry: ProjectRegistry
  /** Hears a change the core refused, with the label the change would have had in the history. */
  onRefused?: (faults: OperationFault[], label: string) => void
  /** Hears each change to the project's files, so the session saves it. */
  onChange?: (state: ProjectState) => void
}

/** What opening a project hands the store. */
export interface Opened {
  project: Project
  log?: Log
  lost?: LostThread[]
  place: Place
  /** Whether the place already holds the project as it opens; a new project's place holds nothing. */
  placeHolds: boolean
  writable?: boolean
}

export interface ProjectStore {
  subscribe(listener: () => void): () => void
  getSnapshot(): ProjectState
  /**
   * Applies a group of operations as one step of undo, labelled for the history ("Rename the
   * project"). A `tag` merges the step into the last one while the same edit goes on, as a slider
   * dragged or a field typed in does. A refused group changes nothing and is reported to
   * `onRefused`.
   */
  dispatch(ops: Operation[], details: StepDetails): DispatchResult
  undo(): DispatchResult
  redo(): DispatchResult
  /** Names the project as it is now as a version the history keeps. */
  nameVersion(name: string): Version | null
  /** Makes a project the open one, with a history of its own. */
  open(opened: Opened): void
  /** Closes the open project. */
  close(): void
  /**
   * Takes in a project a change made outside Studio led to, with the step that led to it, so undo
   * takes the outside change back as it takes back any other.
   */
  adopt(project: Project, log: Log, entry?: HistoryEntry): void
  /** Follows the project another tab saved, in a tab that only reads it. */
  follow(project: Project, log: Log): void
  /** Records what a place now holds, and where the project is kept. */
  saved(marks: { place?: number; browser?: number; at?: Place }): void
  /** Sets the parts of the state that only the session changes. */
  set(
    change: Partial<
      Pick<
        ProjectState,
        'writable' | 'canTakeOver' | 'recent' | 'outside' | 'arrived' | 'waiting' | 'offer'
      >
    >,
  ): void
}

const EMPTY: ProjectState = {
  project: null,
  history: createHistory(),
  log: null,
  lost: [],
  place: { kind: 'none' },
  revision: 0,
  placeRevision: 0,
  browserRevision: 0,
  writable: true,
  canTakeOver: false,
  recent: [],
  outside: null,
  arrived: null,
  waiting: null,
  offer: null,
}

const refusal = (message: string): OperationFault[] => [{ path: 'project', message }]

/** What the save mark says for a state. */
export function saveMark(state: ProjectState): SaveMark {
  if (state.place.kind !== 'none' && state.placeRevision === state.revision) {
    return { kind: 'place', place: state.place }
  }
  if (state.browserRevision === state.revision) return { kind: 'browser' }
  return { kind: 'unsaved' }
}

/** A new project store, with no project open. */
export function createProjectStore(options: ProjectStoreOptions): ProjectStore {
  const ctx = { registry: options.registry }
  const listeners = new Set<() => void>()
  let state: ProjectState = EMPTY

  const set = (next: Partial<ProjectState>) => {
    state = { ...state, ...next }
    for (const listener of listeners) listener()
  }
  const changed = (next: Partial<ProjectState>) => {
    set({ ...next, revision: state.revision + 1 })
    options.onChange?.(state)
  }

  /** Takes in what a step of history came to. */
  function stepped(result: HistoryResult, label: string, report: boolean): DispatchResult {
    if (!result.ok) {
      if (report) options.onRefused?.(result.faults, label)
      return { ok: false, faults: result.faults }
    }
    changed({
      project: result.project,
      history: result.history,
      log: record(state.log ?? startLog(result.project), result.entry, result.project),
    })
    return { ok: true }
  }

  /** Why the open project cannot change now, or `null` when it can. */
  function closed(): OperationFault[] | null {
    if (state.project === null) return refusal('no project is open')
    if (!state.writable) {
      return refusal('the project is open in another tab, which writes it, so it is read-only here')
    }
    return null
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot: () => state,

    dispatch(ops, details) {
      const fault = closed()
      if (fault !== null) {
        options.onRefused?.(fault, details.label)
        return { ok: false, faults: fault }
      }
      const project = state.project as Project
      return stepped(perform(project, state.history, ops, details, ctx), details.label, true)
    },

    undo() {
      const fault = closed()
      if (fault !== null) return { ok: false, faults: fault }
      const last = state.history.past.at(-1)
      const result = undoStep(state.project as Project, state.history, ctx)
      return stepped(result, last === undefined ? '' : `Undo ${last.label}`, last !== undefined)
    },

    redo() {
      const fault = closed()
      if (fault !== null) return { ok: false, faults: fault }
      const next = state.history.future[0]
      const result = redoStep(state.project as Project, state.history, ctx)
      return stepped(result, next === undefined ? '' : `Redo ${next.label}`, next !== undefined)
    },

    nameVersion(name) {
      if (closed() !== null || state.log === null || state.project === null) return null
      const named = nameLogVersion(state.log, name, state.project)
      changed({ log: named.log })
      return named.version
    },

    open(opened) {
      const revision = state.revision + 1
      set({
        ...EMPTY,
        recent: state.recent,
        project: opened.project,
        log: opened.log ?? startLog(opened.project),
        lost: opened.lost ?? [],
        place: opened.place,
        revision,
        placeRevision: opened.placeHolds ? revision : 0,
        browserRevision: 0,
        writable: opened.writable ?? true,
      })
      if (state.writable) options.onChange?.(state)
    },

    close() {
      // The list of saved projects and a link's offer are the page's, not the project's.
      set({ ...EMPTY, recent: state.recent, offer: state.offer, revision: state.revision + 1 })
    },

    adopt(project, log, entry) {
      const history = entry === undefined ? state.history : commit(state.history, entry)
      changed({ project, log, history, outside: null, waiting: null })
    },

    follow(project, log) {
      set({ project, log })
    },

    saved(marks) {
      set({
        ...(marks.place === undefined ? {} : { placeRevision: marks.place }),
        ...(marks.browser === undefined ? {} : { browserRevision: marks.browser }),
        ...(marks.at === undefined ? {} : { place: marks.at }),
      })
    },

    set,
  }
}
