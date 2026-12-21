import type { HandoffFile } from './files'
import { SAVED_FOLDER } from './paths'

/**
 * A handoff saved into a folder the designer picks, such as a developer's repository: its files
 * go under `handoff/` there. A file of the same name is replaced, after the designer agrees, and
 * nothing else in the folder is touched. Saved into the folder a project is kept in, the handoff
 * sits beside the project's own files, which Studio alone reads, so it is no change to the
 * project.
 */

/** The folder picker, where the browser has one. */
type DirectoryPicker = (options?: {
  id?: string
  mode?: 'read' | 'readwrite'
  startIn?: FileSystemHandle
}) => Promise<FileSystemDirectoryHandle>

/** The picker remembers where a handoff was last saved apart from where a project is kept. */
const PICKER_ID = 'polymorph-handoff'

/**
 * Asks the person for a folder to save a handoff into, starting in `startIn` when given. Resolves
 * `null` when they close the picker, and when the browser has no picker. Call it from a click.
 */
export async function pickHandoffFolder(
  startIn?: FileSystemDirectoryHandle | null,
): Promise<FileSystemDirectoryHandle | null> {
  const picker = (globalThis as { showDirectoryPicker?: DirectoryPicker }).showDirectoryPicker
  if (picker === undefined) return null
  try {
    return await picker({
      id: PICKER_ID,
      mode: 'readwrite',
      ...(startIn === undefined || startIn === null ? {} : { startIn }),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return null
    throw error
  }
}

/** A path's folders and its file's name, refused when it would leave the handoff's folder. */
function parts(path: string): { folders: string[]; name: string } {
  const names = path.split('/')
  if (names.some((name) => name === '' || name === '.' || name === '..')) {
    throw new Error(`\`${path}\` is no path inside the handoff`)
  }
  return { folders: names.slice(0, -1), name: names.at(-1) as string }
}

const missing = (error: unknown) =>
  error instanceof DOMException &&
  (error.name === 'NotFoundError' || error.name === 'TypeMismatchError')

/** The handoff's files the folder already holds under `handoff/`, by their paths there. */
export async function filesThere(
  root: FileSystemDirectoryHandle,
  files: readonly HandoffFile[],
): Promise<string[]> {
  let base: FileSystemDirectoryHandle
  try {
    base = await root.getDirectoryHandle(SAVED_FOLDER)
  } catch (error) {
    if (missing(error)) return []
    throw error
  }
  const found: string[] = []
  for (const file of files) {
    const { folders, name } = parts(file.path)
    try {
      let folder = base
      for (const each of folders) folder = await folder.getDirectoryHandle(each)
      await folder.getFileHandle(name)
      found.push(file.path)
    } catch (error) {
      if (!missing(error)) throw error
    }
  }
  return found
}

/** Writes the files under `handoff/`, each at its path, making the folders that are missing. */
export async function writeHandoff(
  root: FileSystemDirectoryHandle,
  files: readonly HandoffFile[],
): Promise<void> {
  const base = await root.getDirectoryHandle(SAVED_FOLDER, { create: true })
  for (const file of files) {
    const { folders, name } = parts(file.path)
    let folder = base
    for (const each of folders) folder = await folder.getDirectoryHandle(each, { create: true })
    const writable = await (await folder.getFileHandle(name, { create: true })).createWritable()
    await writable.write(
      typeof file.contents === 'string' ? file.contents : new Uint8Array(file.contents),
    )
    await writable.close()
  }
}
