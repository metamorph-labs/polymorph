import { useEffect, useRef } from 'react'

/**
 * Keys that work anywhere on a page. A key is the product's only while the person is not typing
 * and no menu, dialog or list is open, because each of those has keys of its own.
 */

const TYPING = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]'
const OVERLAYS = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'

/** Whether a key press belongs to a field or an open overlay. */
export function isTaken(event: KeyboardEvent): boolean {
  const target = event.target
  if (target instanceof Element && target.closest(TYPING) !== null) return true
  return document.querySelector(OVERLAYS) !== null
}

export type KeyHandler = (key: string, event: KeyboardEvent) => boolean

/**
 * Calls `handler` for each key pressed with no Control, Alt or Command held, while the page has
 * the keys. The handler returns whether it used the key, and a used key does nothing else.
 */
export function useKeys(handler: KeyHandler, enabled = true): void {
  const held = useRef(handler)
  useEffect(() => {
    held.current = handler
  }, [handler])
  useEffect(() => {
    if (!enabled) return undefined
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
      if (isTaken(event)) return
      if (held.current(event.key, event)) event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])
}

/** Calls `open` on Command+K or Control+K, wherever focus is. */
export function usePaletteKey(open: () => void): void {
  const held = useRef(open)
  useEffect(() => {
    held.current = open
  }, [open])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        held.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
