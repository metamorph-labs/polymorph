import { useEffect, useRef } from 'react'

/** What the single-key shortcuts read from the page: where focus is, and whether a key is text. */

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

/**
 * Calls `onKey` for a key pressed with no modifier, outside a field and with no overlay open.
 * `onKey` returns true when it used the key, which keeps the key from the page.
 */
export function useKeys(enabled: boolean, onKey: (key: string) => boolean): void {
  const handler = useRef(onKey)
  useEffect(() => {
    handler.current = onKey
  })
  useEffect(() => {
    if (!enabled) return
    const listen = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (isTyping(event.target) || overlayOpen()) return
      if (handler.current(event.key)) event.preventDefault()
    }
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [enabled])
}
