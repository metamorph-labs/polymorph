import { useEffect } from 'react'

import { typingIn, type Keys } from '../shell/keys'
import type { StudioSlotProps } from '../shell/slots'
import { canSaveAsBlock } from './SaveBlockDialog'

/**
 * Save as block from the keyboard: Command or Control with Alt and K, the keys design tools give
 * making a component. The inspector's block section asks the question while it is drawn
 * (`useSaveBlockKeys`), so the keys open it there; with no section drawn, the keys keep their own
 * meaning.
 */

/** Whether the keys ask for Save as block. In a text field the keys are the field's own. */
export function savesBlock(keys: Keys & { code?: string }, target: EventTarget | null = null) {
  if (!(keys.metaKey || keys.ctrlKey) || !keys.altKey || keys.shiftKey) return false
  if (typingIn(target)) return false
  // Alt changes the character a key types on a Mac, so the key is read from its code where the
  // event gives one.
  const key = keys.code?.startsWith('Key') === true ? keys.code.slice(3) : keys.key
  return key.toLowerCase() === 'k'
}

/** What opens the question while a block section is drawn. */
const askers = new Set<() => void>()

/** Opens the question with `ask` on Save as block's keys while the calling part is drawn. */
export function useSaveBlockKeys(ask: () => void): void {
  useEffect(() => {
    askers.add(ask)
    return () => {
      askers.delete(ask)
    }
  }, [ask])
}

/** A command for the page's keys, in the shape of the page's own (`KeyCommand`). */
export interface BlockKeyCommand {
  id: string
  /** Does what the keys ask, and returns whether it took them. */
  run: (
    keys: Keys & { code?: string },
    target: EventTarget | null,
    slot: StudioSlotProps,
  ) => boolean
}

/** Save as block on its keys, for `PAGE_COMMANDS`. */
export const BLOCK_KEYS: readonly BlockKeyCommand[] = [
  {
    id: 'save-block',
    run(keys, target, slot) {
      if (!savesBlock(keys, target) || !slot.writable || askers.size === 0) return false
      if (!canSaveAsBlock(slot.project, slot.view)) return false
      for (const ask of askers) ask()
      return true
    },
  },
]
