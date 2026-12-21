import { NO_TEST_FOLDER } from '@polymorph/conformance/engines'
import { diffFiles, toFiles } from '@polymorph/project'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { openAutosave, type Autosave } from './autosave'
import { folderStore } from './folder'
import { smallProject } from './project.fixture'

/**
 * The browser's own copy of each open project, in a real browser's IndexedDB. Each test opens a
 * database of its own and deletes it after.
 */

const opened: { name: string; autosave: Autosave }[] = []
const folders: string[] = []

/** A database of copies of this test's own. */
async function database(name = `studio-autosave-${crypto.randomUUID()}`): Promise<Autosave> {
  const autosave = await openAutosave(name)
  opened.push({ name, autosave })
  return autosave
}

/** A folder in the browser's private file system. */
async function scratch(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory()
  const name = `studio-autosave-${crypto.randomUUID()}`
  folders.push(name)
  return root.getDirectoryHandle(name, { create: true })
}

afterEach(async () => {
  vi.restoreAllMocks()
  const all = opened.splice(0)
  // Every connection closes before a database is deleted, which waits for them.
  for (const { autosave } of all) autosave.close()
  for (const name of new Set(all.map((entry) => entry.name))) {
    await new Promise((resolve) => {
      const request = indexedDB.deleteDatabase(name)
      request.addEventListener('success', resolve)
      request.addEventListener('error', resolve)
    })
  }
  if (folders.length > 0) {
    const root = await navigator.storage.getDirectory()
    for (const name of folders.splice(0)) await root.removeEntry(name, { recursive: true })
  }
})

const nothing = { added: [], changed: [], removed: [] }

describe('the browser’s copy of a project', () => {
  it('waits for a pause in the changes, then keeps them all', async () => {
    const name = `studio-autosave-${crypto.randomUUID()}`
    const autosave = await database(name)
    const store = autosave.store('relay', { delay: 100 })
    const files = toFiles(smallProject())
    const first = store.write(files)
    const second = store.write(new Map([['canvas.json', '{"frames":[]}\n']]))
    // Another tab's view of the database: nothing yet, while the changes go on.
    const other = await database(name)
    expect((await other.store('relay').read()).size).toBe(0)
    // This store's own read already holds what is waiting.
    expect((await store.read()).get('canvas.json')).toBe('{"frames":[]}\n')
    await Promise.all([first, second])
    const kept = await other.store('relay').read()
    expect(diffFiles(new Map([...files, ['canvas.json', '{"frames":[]}\n']]), kept)).toEqual(
      nothing,
    )
    expect(kept.get('assets/images/logo.png')).toEqual(files.get('assets/images/logo.png'))
  })

  it('writes at once when asked, and removes the files that went', async () => {
    const autosave = await database()
    const store = autosave.store('relay', { delay: 60_000 })
    void store.write(toFiles(smallProject()))
    await store.flush()
    void store.write(new Map([['comments.json', null]]))
    await store.flush()
    const kept = await autosave.store('relay').read()
    expect(kept.has('comments.json')).toBe(false)
    expect(kept.has('project.json')).toBe(true)
  })

  it('writes what is waiting when the page is hidden or closed', async () => {
    const autosave = await database()
    const store = autosave.store('relay', { delay: 60_000 })
    const written = store.write(toFiles(smallProject()))
    window.dispatchEvent(new Event('pagehide'))
    await written
    expect((await autosave.store('relay').read()).size).toBe(toFiles(smallProject()).size)
    await store.close()
  })

  it('keeps each project apart, and forgets one when asked', async () => {
    const autosave = await database()
    const relay = autosave.store('relay', { delay: 0 })
    const other = autosave.store('other', { delay: 0 })
    await Promise.all([
      relay.write(toFiles(smallProject())),
      other.write(new Map([['project.json', '{"name":"Other"}\n']])),
    ])
    expect((await autosave.store('other').read()).size).toBe(1)
    await autosave.forget('relay')
    expect((await autosave.store('relay').read()).size).toBe(0)
    expect((await autosave.projects()).map((project) => project.key)).toEqual(['other'])
  })

  it('lists the projects it holds by name, the most recently saved first', async () => {
    const autosave = await database()
    await autosave.store('relay', { delay: 0 }).write(toFiles(smallProject()))
    await new Promise((resolve) => setTimeout(resolve, 5))
    const ledger = autosave.store('ledger', { delay: 0 })
    await ledger.write(new Map([['project.json', '{"name":"Ledger"}\n']]))
    const projects = await autosave.projects()
    expect(projects.map(({ key, name }) => [key, name])).toEqual([
      ['ledger', 'Ledger'],
      ['relay', 'Relay'],
    ])
    expect(Date.parse(projects[0]?.savedAt ?? '')).toBeGreaterThan(
      Date.parse(projects[1]?.savedAt ?? ''),
    )
    // A save that leaves the manifest alone keeps the name.
    await ledger.write(new Map([['canvas.json', '{}\n']]))
    expect((await autosave.projects())[0]?.name).toBe('Ledger')
  })
})

describe('a project kept in a folder, remembered', () => {
  it.skipIf(NO_TEST_FOLDER)(
    'gives one folder one key, and keeps the folder to reopen',
    async () => {
      const name = `studio-autosave-${crypto.randomUUID()}`
      const autosave = await database(name)
      const folder = await scratch()
      const key = await autosave.folderKey(folder)
      expect(await autosave.folderKey(folder)).toBe(key)
      expect(await autosave.folderKey(await scratch())).not.toBe(key)

      await folderStore(folder).write(toFiles(smallProject()))
      // A later visit: the handle comes back from the database and reads the folder.
      autosave.close()
      const later = await database(name)
      const saved = (await later.projects()).find((project) => project.key === key)
      expect(saved?.name).toBe(folder.name)
      expect(saved?.folder).toBeDefined()
      expect(await saved?.folder?.isSameEntry(folder)).toBe(true)
      const files = await folderStore(saved?.folder as FileSystemDirectoryHandle).read()
      expect(diffFiles(toFiles(smallProject()), files)).toEqual(nothing)
    },
  )
})

describe('the browser’s storage', () => {
  it('is asked to persist once, and never again after a refusal', async () => {
    const autosave = await database()
    vi.spyOn(navigator.storage, 'persisted').mockResolvedValue(false)
    const persist = vi.spyOn(navigator.storage, 'persist').mockResolvedValue(false)
    expect(await autosave.persist()).toBe(false)
    expect(await autosave.persist()).toBe(false)
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('is not asked when it already persists', async () => {
    const autosave = await database()
    vi.spyOn(navigator.storage, 'persisted').mockResolvedValue(true)
    const persist = vi.spyOn(navigator.storage, 'persist')
    expect(await autosave.persist()).toBe(true)
    expect(persist).not.toHaveBeenCalled()
  })

  it('says how much of it Studio uses', async () => {
    const estimate = await (await database()).estimate()
    expect(estimate?.quota).toBeGreaterThan(0)
    expect(estimate?.usage).toBeGreaterThanOrEqual(0)
  })
})
