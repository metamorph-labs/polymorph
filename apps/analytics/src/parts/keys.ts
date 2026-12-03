/** What the global shortcuts read from the page: where focus is, and whether an overlay is open. */

const TYPING =
  'input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"], [role="textbox"], [role="combobox"], [role="searchbox"], [role="spinbutton"], [role="slider"]'

const OVERLAY = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'

/** Whether a key pressed on this element is text, or a value being set, and not a shortcut. */
export function isTyping(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(TYPING) !== null
}

/** Whether a dialog, a menu or a list of options is open: its own keys come first. */
export function overlayOpen(): boolean {
  return document.querySelector(OVERLAY) !== null
}

/** Moves focus to the page's search field. False when the page has none. */
export function focusSearch(): boolean {
  const field = document.querySelector<HTMLInputElement>('main input[type="search"]')
  field?.focus()
  field?.select()
  return field !== null
}
