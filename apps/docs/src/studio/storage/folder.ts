import {
  isHistoryPath,
  isProjectPath,
  LIMITS,
  MANIFEST_FILE,
  PROJECT_FOLDERS,
  readableSize,
  UnreadableProject,
  type FileChanges,
  type FileContent,
  type ProjectStore,
} from '@polymorph/project'

/**
 * A project kept in a folder on the computer, through the File System Access API: the folder the
 * person picks in Chrome or Edge (`showDirectoryPicker`), or any other `FileSystemDirectoryHandle`,
 * such as the browser's private file system, which the tests use.
 *
 * The store reads and writes only the paths the project's layout names (`isProjectPath`), so a
 * project kept in a repository's `design/` folder leaves the repository alone. It writes each
 * changed file whole, through a writable stream the browser swaps in when it closes, so another
 * program never reads half a file. It watches for changes made outside, by an agent or an editor,
 * by comparing each file's last-modified time and size every two seconds while the page is in
 * view and whenever the window gains focus, and it reads only the files that changed.
 */

/** What the File System Access API adds to a handle beyond the DOM library's types. */
interface PermissionHandle {
  queryPermission?(descriptor: { mode: 'read' | 'readwrite' }): Promise<PermissionState>
  requestPermission?(descriptor: { mode: 'read' | 'readwrite' }): Promise<PermissionState>
}

/** The folder picker, where the browser has one. */
type DirectoryPicker = (options?: {
  id?: string
  mode?: 'read' | 'readwrite'
}) => Promise<FileSystemDirectoryHandle>

/** A folder's entries, which the DOM library types only with its async-iterable part. */
const entriesOf = (folder: FileSystemDirectoryHandle) =>
  (folder as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }).entries()

/** The id the picker remembers its last folder by, so it opens where the person was. */
const PICKER_ID = 'polymorph-project'

/** Whether this browser lets a page pick a folder to read and write. */
export const canPickFolder = (scope: object = globalThis): boolean =>
  typeof (scope as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'

/**
 * Asks the person for a folder to keep a project in, with leave to write to it. Resolves `null`
 * when they close the picker, and when the browser has no picker. Call it from a click or a key
 * press: the browser refuses a picker the person did not ask for.
 */
export async function pickFolder(): Promise<FileSystemDirectoryHandle | null> {
  const picker = (globalThis as { showDirectoryPicker?: DirectoryPicker }).showDirectoryPicker
  if (picker === undefined) return null
  try {
    return await picker({ id: PICKER_ID, mode: 'readwrite' })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return null
    throw error
  }
}

/**
 * Whether the page may read and write the folder. A handle kept in the browser's storage across
 * visits comes back without that leave, and `ask` asks the person for it again, which the browser
 * allows only during a click or a key press ("Reopen Relay"). A handle the browser grants without
 * asking, such as one of the browser's private file system, has it always.
 */
export async function folderPermission(
  handle: FileSystemDirectoryHandle,
  ask = false,
): Promise<boolean> {
  const permission = handle as unknown as PermissionHandle
  if (typeof permission.queryPermission !== 'function') return true
  const descriptor = { mode: 'readwrite' } as const
  if ((await permission.queryPermission(descriptor)) === 'granted') return true
  if (!ask || typeof permission.requestPermission !== 'function') return false
  try {
    return (await permission.requestPermission(descriptor)) === 'granted'
  } catch {
    return false
  }
}

/** A project kept in a folder. */
export interface FolderStore extends ProjectStore {
  kind: 'folder'
  readonly handle: FileSystemDirectoryHandle
  /** The folder's name, as the person picked it. */
  readonly name: string
  /**
   * Looks for changes made outside now: each file whose time or size differs from what the store
   * last read or wrote, each new file and each removed one. A watch calls it on its own; a page
   * calls it when it wants an answer at once. It reads the files it reports, and nothing else.
   */
  check(): Promise<Map<string, FileContent | null>>
  watch(onChange: (changes: Map<string, FileContent | null>) => void): () => void
}

export interface FolderOptions {
  /** How often a watch looks for outside changes, in milliseconds. Two seconds unless given. */
  interval?: number
  /** The most bytes the project's files may hold together; the project limit unless given. */
  limit?: number
  /** Hears an error a watch meets, such as a folder the page may no longer read. */
  onError?: (error: unknown) => void
}

/** What the store knows of a file: enough to tell that it changed. */
interface Stat {
  lastModified: number
  size: number
}

const statOf = (file: File): Stat => ({ lastModified: file.lastModified, size: file.size })

/** The folder part and the name of a path. */
function splitPath(path: string): { folders: string[]; name: string } {
  const parts = path.split('/')
  const name = parts.pop() as string
  return { folders: parts, name }
}

/** Whether an error says that a file or a folder is not there. */
const isMissing = (error: unknown) =>
  error instanceof DOMException && (error.name === 'NotFoundError' || error.name === 'TypeError')

/** The store of a project kept in `handle`. Read it before watching it. */
export function folderStore(
  handle: FileSystemDirectoryHandle,
  options: FolderOptions = {},
): FolderStore {
  const interval = options.interval ?? 2000
  const limit = options.limit ?? LIMITS.project
  const stats = new Map<string, Stat>()
  /** Reads, writes and checks run one at a time, so a check never sees a write half done. */
  let queue: Promise<unknown> = Promise.resolve()
  const serial = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task)
    queue = run.catch(() => undefined)
    return run
  }

  /** Every file of the project in the folder, by path, found by walking only the layout's folders. */
  async function list(): Promise<Map<string, FileSystemFileHandle>> {
    const files = new Map<string, FileSystemFileHandle>()
    const folders = new Map<string, FileSystemDirectoryHandle>([['', handle]])
    const known = new Set<string>(PROJECT_FOLDERS)
    // The layout's folders come before the folders inside them, so each is found before it is walked.
    for (const folder of PROJECT_FOLDERS) {
      const directory = folders.get(folder)
      if (directory === undefined) continue
      for await (const [name, entry] of entriesOf(directory)) {
        const path = folder === '' ? name : `${folder}/${name}`
        if (entry.kind === 'directory') {
          if (known.has(path)) folders.set(path, entry as FileSystemDirectoryHandle)
        } else if (isProjectPath(path)) {
          files.set(path, entry as FileSystemFileHandle)
        }
      }
    }
    return files
  }

  /**
   * Refuses a folder whose project files hold more bytes together than a project may, before they
   * are read. The history is counted apart, since it has a limit of its own and a project with a
   * long history is no larger for it.
   */
  function guard(total: number, what: 'files' | 'history') {
    if (total <= limit) return
    const held = what === 'files' ? 'the folder’s project files hold' : 'its history holds'
    throw new UnreadableProject([
      {
        file: '',
        path: '$',
        message: `a project may be at most ${readableSize(limit)}, and ${held} more`,
      },
    ])
  }

  async function folderOf(
    folders: string[],
    create: boolean,
  ): Promise<FileSystemDirectoryHandle | null> {
    let directory = handle
    for (const folder of folders) {
      try {
        directory = await directory.getDirectoryHandle(folder, { create })
      } catch (error) {
        if (!create && isMissing(error)) return null
        throw error
      }
    }
    return directory
  }

  async function writeFile(path: string, content: FileContent) {
    const { folders, name } = splitPath(path)
    const directory = (await folderOf(folders, true)) as FileSystemDirectoryHandle
    const file = await directory.getFileHandle(name, { create: true })
    const writable = await file.createWritable()
    try {
      await writable.write(content as FileSystemWriteChunkType)
      await writable.close()
    } catch (error) {
      await writable.abort().catch(() => undefined)
      throw error
    }
    stats.set(path, statOf(await file.getFile()))
  }

  async function removeFile(path: string) {
    const { folders, name } = splitPath(path)
    const directory = await folderOf(folders, false)
    if (directory !== null) {
      try {
        await directory.removeEntry(name)
      } catch (error) {
        if (!isMissing(error)) throw error
      }
    }
    stats.delete(path)
  }

  const store: FolderStore = {
    kind: 'folder',
    handle,
    name: handle.name,

    read: () =>
      serial(async () => {
        const listed = await list()
        const sized: [string, File][] = []
        const totals = { files: 0, history: 0 }
        for (const [path, entry] of listed) {
          const file = await entry.getFile()
          const what = isHistoryPath(path) ? 'history' : 'files'
          totals[what] += file.size
          guard(totals[what], what)
          sized.push([path, file])
        }
        stats.clear()
        const files = new Map<string, FileContent>()
        for (const [path, file] of sized) {
          files.set(path, new Uint8Array(await file.arrayBuffer()))
          stats.set(path, statOf(file))
        }
        return files
      }),

    write: (changes: FileChanges) =>
      serial(async () => {
        for (const path of changes.keys()) {
          if (!isProjectPath(path)) throw new Error(`\`${path}\` is not a file of a project`)
        }
        // New and changed files first and the manifest after them, so the manifest never lists a
        // screen whose file is not written yet; removals last.
        const writes = [...changes].filter(
          (entry): entry is [string, FileContent] => entry[1] !== null,
        )
        writes.sort(([a], [b]) => Number(a === MANIFEST_FILE) - Number(b === MANIFEST_FILE))
        for (const [path, content] of writes) await writeFile(path, content)
        for (const [path, content] of changes) if (content === null) await removeFile(path)
      }),

    check: () =>
      serial(async () => {
        const listed = await list()
        const changes = new Map<string, FileContent | null>()
        for (const [path, entry] of listed) {
          const file = await entry.getFile()
          const now = statOf(file)
          const was = stats.get(path)
          if (was !== undefined && was.lastModified === now.lastModified && was.size === now.size) {
            continue
          }
          try {
            changes.set(path, new Uint8Array(await file.arrayBuffer()))
            stats.set(path, now)
          } catch {
            // The file changed again while it was read. The next check reads it.
          }
        }
        for (const path of [...stats.keys()]) {
          if (!listed.has(path)) {
            changes.set(path, null)
            stats.delete(path)
          }
        }
        return changes
      }),

    watch(onChange) {
      let timer: ReturnType<typeof setInterval> | undefined
      let stopped = false
      const tick = () => {
        store
          .check()
          .then((changes) => {
            if (!stopped && changes.size > 0) onChange(changes)
          })
          .catch((error: unknown) => options.onError?.(error))
      }
      const start = () => {
        if (timer === undefined && document.visibilityState === 'visible') {
          timer = setInterval(tick, interval)
        }
      }
      const stop = () => {
        clearInterval(timer)
        timer = undefined
      }
      const onVisibility = () => {
        if (document.visibilityState === 'visible') {
          tick()
          start()
        } else stop()
      }
      document.addEventListener('visibilitychange', onVisibility)
      window.addEventListener('focus', tick)
      start()
      return () => {
        stopped = true
        stop()
        document.removeEventListener('visibilitychange', onVisibility)
        window.removeEventListener('focus', tick)
      }
    },
  }
  return store
}
