'use client'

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

/** A member that puts its first value back when its form resets. */
interface Resetting {
  readonly root: FormPlace
  readonly reset: () => void
}

const resetting = new Set<Resetting>()

const NATIVE_FIELDS = 'input, textarea, select'

/**
 * Makes what each native field under `root` shows its default, so the browser's own reset leaves
 * it as it is. The browser resets a form's controls after the `reset` event, to the values their
 * attributes hold. A member whose framework writes the DOM at once (Solid, and so the elements)
 * has drawn its first value by then, and the browser's reset would undo it: a text field drawn
 * with `42` would show and post nothing while the member still held `42`. A framework that
 * writes later draws the first value over whatever the browser left.
 *
 * A password field is left out, so what a person typed is never written to an attribute. A
 * hidden input has no value of its own to reset, and a file input's choice cannot be given back.
 */
function holdNativeFields(root: Element): void {
  // The place may be the field itself: an Input follows its form from its `<input>`.
  const fields = root.matches(NATIVE_FIELDS)
    ? [root]
    : Array.from(root.querySelectorAll(NATIVE_FIELDS))
  for (const field of fields) {
    if (field instanceof HTMLTextAreaElement) field.defaultValue = field.value
    else if (field instanceof HTMLSelectElement) {
      for (const option of Array.from(field.options)) option.defaultSelected = option.selected
    } else if (field instanceof HTMLInputElement) {
      if (field.type === 'checkbox' || field.type === 'radio') field.defaultChecked = field.checked
      else if (!['hidden', 'file', 'password'].includes(field.type))
        field.defaultValue = field.value
    }
  }
}

/**
 * One reset of one form: the members in it that reset, the outermost of them only. A member
 * that draws another one holds that one's value, so its own reset puts both back, and the inner
 * member's would report a change of its own first. A member with a slot therefore gives a place
 * that holds its own fields and not the slot. A reset a listener cancelled resets nothing, as
 * the browser resets no control then.
 */
function resetMembers(event: Event): void {
  const form = event.target as Element | null
  if (event.defaultPrevented || form?.tagName !== 'FORM') return
  const inside: { member: Resetting; element: Element }[] = []
  for (const member of resetting) {
    const element = placed(member.root)
    if (element !== null && form.contains(element)) inside.push({ member, element })
  }
  for (const { member, element } of inside) {
    const held = inside.some(
      (other) => other.element !== element && other.element.contains(element),
    )
    if (held) continue
    member.reset()
    holdNativeFields(element)
  }
}

/**
 * A member's two ties to the form it is in, as one call. `disabled` hears `followFieldset`.
 * `reset` runs when the form resets, as the event bubbles to the document, unless a listener
 * cancelled it or another member that resets holds this one (`resetMembers`). After it runs,
 * the member's native fields are kept as they are (`holdNativeFields`), so what the member
 * wrote is what stays. Returns the function that ends both.
 */
export function followForm(
  root: FormPlace,
  ties: { disabled?: (disabled: boolean) => void; reset?: () => void },
): () => void {
  const stopFieldset = ties.disabled === undefined ? undefined : followFieldset(root, ties.disabled)
  if (ties.reset === undefined || typeof document === 'undefined') return () => stopFieldset?.()
  const member: Resetting = { root, reset: ties.reset }
  if (resetting.size === 0) document.addEventListener('reset', resetMembers)
  resetting.add(member)
  return () => {
    stopFieldset?.()
    resetting.delete(member)
    if (resetting.size === 0) document.removeEventListener('reset', resetMembers)
  }
}
