import { toast } from '@polymorph/react-ui'

import { typingIn, type Keys } from '../shell/keys'
import type { StudioSlotProps } from '../shell/slots'
import {
  duplicateSelection,
  moveSelection,
  parentOfSelection,
  removeSelection,
  ungroupSelection,
  type Edit,
} from './commands'
import { shownScreen } from './layers'

/**
 * The keys that change what is selected on a screen, from the layers or from anywhere on the page
 * where a person is not typing: Delete or Backspace removes it, Command or Control with D
 * duplicates it, Command or Control with Shift and G ungroups it, Option or Alt with the up or
 * down arrow moves it among its siblings, Escape selects what holds it, and Enter edits its text
 * where the screen draws it.
 */

export type SelectionCommand =
  'remove' | 'duplicate' | 'ungroup' | 'up' | 'down' | 'parent' | 'edit'

/** The command `keys` ask for, or `null`; none while the person types in `target`. */
export function selectionCommandFor(
  keys: Keys,
  target: EventTarget | null = null,
): SelectionCommand | null {
  if (typingIn(target)) return null
  const command = keys.metaKey || keys.ctrlKey
  if (keys.key === 'Delete' || keys.key === 'Backspace') {
    return command || keys.altKey || keys.shiftKey ? null : 'remove'
  }
  if (keys.key.toLowerCase() === 'd')
    return command && !keys.altKey && !keys.shiftKey ? 'duplicate' : null
  if (keys.key.toLowerCase() === 'g')
    return command && !keys.altKey && keys.shiftKey ? 'ungroup' : null
  if (keys.key === 'ArrowUp' || keys.key === 'ArrowDown') {
    if (!keys.altKey || command || keys.shiftKey) return null
    return keys.key === 'ArrowUp' ? 'up' : 'down'
  }
  if (command || keys.altKey) return null
  if (keys.key === 'Escape' && !keys.shiftKey) return 'parent'
  if (keys.key === 'Enter' && !keys.shiftKey) return 'edit'
  return null
}

/** Applies an edit's operations as one step and selects what it says, or says why it can't. */
function apply(edit: Edit, { dispatch, setView }: StudioSlotProps): void {
  if (!edit.ok) {
    toast({ tone: 'info', title: edit.reason })
    return
  }
  const done = dispatch(edit.ops, { label: edit.label })
  if (done.ok) setView({ selection: edit.selection })
}

/**
 * Does `command` to the selection. Returns whether the key was taken: a command with nothing to
 * act on leaves the key its own meaning, as Escape closing what else is open.
 */
export function runSelectionCommand(command: SelectionCommand, slot: StudioSlotProps): boolean {
  const { project, view, setView, writable } = slot
  const screen = shownScreen(project, view)
  const ids = view.selection
  if (screen === null || ids.length === 0) return false
  switch (command) {
    case 'parent': {
      const parent = parentOfSelection(screen, ids)
      setView({ selection: parent === null ? [] : [parent] })
      return true
    }
    case 'edit':
      if (ids.length !== 1 || !writable) return false
      setView({ editing: ids[0] as string })
      return true
    case 'remove':
      if (!writable) return false
      apply(removeSelection(project, screen, ids), slot)
      return true
    case 'duplicate':
      if (!writable) return false
      apply(duplicateSelection(project, screen, ids), slot)
      return true
    case 'ungroup':
      if (!writable) return false
      apply(ungroupSelection(project, screen, ids), slot)
      return true
    case 'up':
    case 'down':
      if (!writable) return false
      apply(moveSelection(project, screen, ids, command), slot)
      return true
  }
}
