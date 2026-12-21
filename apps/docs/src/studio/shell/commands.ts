import { BLOCK_KEYS } from '../blocks/commands'
import { COMMENT_KEYS } from '../comments/commands'
import { HANDOFF_KEYS } from '../handoff/command'
import { CLIPBOARD_KEYS } from '../clipboard/commands'
import { CARRY_KEYS } from '../drag/pickup'
import { runSelectionCommand, selectionCommandFor } from '../screen/keys'
import type { Keys } from './keys'
import type { StudioSlotProps } from './slots'
import { VIEW_KEYS } from '../views/commands'

/**
 * The keys the page takes while a project is open, beside undo, redo and save (`keys.ts`). The
 * page asks each command in this list in turn, for a key pressed anywhere but a dialog, and the
 * first that takes the key ends the search. A key a part of the page already took
 * (`defaultPrevented`), such as the layers', reaches none of them.
 *
 * A part of Studio with keys of its own adds a command to `PAGE_COMMANDS`.
 */
export interface KeyCommand {
  /** A name for the command, unique in the list. */
  id: string
  /**
   * Does what `keys` ask, with focus on `target`. Returns whether it took the key; a key no
   * command takes keeps its own meaning.
   */
  run: (keys: Keys, target: EventTarget | null, slot: StudioSlotProps) => boolean
}

/** Remove, duplicate, move, select what holds the selection and edit its text (`screen/keys.ts`). */
export const SELECTION_KEYS: KeyCommand = {
  id: 'selection',
  run(keys, target, slot) {
    const command = selectionCommandFor(keys, target)
    if (command === null) return false
    // Enter keeps its own meaning on a control, and only edits text with focus nowhere else.
    if (command === 'edit' && target instanceof HTMLElement && target !== document.body)
      return false
    // Escape and the arrows keep theirs inside a control that has them.
    const own =
      target instanceof Element &&
      target.closest('[role="listbox"], [role="menu"], [role="slider"], [role="grid"]') !== null
    if (own) return false
    return runSelectionCommand(command, slot)
  },
}

export const PAGE_COMMANDS: readonly KeyCommand[] = [
  SELECTION_KEYS,
  CARRY_KEYS,
  ...CLIPBOARD_KEYS,
  ...BLOCK_KEYS,
  COMMENT_KEYS,
  HANDOFF_KEYS,
  VIEW_KEYS,
]
