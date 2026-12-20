import { describe, expect, it } from 'vitest'

import { storageCapabilities } from './capabilities'
import { canPickFolder } from './folder'

/**
 * What a browser lets Studio do with a project. A scope stands for a browser: one with every API
 * Chrome and Edge have, and one with none. This browser's own answer agrees with what the folder
 * store finds, whichever browser runs the test.
 */

describe('what a browser offers for keeping a project', () => {
  it('keeps a folder where the page can pick one', () => {
    const chrome = {
      showDirectoryPicker: () => undefined,
      indexedDB: {},
      BroadcastChannel: function BroadcastChannel() {},
      navigator: { locks: {}, storage: { persist: () => undefined } },
    }
    expect(storageCapabilities(chrome)).toEqual({
      keeps: 'folder',
      autosave: true,
      oneWriter: true,
      persist: true,
    })
  })

  it('keeps one project file where it cannot', () => {
    expect(storageCapabilities({})).toEqual({
      keeps: 'file',
      autosave: false,
      oneWriter: false,
      persist: false,
    })
    expect(storageCapabilities({ navigator: { locks: {} } }).oneWriter).toBe(false)
  })

  it('answers for this browser as the folder store does', () => {
    const capabilities = storageCapabilities()
    expect(capabilities.keeps).toBe(canPickFolder() ? 'folder' : 'file')
    expect(capabilities.autosave).toBe(true)
    expect(capabilities.oneWriter).toBe(true)
  })
})
