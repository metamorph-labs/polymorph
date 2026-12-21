import {
  catchUp,
  changesBetween,
  fromFiles,
  fromStore,
  isHistoryPath,
  kebab,
  MANIFEST_FILE,
  OUTSIDE_CHANGES,
  reconcile,
  saver,
  startLog,
  toStore,
  UnreadableProject,
  withChanges,
  type Fault,
  type FileContent,
  type LinkPayload,
  type OperationFault,
  type Project,
  type ProjectRegistry,
  type Saver,
  type Stored,
} from '@polymorph/project'

import { changesInWords } from '../repo/changes'
import { conflictChoices, conflictsInWords, type Answer } from '../repo/conflicts'
import {
  openAutosave,
  type Autosave,
  type AutosaveStore,
  type SavedProject,
} from '../storage/autosave'
import { storageCapabilities, type StorageCapabilities } from '../storage/capabilities'
import { chooseProjectFile, downloadFile, fileStore, type FileStore } from '../storage/file'
import { folderPermission, folderStore, pickFolder, type FolderStore } from '../storage/folder'
import { lockProject, type ProjectLock } from '../storage/lock'
import { arrives, clearLink, linkIn, linkLabel, linkOps, readLink } from './link'
import { DEFAULT_LOOK, projectFromLook, projectFromStarter, projectWearing } from './looks'
import { createProjectStore, type ProjectState, type ProjectStore } from './project-store'
import { hasStarter, loadStarter } from './starter'
import { createViewStore, type ViewStore } from './view-store'

/**
 * Studio's session: the open project and the places it is kept. It joins the project store to the
 * storage (`storage/`): New, Open and Save; the browser's own copy, written a moment after each
 * change; the folder, written the same way where the browser can write one; the project file,
 * downloaded when the person saves; one writing tab per project, and the tabs that only read it;
 * a change made to the folder outside Studio; and a link's theme or screen.
 *
 * What the browser offers comes in through `SessionPlatform`, so a test hands in the browser's
 * private file system for a folder, and a file of its own for the one a person picks.
 */

/** A message for the person, which the page shows as a toast. */
export interface Notice {
  tone: 'info' | 'success' | 'warning' | 'danger'
  title: string
  description?: string
}

/** What the browser offers the session. Each part is the browser's own unless a test hands one in. */
export interface SessionPlatform {
  capabilities: StorageCapabilities
  openAutosave(): Promise<Autosave>
  /** Asks the person for a folder; resolves `null` when they close the picker. */
  pickFolder(): Promise<FileSystemDirectoryHandle | null>
  /** Whether the page may write to a folder, asking the person when `ask` is set. */
  folderPermission(handle: FileSystemDirectoryHandle, ask: boolean): Promise<boolean>
  /** Asks the person for a project file; resolves `null` when they close the chooser. */
  chooseFile(): Promise<File | null>
  /** Hands a file the page made to the person. */
  download(name: string, file: Blob): void
  lock(key: string): Promise<ProjectLock>
  /** How often a folder is looked at for changes made outside Studio, in milliseconds. */
  watchInterval: number
  /** The starter project's files, or `null` where there is no starter to start from. */
  loadStarter: (() => Promise<Map<string, FileContent>>) | null
}

export interface SessionOptions {
  registry: ProjectRegistry
  /** The polymorph release a new project names in its manifest. */
  version: string
  notify(notice: Notice): void
  platform?: Partial<SessionPlatform>
  /**
   * How long the browser's copy and the folder wait after a change for the next one, in
   * milliseconds. One second unless given.
   */
  saveDelay?: number
}

/** Where a new project starts. */
export type NewStart =
  | { kind: 'look'; name: string; system: string; palette: string }
  | { kind: 'starter'; name: string }

/**
 * The person's answer to each question a change made outside Studio asks, by the question's id
 * (`OutsideConflict.id`). An answer under a file's path answers every question in that file.
 */
export type OutsideChoices = Record<string, Answer>

export interface Session {
  store: ProjectStore
  view: ViewStore
  /** Whether New may start from the starter project. */
  readonly hasStarter: boolean
  readonly capabilities: StorageCapabilities
  /** Reads a link the page was opened with, and lists the projects the browser holds. */
  start(): Promise<void>
  newProject(start: NewStart): Promise<boolean>
  openFolder(): Promise<boolean>
  openFile(): Promise<boolean>
  /** Opens a project the browser remembers: its folder again, or the browser's own copy. */
  reopen(saved: SavedProject): Promise<boolean>
  /** Lists the projects the browser holds a copy of again. */
  refreshRecent(): Promise<void>
  /** Saves to where the project is kept, or asks where to keep it. */
  save(): Promise<boolean>
  /** Keeps the project in a folder the person picks, from now on. */
  saveToFolder(): Promise<boolean>
  /** Downloads the project as one project file, and keeps it there from now on if it had no place. */
  saveAsFile(): Promise<boolean>
  /** Downloads a copy of the project as one project file, wherever it is kept. */
  download(): Promise<void>
  /** Downloads a file Studio made from the project, such as an export, under its name. */
  downloadFile(name: string, file: Blob): void
  /**
   * The folder the project is kept in, for a tool that writes beside the project's own files, such
   * as an export. `null` when the project is kept in no folder, or this tab only reads it.
   */
  folder(): FileSystemDirectoryHandle | null
  /** Makes this read-only tab the one that writes the project, once the other tab let it go. */
  takeOver(): Promise<boolean>
  /**
   * Takes in a change made outside Studio, with the person's answer to each thing both it and
   * Studio changed, as one step of the history. A question left unanswered keeps Studio's version.
   */
  resolveOutside(choices: OutsideChoices): Promise<void>
  /** Adds what the link carries, to the open project or to a new one. */
  acceptLink(): Promise<void>
  declineLink(): void
  /** Writes what is waiting and lets go of the project. */
  close(): Promise<void>
}

/** What the session holds of the open project, beside the store. */
interface Open {
  key: string
  /** The browser's own copy, or `null` where the browser keeps none. */
  copy: AutosaveStore | null
  copySaver: Saver | null
  place: FolderStore | FileStore | null
  /** The folder's saver, which knows what the folder holds. */
  folderSaver: Saver | null
  lock: ProjectLock | null
  /** What the project's place holds, as a read-only tab last heard. */
  followed: Map<string, FileContent>
  /** The folder's files with the changes made outside Studio that wait to be taken in. */
  theirs: Map<string, FileContent> | null
  stops: (() => void)[]
}

/**
 * A task that runs a moment after it was last asked for, and once more if it is asked for while
 * it runs. `flush` runs it at once and resolves when nothing is left waiting.
 */
function coalesce(task: () => Promise<void>, delay: number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let running: Promise<void> | null = null
  let again = false
  const run = (): Promise<void> => {
    clearTimeout(timer)
    timer = undefined
    if (running !== null) {
      again = true
      return running
    }
    running = (async () => {
      do {
        again = false
        await task()
      } while (again)
    })().finally(() => {
      running = null
    })
    return running
  }
  return {
    schedule() {
      clearTimeout(timer)
      timer = setTimeout(() => void run().catch(() => undefined), delay)
    },
    flush: run,
    cancel() {
      clearTimeout(timer)
      timer = undefined
    },
  }
}

/**
 * A new folder inside `parent` for a project, named for it in kebab case: `relay`, or `relay-2`
 * where `relay` is taken.
 */
export async function newFolderIn(
  parent: FileSystemDirectoryHandle,
  name: string,
): Promise<FileSystemDirectoryHandle> {
  const stem = kebab(name) || 'project'
  for (let count = 1; ; count += 1) {
    const candidate = count === 1 ? stem : `${stem}-${String(count)}`
    const taken = await parent.getDirectoryHandle(candidate).then(
      () => true,
      () =>
        parent.getFileHandle(candidate).then(
          () => true,
          () => false,
        ),
    )
    if (!taken) return parent.getDirectoryHandle(candidate, { create: true })
  }
}

/** The first fault's words, starting with a capital and ending with a full stop. */
export function sentence(faults: readonly (Fault | OperationFault)[]): string {
  const first = faults[0]?.message ?? 'Studio cannot say why.'
  const text = `${first.charAt(0).toUpperCase()}${first.slice(1)}`
  const more = faults.length > 1 ? ` (and ${String(faults.length - 1)} more)` : ''
  return /[.!?]$/.test(text) ? `${text}${more}` : `${text}${more}.`
}

/** The file input a project file is chosen through, in the page while the chooser is open. */
function chooseFromPage(): Promise<File | null> {
  const input = document.createElement('input')
  input.hidden = true
  document.body.append(input)
  const chosen = chooseProjectFile(input)
  void chosen.finally(() => input.remove())
  return chosen
}

const PLATFORM: () => SessionPlatform = () => ({
  capabilities: storageCapabilities(),
  openAutosave: () => openAutosave(),
  pickFolder,
  folderPermission,
  chooseFile: chooseFromPage,
  download: downloadFile,
  lock: lockProject,
  watchInterval: 2000,
  loadStarter: hasStarter() ? loadStarter : null,
})

export function createSession(options: SessionOptions): Session {
  const platform: SessionPlatform = { ...PLATFORM(), ...options.platform }
  const { registry, notify } = options
  const ctx = { registry }
  const saveDelay = options.saveDelay ?? 1000

  const view = createViewStore()
  const store = createProjectStore({
    registry,
    onRefused: (faults, label) =>
      notify({
        tone: 'danger',
        title: 'Studio could not make that change',
        description: label === '' ? sentence(faults) : `${label}: ${sentence(faults)}`,
      }),
    onChange: changed,
  })

  let open: Open | null = null
  let autosave: Promise<Autosave | null> | null = null
  let offered: LinkPayload | null = null
  /** The close under way, which a start waits for. */
  let closing: Promise<void> = Promise.resolve()
  /** Whether a failed write has been reported, so a write that keeps failing says so once. */
  const reported = { copy: false, folder: false, watch: false }

  /** The database of the browser's copies, or `null` where the browser keeps none. */
  function database(): Promise<Autosave | null> {
    if (!platform.capabilities.autosave) return Promise.resolve(null)
    autosave ??= platform.openAutosave().catch(() => null)
    return autosave
  }

  const copyWriter = coalesce(saveCopy, saveDelay)
  const folderWriter = coalesce(saveFolder, saveDelay)

  function changed(state: ProjectState) {
    if (!state.writable || state.project === null) return
    if (state.browserRevision !== state.revision) copyWriter.schedule()
    if (open?.place?.kind === 'folder' && state.placeRevision !== state.revision) {
      folderWriter.schedule()
    }
  }

  /** Writes the project to the browser's own copy. */
  async function saveCopy() {
    const held = open
    const state = store.getSnapshot()
    if (held?.copySaver == null || state.project === null || !state.writable) return
    try {
      await held.copySaver.save(toStore(state.project, state.log ?? undefined))
      reported.copy = false
      if (open === held) store.saved({ browser: state.revision })
    } catch (error) {
      if (reported.copy) return
      reported.copy = true
      notify({
        tone: 'warning',
        title: 'Studio could not keep a copy in this browser',
        description: `${String(error instanceof Error ? error.message : error)} Save your project to keep your work.`,
      })
    }
  }

  /** Writes the project to its folder, and tells the tabs that read it what changed. */
  async function saveFolder() {
    const held = open
    const state = store.getSnapshot()
    if (held?.folderSaver == null || held.place?.kind !== 'folder') return
    if (state.project === null || !state.writable || held.theirs !== null) return
    const before = held.folderSaver.files
    const files = toStore(state.project, state.log ?? undefined)
    try {
      await held.folderSaver.save(files)
      held.lock?.announce(changesBetween(before, files))
      reported.folder = false
      if (open === held) store.saved({ place: state.revision })
    } catch {
      if (reported.folder) return
      reported.folder = true
      notify({
        tone: 'warning',
        title: `Studio can’t write to ${held.place.name} right now`,
        description:
          'Your work is kept in this browser. Choose Save to try the folder again, or download the project file.',
      })
    }
  }

  /** Writes whatever is waiting, now. */
  async function flush() {
    await Promise.all([copyWriter.flush(), folderWriter.flush()]).catch(() => undefined)
  }

  // A page that is hidden or closed writes what is waiting at once.
  const onHide = () => {
    if (document.visibilityState === 'hidden') void flush()
  }
  const onPageHide = () => void flush()

  async function refreshRecent() {
    const db = await database()
    if (db === null) return
    try {
      store.set({ recent: await db.projects() })
    } catch {
      /* the list is an offer; without it Open still opens */
    }
  }

  /** Writes what is waiting, stops listening and lets go of the open project. */
  async function closeOpen() {
    const held = open
    if (held === null) return
    await flush()
    copyWriter.cancel()
    folderWriter.cancel()
    for (const stop of held.stops.splice(0)) stop()
    held.lock?.release()
    open = null
  }

  /** Listens to what the open project's tab and place say. */
  function listen(held: Open) {
    const lock = held.lock
    if (lock !== null) {
      held.stops.push(lock.onWriter(() => store.set({ canTakeOver: true })))
      if (!lock.writer) held.stops.push(lock.onSaved((changes) => follow(held, changes)))
    }
    if (held.place?.kind === 'folder' && (lock === null || lock.writer)) {
      held.stops.push(held.place.watch((changes) => outside(held, changes)))
    }
  }

  /** The browser's copy under `key`, and a saver that knows what it holds. */
  async function copyOf(key: string) {
    const db = await database()
    if (db === null) return { copy: null, copySaver: null }
    const copy = db.store(key, { delay: 0 })
    const held = await copy.read().catch(() => new Map<string, FileContent>())
    return { copy, copySaver: saver(copy, held) }
  }

  /** Makes a project read from a place, or a new one, the open project. */
  async function take(
    key: string,
    project: Stored | { project: Project },
    place: FolderStore | FileStore | null,
    files: Map<string, FileContent> | null,
  ) {
    await closeOpen()
    const lock = await platform.lock(key)
    const held: Open = {
      key,
      ...(await copyOf(key)),
      place,
      folderSaver: place?.kind === 'folder' && files !== null ? saver(place, files) : null,
      lock,
      followed: files ?? new Map(),
      theirs: null,
      stops: [],
    }
    open = held
    view.reset()
    store.open({
      project: project.project,
      ...('log' in project ? { log: project.log, lost: project.lost } : {}),
      place: place === null ? { kind: 'none' } : { kind: place.kind, name: place.name },
      placeHolds: place !== null,
      writable: lock.writer,
    })
    listen(held)
    // The browser is asked once to keep Studio's storage when space runs low.
    if (platform.capabilities.persist) {
      void database()
        .then((db) => db?.persist())
        .catch(() => undefined)
    }
    if ('historyFaults' in project && project.historyFaults.length > 0) {
      notify({
        tone: 'info',
        title: 'Your history starts again here',
        description: `Studio could not read the history saved with this project. ${sentence(project.historyFaults)}`,
      })
    }
  }

  /** Reads a project from the files a place holds, or says why it does not open. */
  function readFiles(files: Map<string, FileContent>, where: string): Stored | null {
    if (!files.has(MANIFEST_FILE)) {
      notify({
        tone: 'warning',
        title: `There’s no project in ${where}`,
        description:
          'Pick the folder that holds project.json, or start a new project and save it there.',
      })
      return null
    }
    const read = fromStore(files, registry)
    if ('faults' in read) {
      notify({ tone: 'danger', title: `${where} doesn’t open`, description: sentence(read.faults) })
      return null
    }
    return read
  }

  /** The store of a folder, which says once when a watch can no longer read it. */
  function folderOf(handle: FileSystemDirectoryHandle): FolderStore {
    return folderStore(handle, {
      interval: platform.watchInterval,
      onError: () => {
        if (reported.watch) return
        reported.watch = true
        notify({
          tone: 'warning',
          title: `Studio can’t read ${handle.name} right now`,
          description: 'Changes made to the folder outside Studio will show once it can again.',
        })
      },
    })
  }

  async function openHandle(handle: FileSystemDirectoryHandle): Promise<boolean> {
    if (!(await platform.folderPermission(handle, true))) {
      notify({
        tone: 'warning',
        title: `Studio needs your leave to use ${handle.name}`,
        description: 'Your browser keeps the folder closed to Studio until you allow it.',
      })
      return false
    }
    const folder = folderOf(handle)
    let files: Map<string, FileContent>
    try {
      files = await folder.read()
    } catch (error) {
      const faults = error instanceof UnreadableProject ? error.faults : []
      notify({
        tone: 'danger',
        title: `${handle.name} doesn’t open`,
        description: sentence(faults),
      })
      return false
    }
    const read = readFiles(files, handle.name)
    if (read === null) return false
    const db = await database()
    const key = db === null ? crypto.randomUUID() : await db.folderKey(handle)
    await take(key, read, folder, files)
    return true
  }

  /** A read-only tab follows what the writing tab saved. */
  function follow(held: Open, changes: Map<string, FileContent | null>) {
    if (open !== held) return
    held.followed = withChanges(held.followed, changes)
    const read = fromStore(held.followed, registry)
    if ('faults' in read) return
    store.follow(read.project, read.log)
  }

  /** The folder changed outside Studio: merge it with Studio's own changes, or ask. */
  function outside(held: Open, changes: Map<string, FileContent | null>) {
    if (open !== held || held.folderSaver === null) return
    held.theirs = withChanges(held.theirs ?? held.folderSaver.files, changes)
    void settle(held)
  }

  /**
   * Takes in the changes made outside, once nothing in them waits for the person's answer. The
   * merge (`reconcile`) keeps what each side changed; where both changed one thing, the person is
   * asked, and nothing is taken in or written to the folder until they answer. The answers and the
   * change are then one step of the history, and the change is told in words (`arrived`).
   */
  async function settle(held: Open, answers?: OutsideChoices) {
    const state = store.getSnapshot()
    if (open !== held || held.folderSaver === null || held.theirs === null) return
    if (state.project === null) return
    const base = held.folderSaver.files
    const theirs = held.theirs
    const ours = toStore(state.project, state.log ?? undefined)
    const first = reconcile(base, ours, theirs)
    const questions = conflictsInWords(first.conflicts, state.project)
    if (questions.length > 0 && answers === undefined) {
      store.set({ outside: { conflicts: questions }, waiting: null })
      return
    }
    // A question left unanswered keeps Studio's version, as the merge does.
    const merged =
      questions.length === 0
        ? first
        : reconcile(base, ours, theirs, conflictChoices(questions, answers ?? {}))
    const documents = new Map([...merged.files].filter(([path]) => !isHistoryPath(path)))
    const read = fromFiles(documents, registry, { previous: state.project })
    if ('faults' in read) return wait(held, read.faults)
    const answered = questions.length > 0
    const caught = catchUp(
      state.log ?? startLog(state.project),
      read.project,
      ctx,
      answered ? `${OUTSIDE_CHANGES}, with your choices` : OUTSIDE_CHANGES,
    )
    if (!caught.ok) return wait(held, caught.faults)
    // The folder holds their change now, whatever was answered.
    held.folderSaver.adopt(changesBetween(base, theirs))
    held.theirs = null
    const lines = changesInWords(state.project, read.project)
    store.adopt(read.project, caught.log, caught.entry)
    // The notice tells a change that changed something; one that changed nothing leaves it as it was.
    store.set({
      outside: null,
      ...(caught.entry === undefined || lines.length === 0
        ? {}
        : { arrived: { step: caught.entry.id, at: Date.now(), lines, answered } }),
    })
    const after = store.getSnapshot()
    if (after.placeRevision !== after.revision) folderWriter.schedule()
  }

  /**
   * Holds back a change made outside Studio that does not make a project, as one an agent or git
   * has not finished writing. Studio keeps its own version and writes nothing to the folder, so it
   * never writes over work under way; the next change to the folder is merged again. Save writes
   * Studio's version over it (`keepOurs`).
   */
  function wait(held: Open, faults: readonly (Fault | OperationFault)[]) {
    if (open !== held) return
    const reason = sentence(faults)
    const was = store.getSnapshot().waiting
    store.set({ outside: null, waiting: { reason } })
    if (was?.reason === reason) return
    const where = held.place?.name ?? 'the folder'
    notify({
      tone: 'warning',
      title: `The files in ${where} don’t make a project yet`,
      description: `${reason} Studio keeps your version and waits for the next change. Choose Save to write your version to the folder.`,
    })
  }

  /** Writes Studio's version over a change made outside that does not make a project. */
  function keepOurs(held: Open) {
    if (held.folderSaver === null || held.theirs === null) return
    held.folderSaver.adopt(changesBetween(held.folderSaver.files, held.theirs))
    held.theirs = null
    store.set({ outside: null, waiting: null })
    folderWriter.schedule()
  }

  /** A new project with no place yet, kept in the browser until it is saved. */
  async function begin(project: Project) {
    await take(crypto.randomUUID(), { project }, null, null)
  }

  async function addLink(payload: LinkPayload) {
    const state = store.getSnapshot()
    if (state.project !== null && state.writable) {
      const ops = linkOps(state.project, payload)
      // A look the project holds already, the same documents under the same names, adds nothing.
      if (ops.length === 0) {
        notify({ tone: 'info', title: 'Your project has this look already' })
        return
      }
      store.dispatch(ops, { label: linkLabel(payload) })
      return
    }
    if (payload.kind === 'theme') {
      await begin(
        projectWearing(payload.system.name, payload.system, payload.palette, options.version),
      )
      return
    }
    // A screen that carries its theme starts a project that wears it.
    await begin(
      payload.theme === undefined
        ? projectFromLook({ name: 'Untitled', ...DEFAULT_LOOK }, options.version)
        : projectWearing('Untitled', payload.theme.system, payload.theme.palette, options.version),
    )
    const started = store.getSnapshot().project
    if (started !== null) {
      store.dispatch(linkOps(started, payload), { label: linkLabel(payload) })
    }
  }

  async function saveToFolder(): Promise<boolean> {
    const state = store.getSnapshot()
    const held = open
    if (state.project === null || held === null) return false
    const picked = await platform.pickFolder()
    if (picked === null) return false
    if (!(await platform.folderPermission(picked, true))) return false
    const there = await folderOf(picked)
      .read()
      .catch(() => null)
    if (there?.has(MANIFEST_FILE) === true) {
      notify({
        tone: 'warning',
        title: `${picked.name} already holds a project`,
        description: 'Pick an empty folder, or open that project with Open.',
      })
      return false
    }
    // A folder that already holds files where a project keeps its own, as a repository's
    // `assets/` or `screens/`, or one Studio cannot read, gets a new folder for the project, so
    // no file of its own is written over or removed.
    const handle =
      there?.size === 0
        ? picked
        : await newFolderIn(picked, state.project.manifest.name).catch(() => null)
    if (handle === null) {
      notify({
        tone: 'danger',
        title: `Studio couldn’t make a folder in ${picked.name}`,
        description: 'Pick an empty folder for the project.',
      })
      return false
    }
    const folder = folderOf(handle)
    const latest = store.getSnapshot()
    const folderSaver = saver(folder, new Map())
    try {
      await folderSaver.save(toStore(latest.project as Project, latest.log ?? undefined))
    } catch (error) {
      notify({
        tone: 'danger',
        title: `Studio couldn’t write to ${handle.name}`,
        description: String(error instanceof Error ? error.message : error),
      })
      return false
    }
    // The project lives in the folder now, so the browser keeps its copy under the folder's key,
    // and the tab holds the project by that key.
    const db = await database()
    const key = db === null ? held.key : await db.folderKey(handle)
    for (const stop of held.stops.splice(0)) stop()
    if (key !== held.key) {
      const old = held.key
      await copyWriter.flush().catch(() => undefined)
      held.lock?.release()
      Object.assign(held, { key, lock: await platform.lock(key), ...(await copyOf(key)) })
      void db?.forget(old).catch(() => undefined)
    }
    Object.assign(held, { place: folder, folderSaver })
    listen(held)
    store.saved({ place: latest.revision, at: { kind: 'folder', name: folder.name } })
    copyWriter.schedule()
    if (handle !== picked) {
      notify({
        tone: 'info',
        title: `Saved in a new folder, ${handle.name}, inside ${picked.name}`,
        description: `${picked.name} already holds files with the names a project uses, so Studio left them as they are.`,
      })
    }
    return true
  }

  async function saveAsFile(): Promise<boolean> {
    const state = store.getSnapshot()
    const held = open
    if (state.project === null || held === null) return false
    const place =
      held.place?.kind === 'file' ? held.place : fileStore(null, { download: platform.download })
    const files = toStore(state.project, state.log ?? undefined)
    await place.write(changesBetween(await place.read(), files))
    if (held.place === null) held.place = place
    if (held.place === place) {
      store.saved({ place: state.revision, at: { kind: 'file', name: place.name } })
    }
    return true
  }

  return {
    store,
    view,
    get hasStarter() {
      return platform.loadStarter !== null
    },
    capabilities: platform.capabilities,

    async start() {
      // A page drawn again at once, as React's strict mode does, closes the session and starts
      // it again; the start waits for the close, so it opens the database the close let go.
      await closing
      document.addEventListener('visibilitychange', onHide)
      window.addEventListener('pagehide', onPageHide)
      const text = linkIn(window.location.hash)
      if (text !== null) {
        clearLink()
        const read = await readLink(text, registry)
        if ('faults' in read) {
          notify({
            tone: 'danger',
            title: 'This link doesn’t open',
            description: sentence(read.faults),
          })
        } else {
          offered = read.payload
          store.set({ offer: { kind: read.payload.kind, arrives: arrives(read.payload) } })
        }
      }
      await refreshRecent()
    },

    async newProject(start) {
      if (start.kind === 'look') {
        await begin(projectFromLook(start, options.version))
        return true
      }
      if (platform.loadStarter === null) return false
      const made = projectFromStarter(await platform.loadStarter(), start.name, registry)
      if ('fault' in made) {
        notify({
          tone: 'danger',
          title: 'The starter project didn’t open',
          description: made.fault,
        })
        return false
      }
      await begin(made.project)
      return true
    },

    async openFolder() {
      const handle = await platform.pickFolder()
      return handle === null ? false : openHandle(handle)
    },

    async openFile() {
      const file = await platform.chooseFile()
      if (file === null) return false
      const place = fileStore(file, { download: platform.download })
      let files: Map<string, FileContent>
      try {
        files = await place.read()
      } catch (error) {
        const faults = error instanceof UnreadableProject ? error.faults : []
        notify({
          tone: 'danger',
          title: `${file.name} doesn’t open`,
          description: sentence(faults),
        })
        return false
      }
      const read = readFiles(files, file.name)
      if (read === null) return false
      await take(crypto.randomUUID(), read, place, files)
      return true
    },

    async reopen(saved) {
      if (open?.key === saved.key) return true
      if (saved.folder !== undefined) return openHandle(saved.folder)
      const db = await database()
      if (db === null) return false
      const files = await db.store(saved.key).read()
      const read = readFiles(files, saved.name === '' ? 'This copy' : saved.name)
      if (read === null) return false
      await take(saved.key, read, null, null)
      return true
    },

    refreshRecent,

    async save() {
      const state = store.getSnapshot()
      if (state.project === null || open === null) return false
      if (!state.writable) {
        notify({
          tone: 'info',
          title: 'This tab only reads the project',
          description: 'Another tab is working on it, and saves it there.',
        })
        return false
      }
      if (open.place?.kind === 'folder') {
        reported.folder = false
        if (state.waiting !== null) keepOurs(open)
        folderWriter.schedule()
        await flush()
        return store.getSnapshot().placeRevision === store.getSnapshot().revision
      }
      if (open.place?.kind === 'file' || platform.capabilities.keeps !== 'folder') {
        return saveAsFile()
      }
      return saveToFolder()
    },

    saveToFolder,
    saveAsFile,

    async download() {
      const state = store.getSnapshot()
      if (state.project === null) return
      await fileStore(null, { download: platform.download }).write(
        toStore(state.project, state.log ?? undefined),
      )
    },

    downloadFile(name, file) {
      platform.download(name, file)
    },

    folder() {
      const place = open?.place
      if (place?.kind !== 'folder' || !store.getSnapshot().writable) return null
      return place.handle
    },

    async takeOver() {
      const held = open
      if (held === null || held.lock === null || !held.lock.writer) return false
      // The tab that let go saved last, so the project is read again from where it is kept.
      const files =
        held.place?.kind === 'folder'
          ? await held.place.read()
          : held.copy === null
            ? held.followed
            : await held.copy.read()
      const read = fromStore(files, registry)
      if ('faults' in read) {
        notify({
          tone: 'danger',
          title: 'The project doesn’t open',
          description: sentence(read.faults),
        })
        return false
      }
      for (const stop of held.stops.splice(0)) stop()
      Object.assign(held, {
        ...(await copyOf(held.key)),
        folderSaver: held.place?.kind === 'folder' ? saver(held.place, files) : null,
        followed: files,
      })
      store.open({
        project: read.project,
        log: read.log,
        lost: read.lost,
        place:
          held.place === null ? { kind: 'none' } : { kind: held.place.kind, name: held.place.name },
        placeHolds: held.place !== null,
        writable: true,
      })
      listen(held)
      return true
    },

    async resolveOutside(choices) {
      store.set({ outside: null })
      if (open !== null) await settle(open, choices)
    },

    async acceptLink() {
      const payload = offered
      offered = null
      store.set({ offer: null })
      if (payload !== null) await addLink(payload)
    },

    declineLink() {
      offered = null
      store.set({ offer: null })
    },

    close() {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onPageHide)
      closing = (async () => {
        await closeOpen()
        store.close()
        const db = await autosave
        autosave = null
        db?.close()
      })()
      return closing
    },
  }
}
