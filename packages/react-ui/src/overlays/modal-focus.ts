'use client'

import { useCallback, useState } from 'react'

import {
  focusPlace,
  modalFocusTarget,
  openedFrom,
  returnFocusTo,
  type FocusPlace,
  type InitialFocus,
} from '@polymorph/react'

/**
 * The focus policy every modal surface in the vocabulary shares.
 *
 * It is shared because a drawer is a positioned Dialog variant
 * (`design/components/drawer.md`; `design/components/README-substrates.md`,
 * Drawer / Sheet), and its spec's accessibility section says only "Dialog's,
 * unchanged". A second copy of this code would let that statement become
 * false without anyone noticing.
 *
 * It handles two things Radix does not:
 *
 *  - **Where focus goes on open.** Radix focuses the first tabbable node in the
 *    panel, which for most panels is the ✕. A dialog that opens with focus on
 *    its close button suggests leaving is the main action. The policy here is
 *    the spec's: the first tabbable in the body, else the footer's primary
 *    action, else close.
 *  - **Where focus returns on close.** Radix restores focus to its own
 *    `Trigger`, and no surface here uses one. A governed control has closed
 *    props and forwards no ref, so `asChild` has nothing to attach to and
 *    Radix's restore focuses nothing. So this records where the element that
 *    had focus was when the panel opened. That also covers panels opened with
 *    no trigger: a controlled prop, or `defaultOpen`. When that element has
 *    left the page by the time the panel closes (a confirm that deletes the
 *    row it was in), focus goes to the focusable element nearest where it
 *    was, by the engine's rule (`returnFocusTo`), not to the body.
 *
 * The place is read in the render that opens the panel, before anything in
 * the panel is committed. A field in the body that takes focus as it mounts
 * (`autoFocus`) has it by the time Radix's open handler would run, and Radix
 * does not call that handler when focus is already in the panel. A command in
 * a menu is read as the menu's trigger (`openedFrom`), because the menu
 * closes as the command runs and takes the command with it.
 */

/**
 * Where focus goes on open is the spec's order, written once in the engine
 * (`modalFocusTarget`) for every framework's modal surfaces. The panel marks
 * its parts with `data-dialog-part`, which is its contract with that policy.
 */
export type { InitialFocus, ModalPart } from '@polymorph/react'

export interface ModalFocusHandlers {
  onOpenAutoFocus: (event: Event) => void
  onCloseAutoFocus: (event: Event) => void
}

/** Where focus was in the page as a panel opens: the control it was opened from. */
function openerPlace(): FocusPlace | null {
  return typeof document === 'undefined' ? null : focusPlace(openedFrom(document.activeElement))
}

/**
 * The pair of handlers to spread onto a Radix `Dialog.Content`, given whether
 * the panel is open.
 */
export function useModalFocus(prefer: InitialFocus, open: boolean): ModalFocusHandlers {
  // Read in the render where `open` turns true, as React's pattern for state that follows a prop
  // reads it: before the commit that mounts the panel and anything in it that takes focus.
  const [opening, setOpening] = useState<{ open: boolean; from: FocusPlace | null }>({
    open: false,
    from: null,
  })
  if (opening.open !== open) setOpening({ open, from: open ? openerPlace() : opening.from })
  const restoreFocusTo = opening.from

  const onOpenAutoFocus = useCallback(
    (event: Event) => {
      const target = modalFocusTarget(event.currentTarget as HTMLElement, prefer)
      if (!target) return
      event.preventDefault()
      target.focus()
    },
    [prefer],
  )

  const onCloseAutoFocus = useCallback(
    (event: Event) => {
      event.preventDefault()
      // The panel may still be in the document while its exit plays, so it is passed over.
      returnFocusTo(restoreFocusTo, [event.currentTarget as Element | null])
    },
    [restoreFocusTo],
  )

  return { onOpenAutoFocus, onCloseAutoFocus }
}
