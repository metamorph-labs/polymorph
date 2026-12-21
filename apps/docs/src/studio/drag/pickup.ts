import { toast } from '@polymorph/react-ui'

import { shownScreen } from '../screen/layers'
import type { KeyCommand } from '../shell/commands'
import { typingIn } from '../shell/keys'
import type { StudioSlotProps } from '../shell/slots'
import { carryNodes, startOf } from './carry'
import { startKeyCarry } from './keys'
import { slotDragStore } from './store'

/**
 * Picking up the selection to move it by keys: Space on the page or on a selected row of the
 * layers, or Move in the inspector. It starts where the selection is, and the arrow keys walk it
 * through the places that take it (`keys.ts`).
 */

/** Picks up the selection on the screen on show; says why when it cannot be moved. */
export function pickUpSelection(slot: StudioSlotProps): boolean {
  const screen = shownScreen(slot.project, slot.view)
  if (screen === null || slot.view.selection.length === 0 || !slot.writable) return false
  const store = slotDragStore(slot)
  const picked = carryNodes(slot, slot.view.selection)
  if (!picked.ok) {
    toast({ tone: 'info', title: picked.reason })
    store.say(picked.reason)
    return true
  }
  startKeyCarry(store, picked.carry, slot, startOf(screen, picked.carry))
  return true
}

/** A control a press of Space belongs to. */
const CONTROL =
  'button, a[href], input, select, textarea, summary, [contenteditable="true"], [role="button"], ' +
  '[role="checkbox"], [role="switch"], [role="radio"], [role="option"], [role="menuitem"], ' +
  '[role="tab"], [role="treeitem"], [role="slider"], [role="combobox"], [role="gridcell"]'

/** Space picks up the selection, where focus is on no control that Space presses. */
export const CARRY_KEYS: KeyCommand = {
  id: 'carry',
  run(keys, target, slot) {
    if (keys.key !== ' ' || keys.metaKey || keys.ctrlKey || keys.altKey || keys.shiftKey) {
      return false
    }
    if (typingIn(target)) return false
    if (target instanceof Element && target !== document.body && target.closest(CONTROL) !== null)
      return false
    return pickUpSelection(slot)
  },
}
