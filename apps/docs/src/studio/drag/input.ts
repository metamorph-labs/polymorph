/**
 * Whether the person last used a pointer or the keys, for a control that does one thing for each:
 * a member in Insert is put in at once when it is pressed with a pointer, and picked up to be
 * walked to its place when it is chosen with Enter or Space. The browser says neither on a
 * button's click, so the last pointer press or key press before it decides.
 */

let last: 'pointer' | 'keys' = 'pointer'
let listening = false

function listen() {
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener('pointerdown', () => (last = 'pointer'), true)
  window.addEventListener('keydown', () => (last = 'keys'), true)
}

/** Starts reading the person's input; a part that asks `lastInput` calls it when it is drawn. */
export const watchInput = listen

/** How the person last pressed something: with a pointer, or with the keys. */
export function lastInput(): 'pointer' | 'keys' {
  listen()
  return last
}
