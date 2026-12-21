import type { ThreadTarget } from '@polymorph/project'

import type { KeyCommand } from '../shell/commands'
import { typingIn } from '../shell/keys'
import type { StudioSlotProps } from '../shell/slots'
import { currentTarget } from './target'
import { openComments } from './view'

/**
 * The key that starts a comment: C, with no modifier and while the person is not typing, opens
 * the Comments panel with a new comment on what is selected. Command or Control with C stays the
 * copy key.
 *
 * `targetOf` reads what is selected; the page passes one that knows the canvas's selection, and
 * the default reads the Screen area's selection and the notes'.
 */
export function commentKeys(
  targetOf: (slot: StudioSlotProps) => ThreadTarget | null = (slot) =>
    currentTarget(slot.project, slot.view),
): KeyCommand {
  return {
    id: 'comments',
    run(keys, target, slot) {
      if (keys.metaKey || keys.ctrlKey || keys.altKey || keys.shiftKey) return false
      if (keys.key.toLowerCase() !== 'c' || typingIn(target) || !slot.writable) return false
      const on = targetOf(slot)
      if (on === null) return false
      openComments({ draft: on })
      return true
    },
  }
}

export const COMMENT_KEYS: KeyCommand = commentKeys()
