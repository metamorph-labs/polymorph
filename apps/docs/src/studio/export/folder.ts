import { bytesOf, type ExportFile } from './files'

/**
 * Writes an export into the `export/` folder of the folder a project is kept in. A file of the
 * same name is replaced, and nothing else in the folder is touched: a person may keep files of
 * their own there. The project's own files are never in `export/`, and Studio reads only those,
 * so writing it is no change to the project.
 */

/** The folder an export is written into, beside the project's files. */
export const EXPORT_FOLDER = 'export'

/** The folder at a path under `root`, made where it is missing. */
async function folderAt(root: FileSystemDirectoryHandle, names: readonly string[]) {
  let folder = root
  for (const name of names) folder = await folder.getDirectoryHandle(name, { create: true })
  return folder
}

/** Writes the files under `export/`, each at its path. */
export async function writeExport(
  root: FileSystemDirectoryHandle,
  files: readonly ExportFile[],
): Promise<void> {
  const base = await folderAt(root, [EXPORT_FOLDER])
  for (const file of files) {
    const names = file.path.split('/')
    if (names.some((name) => name === '' || name === '.' || name === '..')) {
      throw new Error(`\`${file.path}\` is no path inside the export`)
    }
    const folder = await folderAt(base, names.slice(0, -1))
    const handle = await folder.getFileHandle(names.at(-1) as string, { create: true })
    const writable = await handle.createWritable()
    await writable.write(new Uint8Array(bytesOf(file)))
    await writable.close()
  }
}
