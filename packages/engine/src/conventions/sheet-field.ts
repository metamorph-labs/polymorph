'use client'

import { lengthOf, visibleViewport } from './selection-bar'

/**
 * A typeable field and its sheet below the sheet presentation's threshold
 * (`design/components/combobox.md`, "The sheet, below `30rem`"), for every
 * framework's Combobox and MultiSelect, and PhoneInput's country through
 * Combobox.
 *
 * The sheet is drawn in the window, and the field it belongs to stays in the
 * page above the scrim. A phone's keyboard covers the lower part of the
 * window without resizing it, so a sheet pinned to the window's bottom edge
 * is hidden behind the keyboard, and the browser scrolls the field into the
 * part left, where it is drawn over the sheet's rows. Two things prevent that.
 */

/**
 * Keeps a phone's keyboard down while a press opens the sheet, and raises it
 * when the person presses the field again. The list is what the first press
 * asks for, and a keyboard would cover half of it; a second press on the
 * field asks to type, and the typed text filters the list as before. DOM focus
 * is in the input either way, so a hardware keyboard types at once and a
 * screen reader reads the field as editable.
 *
 * The input's `inputmode` is `none` while it is not being typed in: a browser
 * then draws no on-screen keyboard as the input takes focus. A press on the
 * field while the input already has focus, other than on one of the field's
 * buttons, restores the input's own `inputmode`, and the browser draws the
 * keyboard. The press is read as it ends (`pointerup`), because a member's
 * machine may stop the `click` a press on its field would send. The input is
 * held again when it loses focus. An input already
 * focused when this starts keeps its keyboard. Returns the function that
 * stops holding and restores the input's own `inputmode`.
 */
export function holdSheetKeyboard(field: HTMLElement, input: HTMLElement): () => void {
  const owner = input.ownerDocument
  const own = input.getAttribute('inputmode')
  const restore = () => {
    if (own === null) input.removeAttribute('inputmode')
    else input.setAttribute('inputmode', own)
  }
  let typing = owner.activeElement === input
  let focusedAtPress = false
  const hold = () => {
    if (!typing && input.getAttribute('inputmode') !== 'none')
      input.setAttribute('inputmode', 'none')
  }
  // Read when the press starts: the press itself moves focus into the input.
  const press = () => {
    focusedAtPress = owner.activeElement === input
  }
  const pressed = (event: Event) => {
    if (!focusedAtPress || typing) return
    if (event.target instanceof Element && event.target.closest('button') !== null) return
    typing = true
    restore()
  }
  // Read a task after the blur: a press on the sheet's row takes focus and the sheet gives it
  // back (`followSheetField`), and a person typing keeps the keyboard through it.
  let pending: ReturnType<typeof setTimeout> | undefined
  const left = () => {
    clearTimeout(pending)
    pending = setTimeout(() => {
      if (owner.activeElement === input) return
      typing = false
      hold()
    })
  }
  hold()
  field.addEventListener('pointerdown', press, true)
  field.addEventListener('pointerup', pressed)
  input.addEventListener('blur', left)
  return () => {
    clearTimeout(pending)
    field.removeEventListener('pointerdown', press, true)
    field.removeEventListener('pointerup', pressed)
    input.removeEventListener('blur', left)
    restore()
  }
}

/**
 * Keeps an open sheet between its field and the bottom of the part of the
 * window a person sees: the visual viewport, which a phone's keyboard makes
 * shorter than the window. It writes the positioner's distance from the
 * window's top (`--pm-sheet-top`), at the field's bottom edge and the recipe's
 * gap (`--pm-sheet-gap`) or the visible top, whichever is lower, and from the
 * window's bottom (`--pm-sheet-bottom`), at the visible bottom. The sheet's
 * panel is no taller than the positioner, so the field is never drawn over
 * its rows and the keyboard never covers them.
 *
 * When less than half of the visible height is left under the field, the
 * field is scrolled to the top of its scrolling boxes, once for each visible
 * height, so the list has room: on opening, and again when a keyboard rises.
 * It follows the page as it scrolls, the window and the visual viewport as
 * they resize, and the field as its height changes (a MultiSelect's chips
 * wrap to a new line).
 *
 * DOM focus stays in the field's input while the sheet is open, as the
 * combobox lane requires. A row takes focus when it is tapped on a touch
 * screen, though a mouse press on it does not, so focus that arrives in the
 * sheet is given back to the input. Returns the function that stops
 * following.
 */
export function followSheetField(field: HTMLElement, positioner: HTMLElement): () => void {
  const owner = positioner.ownerDocument
  const view = owner.defaultView
  if (view === null) return () => {}
  let raisedFor = -1
  let placedFor = -1
  const place = () => {
    const seen = visibleViewport(view)
    const height = seen.bottom - seen.top
    const gap = lengthOf(positioner, '--pm-sheet-gap')
    let box = field.getBoundingClientRect()
    if (seen.bottom - box.bottom - gap < height / 2 && raisedFor !== height) {
      raisedFor = height
      field.scrollIntoView({ block: 'start', inline: 'nearest' })
      box = field.getBoundingClientRect()
    }
    const top = Math.max(seen.top, box.bottom + gap)
    const bottom = owner.documentElement.clientHeight - seen.bottom
    positioner.style.setProperty('--pm-sheet-top', `${Math.max(0, top)}px`)
    positioner.style.setProperty('--pm-sheet-bottom', `${Math.max(0, bottom)}px`)
    // A sheet made shorter (a keyboard rising) keeps the highlighted row in view, as opening did.
    if (placedFor !== -1 && height < placedFor) highlighted()?.scrollIntoView({ block: 'nearest' })
    placedFor = height
  }
  /** The row the field's input names as its active descendant, when the sheet holds it. */
  const highlighted = (): Element | null => {
    const id = field.querySelector('[aria-activedescendant]')?.getAttribute('aria-activedescendant')
    const row = id === undefined || id === null || id === '' ? null : owner.getElementById(id)
    return row !== null && positioner.contains(row) ? row : null
  }
  const input = field.querySelector<HTMLElement>('input:not([type="hidden"])')
  const giveBack = (event: FocusEvent) => {
    if (input !== null && event.target !== input) input.focus({ preventScroll: true })
  }
  place()
  positioner.addEventListener('focusin', giveBack)
  const visual = view.visualViewport
  view.addEventListener('scroll', place, true)
  view.addEventListener('resize', place)
  visual?.addEventListener('scroll', place)
  visual?.addEventListener('resize', place)
  const observer = typeof view.ResizeObserver === 'function' ? new view.ResizeObserver(place) : null
  observer?.observe(field)
  return () => {
    positioner.removeEventListener('focusin', giveBack)
    view.removeEventListener('scroll', place, true)
    view.removeEventListener('resize', place)
    visual?.removeEventListener('scroll', place)
    visual?.removeEventListener('resize', place)
    observer?.disconnect()
    positioner.style.removeProperty('--pm-sheet-top')
    positioner.style.removeProperty('--pm-sheet-bottom')
  }
}
