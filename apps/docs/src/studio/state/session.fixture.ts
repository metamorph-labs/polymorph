import { textOf, toStore } from '@polymorph/project'

import { REGISTRY } from '../../registry'
import { openAutosave } from '../storage/autosave'
import { folderStore } from '../storage/folder'
import { smallProject } from '../storage/project.fixture'
import { createSession, type Notice, type Session, type SessionPlatform } from './session'

/**
 * Stand-ins for what the browser offers a session, for the browser tests. The browser's private
 * file system (`navigator.storage.getDirectory()`) stands in for a folder the person picks, a
 * `File` a test makes for the project file they choose, and a database of each test's own for the
 * browser's copies. `cleanUp` removes what the tests made; call it after each test.
 */

const folders: string[] = []
const databases: string[] = []
const sessions: Session[] = []

/** Closes the sessions, removes the folders and databases, and clears the address bar's fragment. */
export async function cleanUp() {
  for (const session of sessions.splice(0)) await session.close()
  const root = await navigator.storage.getDirectory()
  for (const name of folders.splice(0)) await root.removeEntry(name, { recursive: true })
  for (const name of databases.splice(0)) indexedDB.deleteDatabase(name)
  history.replaceState(history.state, '', `${location.pathname}${location.search}`)
}

/** A new, empty folder in the browser's private file system. */
export async function scratch(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory()
  const name = `studio-session-${crypto.randomUUID()}`
  folders.push(name)
  return root.getDirectoryHandle(name, { create: true })
}

/** A folder that holds the small project, as Studio or an agent wrote it. */
export async function folderWithProject(): Promise<FileSystemDirectoryHandle> {
  const handle = await scratch()
  await folderStore(handle).write(toStore(smallProject()))
  return handle
}

/** What a folder holds, read as Studio reads it. */
export const filesIn = (handle: FileSystemDirectoryHandle) => folderStore(handle).read()

/** The project's name, as the manifest a folder holds says it. */
export async function nameIn(handle: FileSystemDirectoryHandle): Promise<string> {
  const manifest = (await filesIn(handle)).get('project.json')
  return (JSON.parse(textOf(manifest!)!) as { name: string }).name
}

/** Writes a file into a folder as another program would. */
export async function writeOutside(handle: FileSystemDirectoryHandle, path: string, text: string) {
  const file = await handle.getFileHandle(path, { create: true })
  const writable = await file.createWritable()
  await writable.write(text)
  await writable.close()
}

/**
 * A session over the stand-ins, with a database of its own unless it shares `database`. Its
 * notices are kept in `notes`, and handed to `notify` too when it is given.
 */
export function testSession(
  platform: Partial<SessionPlatform> = {},
  {
    database = `studio-session-${crypto.randomUUID()}`,
    saveDelay = 20,
    notify,
  }: { database?: string; saveDelay?: number; notify?: (notice: Notice) => void } = {},
) {
  if (!databases.includes(database)) databases.push(database)
  const notes: Notice[] = []
  const downloads: { name: string; file: Blob }[] = []
  const session = createSession({
    registry: REGISTRY,
    version: REGISTRY.version,
    notify: (notice) => {
      notes.push(notice)
      notify?.(notice)
    },
    saveDelay,
    platform: {
      capabilities: { keeps: 'folder', autosave: true, oneWriter: true, persist: false },
      openAutosave: () => openAutosave(database),
      pickFolder: () => Promise.resolve(null),
      folderPermission: () => Promise.resolve(true),
      chooseFile: () => Promise.resolve(null),
      download: (name, file) => downloads.push({ name, file }),
      watchInterval: 40,
      loadStarter: null,
      ...platform,
    },
  })
  sessions.push(session)
  return { session, notes, downloads, database }
}
