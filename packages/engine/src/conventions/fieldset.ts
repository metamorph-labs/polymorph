import { followFormReset } from './field-focus'

/*
 * A member inside a `<fieldset disabled>`.
 *
 * The browser disables the native controls a disabled fieldset holds: they take no focus and no
 * press, and the form does not post them. A member's own parts are not all native controls (a
 * slider's thumb, a segment of a date, an option of a list), and its look and what it tells an
 * agent come from its `disabled` prop. So a member reads the fieldsets around it and is disabled
 * while one of them is, as its own inputs already are.
 */

const listeners = new Set<() => void>()
let observer: MutationObserver | null = null

/**
 * Whether a disabled `<fieldset>` holds the element, as the browser reads it for a native
 * control: any ancestor fieldset with `disabled` counts, except one whose first `<legend>` holds
 * the element, because a control in the legend stays enabled so that it can switch the group on.
 */
export function inDisabledFieldset(element: Element): boolean {
  for (let around = element.parentElement; around !== null; around = around.parentElement) {
    if (around.tagName !== 'FIELDSET' || !around.hasAttribute('disabled')) continue
    const legend = around.querySelector(':scope > legend')
    if (legend === null || !legend.contains(element)) return true
  }
  return false
}

/** An element, or a function that reads the one a member has now: its root can change between draws. */
export type FormPlace = Element | (() => Element | null | undefined)

/** The element a place names now. */
export const placed = (place: FormPlace): Element | null =>
  (typeof place === 'function' ? place() : place) ?? null

/**
 * Calls `heard` with whether a disabled `<fieldset>` holds `root` (`inDisabledFieldset`): once
 * at the call, and again each time the answer changes because a fieldset's `disabled` did. The
 * fieldsets are read at each change, so a member moved into a fieldset after it was drawn
 * follows that fieldset from its next change. Every caller shares one observer, which is
 * released with the last of them. Returns the function that stops listening.
 */
export function followFieldset(root: FormPlace, heard: (disabled: boolean) => void): () => void {
  const read = () => {
    const element = placed(root)
    return element !== null && inDisabledFieldset(element)
  }
  let last = read()
  heard(last)
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => {}
  const listener = () => {
    const next = read()
    if (next === last) return
    last = next
    heard(next)
  }
  listeners.add(listener)
  if (observer === null) {
    observer = new MutationObserver((records) => {
      if (!records.some((record) => (record.target as Element).tagName === 'FIELDSET')) return
      for (const each of [...listeners]) each()
    })
    observer.observe((placed(root)?.ownerDocument ?? document).documentElement, {
      attributes: true,
      attributeFilter: ['disabled'],
      subtree: true,
    })
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    observer?.disconnect()
    observer = null
  }
}

/**
 * A member's two ties to the form it is in, as one call: `disabled` hears `followFieldset`, and
 * `reset` runs when the form resets (`followFormReset`). Returns the function that ends both.
 */
export function followForm(
  root: FormPlace,
  ties: { disabled?: (disabled: boolean) => void; reset?: () => void },
): () => void {
  const stops: (() => void)[] = []
  if (ties.disabled !== undefined) stops.push(followFieldset(root, ties.disabled))
  if (ties.reset !== undefined) stops.push(followFormReset(root, ties.reset))
  return () => {
    for (const stop of stops) stop()
  }
}
