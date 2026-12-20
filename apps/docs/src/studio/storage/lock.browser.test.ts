import { afterEach, describe, expect, it, vi } from 'vitest'

import { lockName, lockProject, type ProjectLock } from './lock'

/**
 * One tab writes a project at a time, in a real browser's Web Locks and `BroadcastChannel`. Two
 * holds in one page stand for two tabs: a lock is the origin's, and a channel's message reaches
 * every other channel of its name, in this page as in another tab.
 */

const held: ProjectLock[] = []

/** A tab's hold on the project under `key`. */
async function tab(key: string): Promise<ProjectLock> {
  const lock = await lockProject(key)
  held.push(lock)
  return lock
}

afterEach(() => {
  for (const lock of held.splice(0)) lock.release()
})

const key = () => crypto.randomUUID()

describe('one tab writes a project', () => {
  it('lets the first tab write and opens the project read-only in the next', async () => {
    const project = key()
    const first = await tab(project)
    const second = await tab(project)
    expect(first.writer).toBe(true)
    expect(second.writer).toBe(false)
    const lock = (await navigator.locks.query()).held?.find(
      (entry) => entry.name === lockName(project),
    )
    expect(lock?.mode).toBe('exclusive')
  })

  it('tells the read-only tab what the writing tab saved', async () => {
    const project = key()
    const writer = await tab(project)
    const reader = await tab(project)
    const heard = vi.fn()
    const own = vi.fn()
    reader.onSaved(heard)
    writer.onSaved(own)
    const bytes = new Uint8Array([1, 2, 3])
    writer.announce(
      new Map<string, string | Uint8Array | null>([
        ['project.json', '{}\n'],
        ['assets/images/logo.png', bytes],
        ['comments.json', null],
      ]),
    )
    // A read-only tab announces nothing.
    reader.announce(new Map([['project.json', 'ignored']]))
    await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(1))
    const changes = heard.mock.calls[0]?.[0] as Map<string, unknown>
    expect(changes.get('project.json')).toBe('{}\n')
    expect(changes.get('assets/images/logo.png')).toEqual(bytes)
    expect(changes.get('comments.json')).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(heard).toHaveBeenCalledTimes(1)
    expect(own).not.toHaveBeenCalled()
  })

  it('makes the read-only tab the writer when the writing tab lets go', async () => {
    const project = key()
    const writer = await tab(project)
    const reader = await tab(project)
    const promoted = vi.fn()
    reader.onWriter(promoted)
    writer.release()
    await vi.waitFor(() => expect(promoted).toHaveBeenCalledTimes(1))
    expect(reader.writer).toBe(true)
    // The next tab waits for this one.
    expect((await tab(project)).writer).toBe(false)
  })

  it('stops waiting for a project a read-only tab let go of', async () => {
    const project = key()
    const writer = await tab(project)
    const reader = await tab(project)
    const promoted = vi.fn()
    reader.onWriter(promoted)
    reader.release()
    writer.release()
    await vi.waitFor(async () => {
      const { held: locks = [], pending = [] } = await navigator.locks.query()
      expect([...locks, ...pending].some((lock) => lock.name === lockName(project))).toBe(false)
    })
    const next = await tab(project)
    expect(next.writer).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(promoted).not.toHaveBeenCalled()
    expect(reader.writer).toBe(false)
  })

  it('lets one tab write each of two projects', async () => {
    expect((await tab(key())).writer).toBe(true)
    expect((await tab(key())).writer).toBe(true)
  })
})
