/**
 * What this browser lets Studio do with a project, for the statement the page makes about where
 * the project is kept (`docs/studio-internals.md`).
 *
 * Chrome and Edge let a page write to a folder the person picks (`showDirectoryPicker`), so a
 * project there is a folder of plain files. Firefox and Safari do not, so a project there is one
 * project file that Studio reads back on Open and downloads on Save. Every browser Studio runs in
 * keeps a copy of the open project in its own storage.
 */

/** What a browser offers for keeping a project. */
export interface StorageCapabilities {
  /** How the project is kept: a folder the person picks, or one project file. */
  keeps: 'folder' | 'file'
  /** Whether the browser keeps a copy of the open project (IndexedDB). */
  autosave: boolean
  /**
   * Whether one tab at a time writes a project (Web Locks) while the others follow its saves
   * (`BroadcastChannel`). Without them, every tab writes.
   */
  oneWriter: boolean
  /** Whether the page can ask the browser to keep its storage when space runs low. */
  persist: boolean
}

/** The parts of a window this module reads, so a test can hand in a scope of its own. */
interface Scope {
  showDirectoryPicker?: unknown
  indexedDB?: unknown
  BroadcastChannel?: unknown
  navigator?: { locks?: unknown; storage?: { persist?: unknown } }
}

/** What the browser that runs `scope`, this page's window unless another is given, offers. */
export function storageCapabilities(scope: object = globalThis): StorageCapabilities {
  const window = scope as Scope
  return {
    keeps: typeof window.showDirectoryPicker === 'function' ? 'folder' : 'file',
    autosave: typeof window.indexedDB === 'object' && window.indexedDB !== null,
    oneWriter:
      typeof window.navigator?.locks === 'object' &&
      window.navigator.locks !== null &&
      typeof window.BroadcastChannel === 'function',
    persist: typeof window.navigator?.storage?.persist === 'function',
  }
}
