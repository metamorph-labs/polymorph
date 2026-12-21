import type { Project } from '@polymorph/project'

import { typingIn, type Keys } from '../shell/keys'
import type { StudioView } from '../state/view-store'
import { canSaveAsBlock } from './SaveBlockDialog'

/**
 * Save as block from the keyboard: Command or Control with Alt and K, as design tools save a
 * component. The page opens `SaveBlockDialog` when the command runs.
 */

export interface BlockCommand {
  id: 'save-block'
  /** The command's name in a menu. */
  label: string
  /** The key pressed with Command or Control and Alt. */
  key: 'k'
  /** Whether the command can run on the view as it is: one or more elements are selected. */
  enabled(project: Project, view: StudioView): boolean
}

export const SAVE_BLOCK: BlockCommand = {
  id: 'save-block',
  label: 'Save as block',
  key: 'k',
  enabled: canSaveAsBlock,
}

export const BLOCK_COMMANDS: readonly BlockCommand[] = [SAVE_BLOCK]

/**
 * The command the keys ask for, or `null`. In a text field the keys are the field's own. Alt
 * changes the character a key types on a Mac, so the key is read from its `code` where the event
 * gives one (`KeyK`).
 */
export function blockCommandFor(
  keys: Keys & { code?: string },
  target: EventTarget | null = null,
): BlockCommand | null {
  if (!(keys.metaKey || keys.ctrlKey) || !keys.altKey || keys.shiftKey) return null
  if (typingIn(target)) return null
  const key =
    keys.code?.startsWith('Key') === true
      ? keys.code.slice(3).toLowerCase()
      : keys.key.toLowerCase()
  return BLOCK_COMMANDS.find((command) => command.key === key) ?? null
}
