import {
  bundle,
  BUNDLE_EXTENSION,
  MANIFEST_FILE,
  projectFileName,
  sizeFault,
  textOf,
  unbundle,
  UnreadableProject,
  withChanges,
  type FileChanges,
  type FileContent,
  type ProjectStore,
} from '@polymorph/project'

/**
 * A project kept in one project file (`<name>.polymorph`, the core's `bundle`), for a browser that
 * cannot write to a folder: Firefox and Safari. The person opens the file through the page's file
 * input, and each save downloads the whole file again. The page saves when the person asks, since
 * each save is a download, and the browser's own copy (`autosave.ts`) keeps the work in between.
 *
 * The file holds every file the store is given, the history included, so a project kept this way
 * keeps its named versions. A page that sends a copy without them leaves the history's paths out
 * of what it writes.
 */

/** A project kept in one project file. */
export interface FileStore extends ProjectStore {
  kind: 'file'
  /** The name of the file it was opened from, or of the file the next save downloads. */
  readonly name: string
}

export interface FileStoreOptions {
  /** Hands the project file to the person. A download through a link unless given. */
  download?: (name: string, file: Blob) => void
}

/** The media type of a project file, which is JSON. */
const MEDIA_TYPE = 'application/json'

/**
 * Downloads a file the page made: a link to it, clicked. The browser saves it in the person's
 * downloads, and renames it if a file there has the name.
 */
export function downloadFile(name: string, file: Blob): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.rel = 'noopener'
  link.hidden = true
  // In the document while it is clicked, as older Firefox requires; it leaves at once.
  document.body.append(link)
  link.click()
  link.remove()
  // Firefox starts the download after the click returns, so the address stays valid a while.
  setTimeout(() => URL.revokeObjectURL(url), 40_000)
}

/**
 * Asks the person for a project file through `input`, a file input the page draws or keeps
 * hidden. Resolves the file they chose, or `null` when they close the chooser. Call it from a
 * click or a key press: the browser opens no chooser the person did not ask for.
 */
export function chooseProjectFile(input: HTMLInputElement): Promise<File | null> {
  input.type = 'file'
  input.accept = `${BUNDLE_EXTENSION},${MEDIA_TYPE}`
  input.multiple = false
  input.value = ''
  return new Promise((resolve) => {
    const done = (file: File | null) => {
      input.removeEventListener('change', onChange)
      input.removeEventListener('cancel', onCancel)
      resolve(file)
    }
    const onChange = () => done(input.files?.[0] ?? null)
    const onCancel = () => done(null)
    input.addEventListener('change', onChange)
    input.addEventListener('cancel', onCancel)
    input.click()
  })
}

/** The project's name, as the manifest among `files` says it, for the file's name. */
function nameIn(files: ReadonlyMap<string, FileContent>): string | undefined {
  const manifest = files.get(MANIFEST_FILE)
  const text = manifest === undefined ? null : textOf(manifest)
  if (text === null) return undefined
  try {
    const name = (JSON.parse(text) as { name?: unknown }).name
    return typeof name === 'string' ? name : undefined
  } catch {
    return undefined
  }
}

/**
 * The store of a project kept in one file: `source`, the file the person opened, or `null` for a
 * project that has no file yet. A save downloads the file under the project's name.
 */
export function fileStore(source: File | null, options: FileStoreOptions = {}): FileStore {
  const download = options.download ?? downloadFile
  let files: Map<string, FileContent> | null = null
  let name = source?.name ?? projectFileName('')

  async function opened(): Promise<Map<string, FileContent>> {
    if (files !== null) return files
    if (source === null) {
      files = new Map()
      return files
    }
    // Refused before it is read: a file larger than a project may be is not loaded at all.
    const tooLarge = sizeFault('project', source.size)
    if (tooLarge !== null) throw new UnreadableProject([{ file: '', path: '$', message: tooLarge }])
    const read = unbundle(await source.text())
    if ('faults' in read) throw new UnreadableProject(read.faults)
    files = read.files
    return files
  }

  return {
    kind: 'file',
    get name() {
      return name
    },
    read: async () => new Map(await opened()),
    write: async (changes: FileChanges) => {
      const next = withChanges(await opened(), changes)
      const sorted = new Map([...next].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      const text = bundle(sorted)
      files = next
      name = projectFileName(nameIn(next) ?? '')
      download(name, new Blob([text], { type: MEDIA_TYPE }))
    },
  }
}
