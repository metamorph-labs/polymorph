import type { FileChanges, FileContent } from '@polymorph/project'

/**
 * One tab writes a project at a time.
 *
 * Two tabs that write one folder would each overwrite the other's work, so the first tab to open
 * a project takes a Web Lock named for it, and keeps it while the project is open. A tab that
 * opens the project while another holds the lock opens it read-only: it hears each save the
 * writing tab announces on a `BroadcastChannel` of the same name, and it becomes the writer when
 * the writing tab closes the project or the tab, which frees the lock.
 *
 * A project is named by the key the browser's copy keeps it under (`autosave.ts`), which is the
 * same for every tab that opens the same folder. A browser without Web Locks lets every tab write.
 */

/** The prefix of the lock's name and the channel's. */
const PREFIX = 'polymorph-project:'

/** What the writing tab says on the channel after each save. */
interface Saved {
  kind: 'saved'
  changes: Map<string, FileContent | null>
}

/** A tab's hold on a project. */
export interface ProjectLock {
  /** Whether this tab writes the project. A read-only tab becomes the writer when the lock frees. */
  readonly writer: boolean
  /** Tells the tabs that follow the project what this tab saved. */
  announce(changes: FileChanges): void
  /** Hears what the writing tab saved; returns the function that stops listening. */
  onSaved(listener: (changes: Map<string, FileContent | null>) => void): () => void
  /** Hears the moment this read-only tab becomes the writer; returns the function that stops. */
  onWriter(listener: () => void): () => void
  /** Lets go of the project: frees the lock, or stops waiting for it, and closes the channel. */
  release(): void
}

/** The lock's name and the channel's, for the project under `key`. */
export const lockName = (key: string): string => `${PREFIX}${key}`

/**
 * Takes the project under `key` for this tab if no other tab holds it; otherwise opens it for
 * reading and waits for the lock.
 */
export async function lockProject(key: string): Promise<ProjectLock> {
  const name = lockName(key)
  const locks = (navigator as Navigator & { locks?: LockManager }).locks
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(name) : null
  const saved = new Set<(changes: Map<string, FileContent | null>) => void>()
  const promoted = new Set<() => void>()
  let writer = false
  let released = false
  let free: () => void = () => {}
  const held = new Promise<void>((resolve) => {
    free = resolve
  })
  const waiting = new AbortController()

  channel?.addEventListener('message', (event: MessageEvent<Saved>) => {
    if (writer || event.data.kind !== 'saved') return
    for (const listener of saved) listener(event.data.changes)
  })

  if (locks === undefined) {
    writer = true
  } else {
    writer = await new Promise<boolean>((resolve) => {
      locks
        .request(name, { ifAvailable: true }, async (lock) => {
          resolve(lock !== null)
          if (lock !== null) await held
        })
        .catch(() => resolve(false))
    })
    if (!writer) {
      locks
        .request(name, { signal: waiting.signal }, async () => {
          if (released) return
          writer = true
          for (const listener of promoted) listener()
          await held
        })
        .catch(() => undefined)
    }
  }

  return {
    get writer() {
      return writer
    },
    announce(changes) {
      if (!writer || released || channel === null) return
      const message: Saved = { kind: 'saved', changes: new Map(changes) }
      channel.postMessage(message)
    },
    onSaved(listener) {
      saved.add(listener)
      return () => saved.delete(listener)
    },
    onWriter(listener) {
      promoted.add(listener)
      return () => promoted.delete(listener)
    },
    release() {
      if (released) return
      released = true
      waiting.abort()
      free()
      channel?.close()
      saved.clear()
      promoted.clear()
    },
  }
}
