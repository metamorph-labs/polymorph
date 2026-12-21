import { NO_TEST_FOLDER } from '@polymorph/conformance/engines'
import { diffFiles, fromFiles, toFiles, UnreadableProject } from '@polymorph/project'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { REGISTRY } from '../../registry'
import { canPickFolder, folderPermission, folderStore, pickFolder } from './folder'
import { smallProject } from './project.fixture'

/**
 * A project kept in a folder, in a real browser. The browser's private file system
 * (`navigator.storage.getDirectory()`) stands in for a folder the person picks: it is the same
 * `FileSystemDirectoryHandle`, with leave to write granted, and no picker opens.
 */

const made: string[] = []

/** A new, empty folder in the browser's private file system. */
async function scratch(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory()
  const name = `studio-folder-${crypto.randomUUID()}`
  made.push(name)
  return root.getDirectoryHandle(name, { create: true })
}

afterEach(async () => {
  vi.unstubAllGlobals()
  // A test that made no folder does not reach the private file system (`NO_TEST_FOLDER`).
  if (made.length > 0) {
    const root = await navigator.storage.getDirectory()
    for (const name of made.splice(0)) await root.removeEntry(name, { recursive: true })
  }
})

/** The folder a path is in, made as needed. */
async function folderAt(root: FileSystemDirectoryHandle, path: string) {
  const parts = path.split('/')
  const name = parts.pop() as string
  let folder = root
  for (const part of parts) folder = await folder.getDirectoryHandle(part, { create: true })
  return { folder, name }
}

/** Writes a file as another program would, outside the store. */
async function put(root: FileSystemDirectoryHandle, path: string, text: string) {
  const { folder, name } = await folderAt(root, path)
  const writable = await (await folder.getFileHandle(name, { create: true })).createWritable()
  await writable.write(text)
  await writable.close()
}

/** The file at a path, or `null` when there is none. */
async function fileAt(root: FileSystemDirectoryHandle, path: string): Promise<File | null> {
  try {
    const { folder, name } = await folderAt(root, path)
    return await (await folder.getFileHandle(name)).getFile()
  } catch {
    return null
  }
}

const nothing = { added: [], changed: [], removed: [] }

describe('a project kept in a folder', () => {
  it.skipIf(NO_TEST_FOLDER)(
    'writes a project’s files and reads them back as the same project',
    async () => {
      const folder = await scratch()
      const files = toFiles(smallProject())
      await folderStore(folder).write(files)
      const read = await folderStore(folder).read()
      expect(diffFiles(files, read)).toEqual(nothing)
      const checked = fromFiles(read, REGISTRY)
      if ('faults' in checked) throw new Error(JSON.stringify(checked.faults, null, 2))
      expect(diffFiles(toFiles(checked.project), files)).toEqual(nothing)
    },
  )

  it.skipIf(NO_TEST_FOLDER)('reads and writes only the files a project holds', async () => {
    const folder = await scratch()
    await put(folder, 'README.md', '# Relay')
    await put(folder, 'systems/plain.md', 'Notes on the system.')
    await put(folder, '.git/HEAD', 'ref: refs/heads/main')
    await put(folder, 'assets/images/.DS_Store', 'Finder')
    const store = folderStore(folder)
    await store.write(toFiles(smallProject()))
    const read = await store.read()
    expect([...read.keys()].filter((path) => !toFiles(smallProject()).has(path))).toEqual([])
    await expect(store.write(new Map([['README.md', 'gone']]))).rejects.toThrow(
      '`README.md` is not a file of a project',
    )
    await expect((await fileAt(folder, 'README.md'))?.text()).resolves.toBe('# Relay')
    expect(await fileAt(folder, '.git/HEAD')).not.toBeNull()
  })

  it.skipIf(NO_TEST_FOLDER)(
    'writes only the files it is given, and removes the ones given as gone',
    async () => {
      const folder = await scratch()
      const store = folderStore(folder)
      await store.write(toFiles(smallProject()))
      const system = await fileAt(folder, 'systems/plain.json')
      await new Promise((resolve) => setTimeout(resolve, 20))
      await store.write(
        new Map([
          ['project.json', '{}\n'],
          ['comments.json', null],
          ['screens/missing.json', null],
        ]),
      )
      expect((await fileAt(folder, 'systems/plain.json'))?.lastModified).toBe(system?.lastModified)
      await expect((await fileAt(folder, 'project.json'))?.text()).resolves.toBe('{}\n')
      expect(await fileAt(folder, 'comments.json')).toBeNull()
    },
  )

  it.skipIf(NO_TEST_FOLDER)(
    'creates the folders a file needs, and writes bytes as they are',
    async () => {
      const folder = await scratch()
      const bytes = new Uint8Array([0, 1, 2, 255])
      await folderStore(folder).write(new Map([['assets/fonts/display.woff2', bytes]]))
      const file = await fileAt(folder, 'assets/fonts/display.woff2')
      expect(new Uint8Array((await file?.arrayBuffer()) ?? new ArrayBuffer(0))).toEqual(bytes)
    },
  )

  it.skipIf(NO_TEST_FOLDER)(
    'reports the files changed outside, and not the ones it wrote',
    async () => {
      const folder = await scratch()
      const store = folderStore(folder)
      await store.write(toFiles(smallProject()))
      await store.read()
      expect((await store.check()).size).toBe(0)
      await store.write(new Map([['project.json', '{"name":"Ours"}\n']]))
      expect((await store.check()).size).toBe(0)

      await put(folder, 'screens/added.json', '{"added":true}\n')
      await put(folder, 'canvas.json', '{"frames":[]}\n')
      await folder.removeEntry('comments.json')
      await put(folder, 'README.md', 'Not the project’s.')
      const changes = await store.check()
      expect([...changes.keys()].sort()).toEqual([
        'canvas.json',
        'comments.json',
        'screens/added.json',
      ])
      expect(new TextDecoder().decode(changes.get('screens/added.json') as Uint8Array)).toBe(
        '{"added":true}\n',
      )
      expect(changes.get('comments.json')).toBeNull()
      expect((await store.check()).size).toBe(0)
    },
  )

  it.skipIf(NO_TEST_FOLDER)(
    'watches for outside changes when the window gains focus, and every interval',
    async () => {
      const folder = await scratch()
      const store = folderStore(folder, { interval: 50 })
      await store.write(toFiles(smallProject()))
      await store.read()
      const heard = vi.fn()
      const stop = store.watch(heard)
      await put(folder, 'screens/added.json', '{}\n')
      window.dispatchEvent(new Event('focus'))
      await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(1))
      expect([...(heard.mock.calls[0]?.[0] as Map<string, unknown>).keys()]).toEqual([
        'screens/added.json',
      ])
      // The interval finds the next change with no focus.
      await put(folder, 'screens/added.json', '{"again":true}\n')
      await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(2))
      stop()
      await put(folder, 'screens/added.json', '{"after":"stop"}\n')
      window.dispatchEvent(new Event('focus'))
      await new Promise((resolve) => setTimeout(resolve, 200))
      expect(heard).toHaveBeenCalledTimes(2)
    },
  )

  it.skipIf(NO_TEST_FOLDER)(
    'refuses a folder whose project files are larger than a project may be',
    async () => {
      const folder = await scratch()
      await folderStore(folder).write(toFiles(smallProject()))
      const read = folderStore(folder, { limit: 64 }).read()
      await expect(read).rejects.toBeInstanceOf(UnreadableProject)
      await expect(read).rejects.toThrow(
        'a project may be at most 64 bytes, and the folder’s project files hold more',
      )
    },
  )

  it.skipIf(NO_TEST_FOLDER)('counts the history apart from the project’s files', async () => {
    const folder = await scratch()
    const files = toFiles(smallProject())
    const size = [...files.values()].reduce(
      (sum, content) => sum + (typeof content === 'string' ? content.length : content.byteLength),
      0,
    )
    await folderStore(folder).write(files)
    await folderStore(folder).write(new Map([['history/log/1.json', 'x'.repeat(size)]]))
    // Each is under the limit, and the two together are over it.
    expect((await folderStore(folder, { limit: size + 10 }).read()).size).toBe(files.size + 1)
    await put(folder, 'history/snapshots/0.json', 'x'.repeat(20))
    await expect(folderStore(folder, { limit: size + 10 }).read()).rejects.toThrow(
      'and its history holds more',
    )
  })
})

describe('leave to use a folder', () => {
  it.skipIf(NO_TEST_FOLDER)('is granted for a folder of the browser’s own', async () => {
    expect(await folderPermission(await scratch())).toBe(true)
  })

  it('is asked for again only when the page says to, and a refusal is no', async () => {
    const requestPermission = vi.fn(async () => 'granted' as PermissionState)
    const restored = {
      queryPermission: async () => 'prompt' as PermissionState,
      requestPermission,
    } as unknown as FileSystemDirectoryHandle
    expect(await folderPermission(restored)).toBe(false)
    expect(requestPermission).not.toHaveBeenCalled()
    expect(await folderPermission(restored, true)).toBe(true)
    requestPermission.mockRejectedValueOnce(new DOMException('No gesture.', 'SecurityError'))
    expect(await folderPermission(restored, true)).toBe(false)
  })
})

describe('picking a folder', () => {
  it.skipIf(NO_TEST_FOLDER)(
    'gives the folder the person picked, and nothing when they close the picker',
    async () => {
      const folder = await scratch()
      const picker = vi.fn(async () => folder)
      vi.stubGlobal('showDirectoryPicker', picker)
      expect(canPickFolder()).toBe(true)
      expect(await pickFolder()).toBe(folder)
      expect(picker).toHaveBeenCalledWith({ id: 'polymorph-project', mode: 'readwrite' })
      picker.mockRejectedValueOnce(new DOMException('Closed.', 'AbortError'))
      expect(await pickFolder()).toBeNull()
      vi.stubGlobal('showDirectoryPicker', undefined)
      expect(canPickFolder()).toBe(false)
      expect(await pickFolder()).toBeNull()
    },
  )
})
