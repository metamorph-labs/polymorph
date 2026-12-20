import {
  MANIFEST_FILE,
  textOf,
  withChanges,
  type FileChanges,
  type FileContent,
  type ProjectStore,
} from '@polymorph/project'

/**
 * The browser's own copy of each open project, in IndexedDB: a safety net, so a closed tab, a
 * crash or a lost folder loses no work. The folder or the project file is the project; this copy
 * is what Studio offers back when they are gone ("Restore Relay").
 *
 * Each file of a project is one record, keyed by the project's key and the file's path, and a
 * save writes the files that changed and removes the files that went in one transaction, so the
 * copy is never half written. Writes wait for a pause in the changes (one second unless the page
 * says otherwise), and a page that is hidden or closed writes what is waiting at once.
 *
 * The database also remembers each project's name, when it was last saved and, for a project kept
 * in a folder, the folder's handle, so a returning person is offered "Reopen Relay" and the
 * browser asks only for leave to write to the folder again. It asks the browser once to keep its
 * storage when space runs low (`navigator.storage.persist()`).
 */

/** The database Studio keeps its copies in. */
export const AUTOSAVE_DATABASE = 'polymorph-studio'

const VERSION = 1
const FILES = 'files'
const PROJECTS = 'projects'
const SETTINGS = 'settings'

/** A project the browser holds a copy of. */
export interface SavedProject {
  /** The key the copy is kept under, which names the project in this browser. */
  key: string
  /** The project's name, as its manifest said at the last save. */
  name: string
  /** When the copy was last written, as an ISO 8601 time; absent before the first save. */
  savedAt?: string
  /** The folder the project is kept in, for a project opened from one. */
  folder?: FileSystemDirectoryHandle
}

/** The browser's copy of one project, as a store. */
export interface AutosaveStore extends ProjectStore {
  kind: 'autosave'
  readonly key: string
  /** Writes what is waiting now, without the pause. */
  flush(): Promise<void>
  /** Writes what is waiting, for a project that is being closed. */
  close(): Promise<void>
}

export interface AutosaveOptions {
  /** How long the copy waits after a change for the next one, in milliseconds. One second unless given. */
  delay?: number
}

/** The database of copies. */
export interface Autosave {
  /** The copy of the project under `key`, as a store. */
  store(key: string, options?: AutosaveOptions): AutosaveStore
  /** Every project the browser holds a copy of, the most recently saved first. */
  projects(): Promise<SavedProject[]>
  /**
   * The key of the project kept in `folder`: the key a copy of a project in the same folder has,
   * or a new one. The folder is remembered under it, for "Reopen".
   */
  folderKey(folder: FileSystemDirectoryHandle): Promise<string>
  /** Removes a project's copy and what the database remembers of it. */
  forget(key: string): Promise<void>
  /**
   * Asks the browser, once in this browser's life, to keep Studio's storage when space runs low.
   * Resolves whether the storage is kept: `true` once the browser agreed, now or before.
   */
  persist(): Promise<boolean>
  /** How much storage the page uses and may use, in bytes, where the browser says. */
  estimate(): Promise<{ usage: number; quota: number } | null>
  close(): void
}

/** A request's result, as a promise. */
const done = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.addEventListener('success', () => resolve(request.result))
    request.addEventListener('error', () => reject(request.error))
  })

/** A transaction's end, as a promise. */
const finished = (transaction: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    transaction.addEventListener('complete', () => resolve())
    transaction.addEventListener('error', () => reject(transaction.error))
    transaction.addEventListener('abort', () =>
      reject(transaction.error ?? new DOMException('The transaction was aborted.', 'AbortError')),
    )
  })

/** A new key for a project. */
const newKey = (): string => crypto.randomUUID()

/** The records of one project's files: from `[key, '']` to the last path under `key`. */
const filesOf = (key: string) => IDBKeyRange.bound([key, ''], [key, '\uffff'])

/** The project's name, as the manifest among the changes says it. */
function nameIn(changes: FileChanges): string | undefined {
  const manifest = changes.get(MANIFEST_FILE)
  const text = manifest === undefined || manifest === null ? null : textOf(manifest)
  if (text === null) return undefined
  try {
    const name = (JSON.parse(text) as { name?: unknown }).name
    return typeof name === 'string' ? name : undefined
  } catch {
    return undefined
  }
}

/** Opens the database of copies, `AUTOSAVE_DATABASE` unless another name is given. */
export async function openAutosave(name = AUTOSAVE_DATABASE): Promise<Autosave> {
  const request = indexedDB.open(name, VERSION)
  request.addEventListener('upgradeneeded', () => {
    const database = request.result
    if (!database.objectStoreNames.contains(FILES)) database.createObjectStore(FILES)
    if (!database.objectStoreNames.contains(PROJECTS)) {
      database.createObjectStore(PROJECTS, { keyPath: 'key' })
    }
    if (!database.objectStoreNames.contains(SETTINGS)) database.createObjectStore(SETTINGS)
  })
  const database = await done(request)

  const project = async (key: string): Promise<SavedProject | undefined> => {
    const transaction = database.transaction(PROJECTS, 'readonly')
    return (await done(transaction.objectStore(PROJECTS).get(key))) as SavedProject | undefined
  }

  async function projects(): Promise<SavedProject[]> {
    const transaction = database.transaction(PROJECTS, 'readonly')
    const all = (await done(transaction.objectStore(PROJECTS).getAll())) as SavedProject[]
    return all.sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
  }

  function store(key: string, options: AutosaveOptions = {}): AutosaveStore {
    const delay = options.delay ?? 1000
    let waiting = new Map<string, FileContent | null>()
    let timer: ReturnType<typeof setTimeout> | undefined
    let settle: { resolve: () => void; reject: (error: unknown) => void }[] = []
    let writing: Promise<void> = Promise.resolve()

    /** Writes what is waiting in one transaction, after the write before it. */
    const write = (): Promise<void> => {
      clearTimeout(timer)
      timer = undefined
      const changes = waiting
      const waiters = settle
      waiting = new Map()
      settle = []
      listen(false)
      if (changes.size === 0) {
        for (const waiter of waiters) waiter.resolve()
        return writing
      }
      writing = writing
        .catch(() => undefined)
        .then(async () => {
          const before = await project(key)
          const transaction = database.transaction([FILES, PROJECTS], 'readwrite')
          const files = transaction.objectStore(FILES)
          for (const [path, content] of changes) {
            if (content === null) files.delete([key, path])
            else files.put(content, [key, path])
          }
          const record: SavedProject = {
            ...before,
            key,
            name: nameIn(changes) ?? before?.name ?? '',
            savedAt: new Date().toISOString(),
          }
          transaction.objectStore(PROJECTS).put(record)
          await finished(transaction)
        })
      writing.then(
        () => {
          for (const waiter of waiters) waiter.resolve()
        },
        (error: unknown) => {
          for (const waiter of waiters) waiter.reject(error)
        },
      )
      return writing
    }

    // While changes wait, a page that is hidden or closed writes them at once.
    const onHide = () => {
      if (document.visibilityState === 'hidden') void write().catch(() => undefined)
    }
    const onPageHide = () => void write().catch(() => undefined)
    let listening = false
    const listen = (on: boolean) => {
      if (on === listening) return
      listening = on
      if (on) {
        document.addEventListener('visibilitychange', onHide)
        window.addEventListener('pagehide', onPageHide)
      } else {
        document.removeEventListener('visibilitychange', onHide)
        window.removeEventListener('pagehide', onPageHide)
      }
    }

    return {
      kind: 'autosave',
      key,
      async read() {
        await writing.catch(() => undefined)
        const transaction = database.transaction(FILES, 'readonly')
        const files = transaction.objectStore(FILES)
        const [keys, values] = await Promise.all([
          done(files.getAllKeys(filesOf(key))),
          done(files.getAll(filesOf(key))),
        ])
        const read = new Map<string, FileContent>()
        keys.forEach((record, index) => {
          read.set((record as [string, string])[1], values[index] as FileContent)
        })
        return withChanges(read, waiting)
      },
      write(changes) {
        for (const [path, content] of changes) waiting.set(path, content)
        listen(true)
        clearTimeout(timer)
        timer = setTimeout(() => void write().catch(() => undefined), delay)
        return new Promise((resolve, reject) => settle.push({ resolve, reject }))
      },
      flush: () => write(),
      close: () => write(),
    }
  }

  async function folderKey(folder: FileSystemDirectoryHandle): Promise<string> {
    for (const saved of await projects()) {
      if (saved.folder !== undefined && (await saved.folder.isSameEntry(folder))) return saved.key
    }
    const key = newKey()
    const transaction = database.transaction(PROJECTS, 'readwrite')
    const record: SavedProject = { key, name: folder.name, folder }
    transaction.objectStore(PROJECTS).put(record)
    await finished(transaction)
    return key
  }

  async function forget(key: string): Promise<void> {
    const transaction = database.transaction([FILES, PROJECTS], 'readwrite')
    transaction.objectStore(FILES).delete(filesOf(key))
    transaction.objectStore(PROJECTS).delete(key)
    await finished(transaction)
  }

  async function persist(): Promise<boolean> {
    const storage = navigator.storage as StorageManager | undefined
    if (storage === undefined || typeof storage.persist !== 'function') return false
    if (await storage.persisted()) return true
    const read = database.transaction(SETTINGS, 'readonly')
    if ((await done(read.objectStore(SETTINGS).get('persist-asked'))) === true) return false
    const kept = await storage.persist()
    const transaction = database.transaction(SETTINGS, 'readwrite')
    transaction.objectStore(SETTINGS).put(true, 'persist-asked')
    await finished(transaction)
    return kept
  }

  async function estimate(): Promise<{ usage: number; quota: number } | null> {
    const storage = navigator.storage as StorageManager | undefined
    if (storage === undefined || typeof storage.estimate !== 'function') return null
    const { usage, quota } = await storage.estimate()
    return usage === undefined || quota === undefined ? null : { usage, quota }
  }

  return {
    store,
    projects,
    folderKey,
    forget,
    persist,
    estimate,
    close: () => database.close(),
  }
}
