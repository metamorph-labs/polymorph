import { bundle, encodeLink, textOf, toFiles, toStore, unbundle } from '@polymorph/project'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { REGISTRY } from '../../registry'
import { openAutosave } from '../storage/autosave'
import { folderStore } from '../storage/folder'
import { smallProject } from '../storage/project.fixture'
import { saveMark } from './project-store'
import { createSession, type Notice, type Session, type SessionPlatform } from './session'

/**
 * Studio's session in a real browser: New, Open and Save in each way a project is kept, the
 * browser's own copy, a project open in two tabs, a change made to the folder outside Studio and
 * a link. The browser's private file system (`navigator.storage.getDirectory()`) stands in for a
 * folder the person picks, a `File` made here for the project file they choose, and a database of
 * each test's own for the browser's copies.
 */

const folders: string[] = []
const databases: string[] = []
const sessions: Session[] = []

afterEach(async () => {
  for (const session of sessions.splice(0)) await session.close()
  const root = await navigator.storage.getDirectory()
  for (const name of folders.splice(0)) await root.removeEntry(name, { recursive: true })
  for (const name of databases.splice(0)) indexedDB.deleteDatabase(name)
  history.replaceState(history.state, '', `${location.pathname}${location.search}`)
})

/** A new, empty folder in the browser's private file system. */
async function scratch(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory()
  const name = `studio-session-${crypto.randomUUID()}`
  folders.push(name)
  return root.getDirectoryHandle(name, { create: true })
}

/** A folder that holds the small project, as Studio or an agent wrote it. */
async function folderWithProject(): Promise<FileSystemDirectoryHandle> {
  const handle = await scratch()
  await folderStore(handle).write(toStore(smallProject()))
  return handle
}

/** What a folder holds, read as Studio reads it. */
const filesIn = (handle: FileSystemDirectoryHandle) => folderStore(handle).read()

/** The project's name, as the manifest a folder holds says it. */
async function nameIn(handle: FileSystemDirectoryHandle): Promise<string> {
  const manifest = (await filesIn(handle)).get('project.json')
  return (JSON.parse(textOf(manifest!)!) as { name: string }).name
}

/** Writes a file into a folder as another program would. */
async function writeOutside(handle: FileSystemDirectoryHandle, path: string, text: string) {
  const file = await handle.getFileHandle(path, { create: true })
  const writable = await file.createWritable()
  await writable.write(text)
  await writable.close()
}

/** A session over the stand-ins, with a database of its own unless it shares `database`. */
function open(
  platform: Partial<SessionPlatform> = {},
  { database = `studio-session-${crypto.randomUUID()}`, saveDelay = 20 } = {},
) {
  if (!databases.includes(database)) databases.push(database)
  const notes: Notice[] = []
  const downloads: { name: string; file: Blob }[] = []
  const session = createSession({
    registry: REGISTRY,
    version: REGISTRY.version,
    notify: (notice) => notes.push(notice),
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

const state = (session: Session) => session.store.getSnapshot()
const rename = (session: Session, name: string) =>
  session.store.dispatch([{ type: 'project.rename', name }], { label: 'Rename the project' })

describe('a new project', () => {
  it('starts from a look and is kept in the browser a moment after each change', async () => {
    const { session, database } = open()
    await session.start()
    expect(
      await session.newProject({ kind: 'look', name: 'Brew', system: 'pastel', palette: 'ochre' }),
    ).toBe(true)
    expect(state(session).project?.manifest.name).toBe('Brew')
    expect(state(session).place).toEqual({ kind: 'none' })
    await vi.waitFor(() => expect(saveMark(state(session))).toEqual({ kind: 'browser' }))
    rename(session, 'Brew House')
    expect(saveMark(state(session))).toEqual({ kind: 'unsaved' })
    await vi.waitFor(() => expect(saveMark(state(session))).toEqual({ kind: 'browser' }))
    const copies = await openAutosave(database)
    const saved = await copies.projects()
    expect(saved.map((held) => held.name)).toEqual(['Brew House'])
    copies.close()
  })

  it('starts from the starter project, where the page has one', async () => {
    const { session } = open({ loadStarter: () => Promise.resolve(toFiles(smallProject())) })
    expect(session.hasStarter).toBe(true)
    expect(await session.newProject({ kind: 'starter', name: 'Courier' })).toBe(true)
    expect(state(session).project?.manifest.main).toEqual({ system: 'courier', palette: 'courier' })
    expect(Object.keys(state(session).project?.screens ?? {})).toEqual(['scr_welcome0'])
    expect(open().session.hasStarter).toBe(false)
  })
})

describe('a project kept in a folder', () => {
  it('saves a new project to a folder, then writes each change to it as the person works', async () => {
    const handle = await scratch()
    const { session } = open({ pickFolder: () => Promise.resolve(handle) })
    await session.newProject({ kind: 'look', name: 'Relay', system: 'plain', palette: 'neutral' })
    expect(await session.save()).toBe(true)
    expect(saveMark(state(session))).toEqual({
      kind: 'place',
      place: { kind: 'folder', name: handle.name },
    })
    const files = await filesIn(handle)
    expect([...files.keys()]).toEqual(
      expect.arrayContaining(['project.json', 'systems/relay.json', 'palettes/relay.json']),
    )
    rename(session, 'Courier')
    await vi.waitFor(async () => expect(await nameIn(handle)).toBe('Courier'))
    await vi.waitFor(() => expect(saveMark(state(session)).kind).toBe('place'))
    expect([...(await filesIn(handle)).keys()].some((path) => path.startsWith('history/'))).toBe(
      true,
    )
  })

  it('will not save over a project another folder already holds', async () => {
    const handle = await folderWithProject()
    const { session, notes } = open({ pickFolder: () => Promise.resolve(handle) })
    await session.newProject({ kind: 'look', name: 'Courier', system: 'plain', palette: 'neutral' })
    expect(await session.save()).toBe(false)
    expect(notes.at(-1)?.title).toBe(`${handle.name} already holds a project`)
    expect(await nameIn(handle)).toBe('Relay')
  })

  it('opens a project from its folder, saved there as it opens', async () => {
    const handle = await folderWithProject()
    const { session } = open({ pickFolder: () => Promise.resolve(handle) })
    expect(await session.openFolder()).toBe(true)
    expect(state(session).project?.manifest.name).toBe('Relay')
    expect(state(session).place).toEqual({ kind: 'folder', name: handle.name })
    expect(saveMark(state(session)).kind).toBe('place')
  })

  it('says so when the folder holds no project', async () => {
    const handle = await scratch()
    const { session, notes } = open({ pickFolder: () => Promise.resolve(handle) })
    expect(await session.openFolder()).toBe(false)
    expect(notes.at(-1)?.title).toBe(`There’s no project in ${handle.name}`)
    expect(state(session).project).toBeNull()
  })

  it('offers the folder again on return, and reopens it', async () => {
    const handle = await folderWithProject()
    const first = open({ pickFolder: () => Promise.resolve(handle) })
    await first.session.openFolder()
    await first.session.close()
    const { session } = open({}, { database: first.database })
    await session.start()
    const offered = state(session).recent
    expect(offered.map((held) => held.folder?.name)).toEqual([handle.name])
    expect(await session.reopen(offered[0]!)).toBe(true)
    expect(state(session).project?.manifest.name).toBe('Relay')
    expect(state(session).place).toEqual({ kind: 'folder', name: handle.name })
  })

  it('restores a project the browser keeps a copy of when it had no place', async () => {
    const first = open()
    await first.session.newProject({
      kind: 'look',
      name: 'Atlas',
      system: 'plain',
      palette: 'neutral',
    })
    await vi.waitFor(() => expect(saveMark(state(first.session)).kind).toBe('browser'))
    await first.session.close()
    const { session } = open({}, { database: first.database })
    await session.start()
    const [saved] = state(session).recent
    expect(saved?.name).toBe('Atlas')
    expect(await session.reopen(saved!)).toBe(true)
    expect(state(session).project?.manifest.name).toBe('Atlas')
  })
})

describe('a project kept in a project file', () => {
  const projectFile = () =>
    new File([bundle(toStore(smallProject()))], 'Relay.polymorph', { type: 'application/json' })

  it('opens a project file, and downloads it again on Save', async () => {
    const { session, downloads } = open({ chooseFile: () => Promise.resolve(projectFile()) })
    expect(await session.openFile()).toBe(true)
    expect(state(session).place).toEqual({ kind: 'file', name: 'Relay.polymorph' })
    rename(session, 'Courier')
    await vi.waitFor(() => expect(saveMark(state(session)).kind).toBe('browser'))
    expect(await session.save()).toBe(true)
    expect(downloads.map((download) => download.name)).toEqual(['Courier.polymorph'])
    const read = unbundle(await downloads[0]!.file.text())
    if ('faults' in read) throw new Error(read.faults[0]?.message)
    expect(textOf(read.files.get('project.json')!)).toContain('"Courier"')
    expect(saveMark(state(session))).toEqual({
      kind: 'place',
      place: { kind: 'file', name: 'Courier.polymorph' },
    })
  })

  it('saves a new project as a download where the browser cannot write a folder', async () => {
    const { session, downloads } = open({
      capabilities: { keeps: 'file', autosave: true, oneWriter: true, persist: false },
    })
    await session.newProject({ kind: 'look', name: 'Atlas', system: 'plain', palette: 'neutral' })
    expect(await session.save()).toBe(true)
    expect(downloads.map((download) => download.name)).toEqual(['Atlas.polymorph'])
    expect(saveMark(state(session)).kind).toBe('place')
  })

  it('says why a file that is not a project does not open', async () => {
    const bad = new File(['not a project'], 'notes.polymorph')
    const { session, notes } = open({ chooseFile: () => Promise.resolve(bad) })
    expect(await session.openFile()).toBe(false)
    expect(notes.at(-1)?.title).toBe('notes.polymorph doesn’t open')
  })

  it('downloads a copy of a folder project without moving it', async () => {
    const handle = await folderWithProject()
    const { session, downloads } = open({ pickFolder: () => Promise.resolve(handle) })
    await session.openFolder()
    await session.download()
    expect(downloads.map((download) => download.name)).toEqual(['Relay.polymorph'])
    expect(state(session).place).toEqual({ kind: 'folder', name: handle.name })
  })
})

describe('a project open in two tabs', () => {
  it('opens read-only in the second, follows the first, and takes over once it is let go', async () => {
    const handle = await folderWithProject()
    const writer = open({ pickFolder: () => Promise.resolve(handle) })
    await writer.session.openFolder()
    const reader = open(
      { pickFolder: () => Promise.resolve(handle) },
      { database: writer.database },
    )
    await reader.session.openFolder()
    expect(state(writer.session).writable).toBe(true)
    expect(state(reader.session).writable).toBe(false)
    expect(rename(reader.session, 'Nope').ok).toBe(false)

    rename(writer.session, 'Courier')
    await vi.waitFor(() => expect(state(reader.session).project?.manifest.name).toBe('Courier'))
    expect(state(reader.session).canTakeOver).toBe(false)

    await writer.session.close()
    await vi.waitFor(() => expect(state(reader.session).canTakeOver).toBe(true))
    expect(await reader.session.takeOver()).toBe(true)
    expect(state(reader.session).writable).toBe(true)
    expect(state(reader.session).project?.manifest.name).toBe('Courier')
    rename(reader.session, 'Atlas')
    await vi.waitFor(async () => expect(await nameIn(handle)).toBe('Atlas'))
  })
})

describe('a change made to the folder outside Studio', () => {
  /** The manifest the small project's folder holds, with another name. */
  async function renamedOutside(handle: FileSystemDirectoryHandle, name: string) {
    const manifest = JSON.parse(textOf((await filesIn(handle)).get('project.json')!)!) as {
      name: string
    }
    await writeOutside(
      handle,
      'project.json',
      `${JSON.stringify({ ...manifest, name }, null, 2)}\n`,
    )
  }

  it('is taken in as a step that undo takes back', async () => {
    const handle = await folderWithProject()
    const { session } = open({ pickFolder: () => Promise.resolve(handle) })
    await session.openFolder()
    await renamedOutside(handle, 'Outside')
    await vi.waitFor(() => expect(state(session).project?.manifest.name).toBe('Outside'))
    expect(state(session).history.past.at(-1)?.label).toBe('Changes made outside Studio')
    session.store.undo()
    expect(state(session).project?.manifest.name).toBe('Relay')
  })

  it('asks which version to keep where it meets a change Studio has not saved yet', async () => {
    const handle = await folderWithProject()
    const { session } = open({ pickFolder: () => Promise.resolve(handle) }, { saveDelay: 60_000 })
    await session.openFolder()
    rename(session, 'Mine')
    await renamedOutside(handle, 'Theirs')
    await vi.waitFor(() =>
      expect(state(session).outside?.conflicts.map((c) => c.path)).toEqual(['project.json']),
    )
    expect(state(session).project?.manifest.name).toBe('Mine')
    await session.resolveOutside({ 'project.json': 'theirs' })
    expect(state(session).outside).toBeNull()
    expect(state(session).project?.manifest.name).toBe('Theirs')
  })
})

describe('a link', () => {
  async function linkTo(): Promise<string> {
    const project = smallProject()
    const encoded = await encodeLink({
      kind: 'theme',
      system: { ...project.systems['plain']!, name: 'brew' },
      palette: { ...project.palettes['neutral']!, name: 'crema' },
    })
    if ('fault' in encoded) throw new Error(encoded.fault)
    return encoded.text
  }

  it('asks before it adds a theme to the open project, then clears the address bar', async () => {
    const handle = await folderWithProject()
    const { session } = open({ pickFolder: () => Promise.resolve(handle) })
    await session.openFolder()
    history.replaceState(history.state, '', `#open=${await linkTo()}`)
    await session.start()
    expect(location.hash).toBe('')
    expect(state(session).offer).toEqual({
      kind: 'theme',
      arrives: 'the system “brew” and the palette “crema”',
    })
    await session.acceptLink()
    expect(state(session).offer).toBeNull()
    expect(Object.keys(state(session).project?.systems ?? {}).sort()).toEqual(['brew', 'plain'])
    expect(state(session).history.past.at(-1)?.label).toBe('Add the look from a link')
  })

  it('starts a new project with the theme when none is open', async () => {
    const { session } = open()
    history.replaceState(history.state, '', `#open=${await linkTo()}`)
    await session.start()
    await session.acceptLink()
    expect(state(session).project?.manifest.main).toEqual({ system: 'brew', palette: 'crema' })
  })

  it('adds nothing when the person says no', async () => {
    const { session } = open()
    history.replaceState(history.state, '', `#open=${await linkTo()}`)
    await session.start()
    session.declineLink()
    expect(state(session).offer).toBeNull()
    expect(state(session).project).toBeNull()
  })

  it('says why a link that does not read is refused', async () => {
    const { session, notes } = open()
    history.replaceState(history.state, '', '#open=v1.theme.broken')
    await session.start()
    expect(notes.at(-1)?.title).toBe('This link doesn’t open')
    expect(state(session).offer).toBeNull()
  })
})
