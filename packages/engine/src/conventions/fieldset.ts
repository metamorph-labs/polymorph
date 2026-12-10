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

/** A member that puts its first value back when its form resets. */
interface Resetting {
  readonly root: FormPlace
  readonly reset: () => void
}

/**
 * What one document, or one shadow root, holds for the members in it: a `reset` event and a
 * change to an attribute are heard only inside the tree they happen in.
 */
interface Home {
  /** The members that follow a fieldset, and the one observer they share. */
  readonly fieldsets: Set<() => void>
  observer: MutationObserver | null
  /** The members that reset, and whether the one listener they share is on. */
  readonly resetting: Set<Resetting>
}

const homes = new Map<Node, Home>()

/** The document or the shadow root the place is in now: the page's for a place not drawn yet. */
function treeOf(place: FormPlace): Node {
  const element = placed(place)
  const top = element?.getRootNode()
  // A document or a shadow root. An element that is in neither has its own top node.
  if (top !== undefined && (top.nodeType === 9 || top.nodeType === 11)) return top
  return element?.ownerDocument ?? document
}

function homeOf(tree: Node): Home {
  let home = homes.get(tree)
  if (home === undefined) {
    home = { fieldsets: new Set(), observer: null, resetting: new Set() }
    homes.set(tree, home)
  }
  return home
}

/**
 * Calls `heard` with whether a disabled `<fieldset>` holds `root` (`inDisabledFieldset`): once
 * at the call, and again each time the answer changes because a fieldset's `disabled` did. The
 * fieldsets are read at each change, so a member moved into a fieldset after it was drawn
 * follows that fieldset from its next change. The members of one document or shadow root share
 * one observer, which is released with the last of them. Returns the function that stops
 * listening.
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
  const tree = treeOf(root)
  const home = homeOf(tree)
  home.fieldsets.add(listener)
  if (home.observer === null) {
    home.observer = new MutationObserver((records) => {
      if (!records.some((record) => (record.target as Element).tagName === 'FIELDSET')) return
      for (const each of [...home.fieldsets]) each()
    })
    home.observer.observe(tree, { attributes: true, attributeFilter: ['disabled'], subtree: true })
  }
  return () => {
    home.fieldsets.delete(listener)
    if (home.fieldsets.size > 0) return
    home.observer?.disconnect()
    home.observer = null
  }
}

const NATIVE_FIELDS = 'input, textarea, select'

/** The native fields a member's place holds. The place may be one itself: an Input's `<input>`. */
const nativeFields = (root: Element): Element[] =>
  root.matches(NATIVE_FIELDS) ? [root] : Array.from(root.querySelectorAll(NATIVE_FIELDS))

/** What a native field shows, as text, so two readings can be compared. */
function shown(field: Element): string {
  if (field instanceof HTMLSelectElement) {
    return Array.from(field.selectedOptions, (option) => option.index).join()
  }
  const input = field as HTMLInputElement | HTMLTextAreaElement
  return input.type === 'checkbox' || input.type === 'radio'
    ? String((input as HTMLInputElement).checked)
    : input.value
}

/** A field that holds a password, by its type or its `autocomplete`, which a revealed one keeps. */
/**
 * Whether a field holds a password: masked, or revealed and named as one by its `autocomplete`
 * attribute. The attribute is read, because Firefox's `autocomplete` property is empty for a
 * password token on a text field.
 */
const holdsPassword = (field: HTMLInputElement): boolean =>
  field.type === 'password' || (field.getAttribute('autocomplete') ?? '').includes('password')

/**
 * Makes what each of the fields shows its default, so the browser's own reset leaves it as it
 * is. A hidden input has no value of its own to reset, and a file input's choice cannot be given
 * back. A password field is left out, so a password is never written to an attribute
 * (`keepPasswords`).
 */
function holdNativeFields(fields: readonly Element[]): void {
  for (const field of fields) {
    if (field instanceof HTMLTextAreaElement) field.defaultValue = field.value
    else if (field instanceof HTMLSelectElement) {
      for (const option of Array.from(field.options)) option.defaultSelected = option.selected
    } else if (field instanceof HTMLInputElement) {
      if (field.type === 'checkbox' || field.type === 'radio') field.defaultChecked = field.checked
      else if (!['hidden', 'file'].includes(field.type) && !holdsPassword(field)) {
        field.defaultValue = field.value
      }
    }
  }
}

/**
 * Writes back the password each password field shows once the member's reset has run, after the
 * browser's own reset has emptied it. The browser resets such a field to its attribute, which
 * holds no password, so a field drawn with one would show and post nothing while its member held
 * it. A member's reset writes its fields as it runs (`agentFill`), so what they show then is the
 * member's first value.
 *
 * The password goes back through the field's `value` alone, never an attribute. The browser
 * resets the controls before the microtasks that follow a script's `reset()`, and after those
 * that follow a person's press of a reset button, so the write is made in a microtask and again
 * in the next task. A field whose framework has drawn another value since is left as it is.
 */
function keepPasswords(fields: readonly Element[]): void {
  const kept = fields
    .filter((field): field is HTMLInputElement => field instanceof HTMLInputElement)
    .filter(holdsPassword)
    .map((field) => ({ field, value: field.value }))
  if (kept.length === 0) return
  const restore = () => {
    for (const { field, value } of kept) {
      if (field.value !== value && field.value === field.defaultValue) field.value = value
    }
  }
  queueMicrotask(restore)
  setTimeout(restore, 0)
}

/**
 * Runs one member's reset and keeps what it drew through the browser's own reset.
 *
 * The browser resets a form's controls after the `reset` event, to the values their attributes
 * hold, and a member's framework writes its fields from its state. Whichever of the two is last
 * wins, and the order is not one order:
 *
 * - Solid, and so the elements, writes as the member's state is set. The fields that changed
 *   during the reset are held at once.
 * - Vue, Svelte and React write in a microtask. For a reset a script starts, the browser has
 *   reset the controls by then, and the framework draws over what it left. For a reset a person
 *   starts, the browser runs microtasks before it resets the controls, so the framework has
 *   drawn first. A microtask queued here runs after the framework's, and holds every field then.
 * - Angular writes in a later task, over what the browser left.
 *
 * Without the hold, a text field drawn with `42` would show and post nothing after a reset while
 * its member still held `42`. Only fields that already show the first value are held, so text a
 * person typed is not written to an attribute.
 */
function resetMember(member: Resetting, element: Element): void {
  const fields = nativeFields(element)
  const before = fields.map(shown)
  member.reset()
  holdNativeFields(fields.filter((field, at) => shown(field) !== before[at]))
  keepPasswords(fields)
  queueMicrotask(() => {
    const now = placed(member.root)
    if (now !== null) holdNativeFields(nativeFields(now))
  })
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
  const home = event.currentTarget === null ? undefined : homes.get(event.currentTarget as Node)
  if (home === undefined || event.defaultPrevented || form?.tagName !== 'FORM') return
  const inside: { member: Resetting; element: Element }[] = []
  for (const member of home.resetting) {
    const element = placed(member.root)
    if (element !== null && form.contains(element)) inside.push({ member, element })
  }
  for (const { member, element } of inside) {
    const held = inside.some(
      (other) => other.element !== element && other.element.contains(element),
    )
    if (!held) resetMember(member, element)
  }
}

/**
 * A member's two ties to the form it is in, as one call. `disabled` hears `followFieldset`.
 * `reset` runs when the form resets, as the event bubbles to the member's document or shadow
 * root, unless a listener cancelled it or another member that resets holds this one
 * (`resetMembers`). What the member drew is kept through the browser's own reset
 * (`resetMember`). Returns the function that ends both.
 */
export function followForm(
  root: FormPlace,
  ties: { disabled?: (disabled: boolean) => void; reset?: () => void },
): () => void {
  const stopFieldset = ties.disabled === undefined ? undefined : followFieldset(root, ties.disabled)
  if (ties.reset === undefined || typeof document === 'undefined') return () => stopFieldset?.()
  const member: Resetting = { root, reset: ties.reset }
  const tree = treeOf(root)
  const home = homeOf(tree)
  if (home.resetting.size === 0) tree.addEventListener('reset', resetMembers)
  home.resetting.add(member)
  return () => {
    stopFieldset?.()
    home.resetting.delete(member)
    if (home.resetting.size === 0) tree.removeEventListener('reset', resetMembers)
  }
}
