import { useSyncExternalStore } from 'react'

/**
 * The files Fernlight keeps in this browser: pictures a person added, edited versions and
 * recorded takes. Each is held in IndexedDB under an id, so it is still there after a reload,
 * and in memory with an address a member can draw or play. Nothing here is sent anywhere. Where
 * the browser refuses IndexedDB the files live for the sitting only.
 */

export type Held =
  | { status: 'loading' }
  | { status: 'ready'; url: string; blob: Blob }
  /** The store has no file under this id. */
  | { status: 'missing' }

const LOADING: Held = { status: 'loading' }
const MISSING: Held = { status: 'missing' }

const DATABASE = 'fernlight'
const STORE = 'files'

const cache = new Map<string, Held>()
const listeners = new Set<() => void>()
let version = 0

function changed(): void {
  version += 1
  for (const listener of listeners) listener()
}

let opening: Promise<IDBDatabase | null> | undefined

function database(): Promise<IDBDatabase | null> {
  opening ??= new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DATABASE, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(STORE)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
      request.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return opening
}

function run<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | undefined> {
  return database().then(
    (db) =>
      new Promise<T | undefined>((resolve) => {
        if (db === null) return resolve(undefined)
        try {
          const request = work(db.transaction(STORE, mode).objectStore(STORE))
          request.onsuccess = () => resolve(request.result)
          request.onerror = () => resolve(undefined)
        } catch {
          resolve(undefined)
        }
      }),
  )
}

function hold(id: string, blob: Blob): void {
  const before = cache.get(id)
  if (before?.status === 'ready') URL.revokeObjectURL(before.url)
  cache.set(id, { status: 'ready', url: URL.createObjectURL(blob), blob })
  changed()
}

/** What the store holds under an id. The first ask for an id starts reading it. */
export function heldOf(id: string): Held {
  const held = cache.get(id)
  if (held !== undefined) return held
  cache.set(id, LOADING)
  void run<unknown>('readonly', (store) => store.get(id)).then((value) => {
    if (cache.get(id) !== LOADING) return
    if (value instanceof Blob) hold(id, value)
    else {
      cache.set(id, MISSING)
      changed()
    }
  })
  return LOADING
}

/** The file under an id once the store has read it, or null when it holds none. */
export async function readBlob(id: string): Promise<Blob | null> {
  for (;;) {
    const held = heldOf(id)
    if (held.status === 'ready') return held.blob
    if (held.status === 'missing') return null
    await new Promise<void>((resolve) => {
      const listener = () => {
        listeners.delete(listener)
        resolve()
      }
      listeners.add(listener)
    })
  }
}

/** Keeps a file under an id, in memory at once and in IndexedDB when the browser allows. */
export async function putBlob(id: string, blob: Blob): Promise<void> {
  hold(id, blob)
  await run('readwrite', (store) => store.put(blob, id))
}

/** Forgets the files under some ids. */
export async function dropBlobs(ids: readonly string[]): Promise<void> {
  for (const id of ids) {
    const held = cache.get(id)
    if (held?.status === 'ready') URL.revokeObjectURL(held.url)
    cache.set(id, MISSING)
    await run('readwrite', (store) => store.delete(id))
  }
  if (ids.length > 0) changed()
}

/** Forgets every file. */
export async function clearBlobs(): Promise<void> {
  for (const held of cache.values()) {
    if (held.status === 'ready') URL.revokeObjectURL(held.url)
  }
  cache.clear()
  await run('readwrite', (store) => store.clear())
  changed()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** What the store holds under an id, kept current. A null id holds nothing. */
export function useHeld(id: string | null): Held {
  useSyncExternalStore(subscribe, () => version)
  return id === null ? MISSING : heldOf(id)
}

/** How many bytes the files in memory take, kept current. */
export function useHeldBytes(): number {
  useSyncExternalStore(subscribe, () => version)
  let bytes = 0
  for (const held of cache.values()) if (held.status === 'ready') bytes += held.blob.size
  return bytes
}
