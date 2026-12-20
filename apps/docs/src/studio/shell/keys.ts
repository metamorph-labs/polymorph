/**
 * Studio's keys for the whole project: Command or Control with Z undoes, with Shift and Z, or Y,
 * redoes, and with S saves. In a text field, Z and Y are the field's own, so a person undoes their
 * typing there as in any field; S saves from anywhere, and the browser's own save of the page never
 * opens.
 */

export type ProjectCommand = 'undo' | 'redo' | 'save'

/** The keys an event carries, as `KeyboardEvent` names them. */
export interface Keys {
  key: string
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}

/** Whether the person is typing in `target`: a text field, a text area or editable text. */
export function typingIn(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target instanceof HTMLTextAreaElement) return !target.readOnly
  if (!(target instanceof HTMLInputElement)) return false
  const typed = ['text', 'search', 'email', 'url', 'tel', 'password', 'number']
  return typed.includes(target.type) && !target.readOnly
}

/**
 * The command `keys` ask for, or `null`. Command on a Mac and Control elsewhere; either is taken,
 * since a person on another keyboard layout or a remote desktop may send the other.
 */
export function commandFor(keys: Keys, target: EventTarget | null = null): ProjectCommand | null {
  if (!(keys.metaKey || keys.ctrlKey) || keys.altKey) return null
  const key = keys.key.toLowerCase()
  if (key === 's') return keys.shiftKey ? null : 'save'
  if (typingIn(target)) return null
  if (key === 'z') return keys.shiftKey ? 'redo' : 'undo'
  if (key === 'y' && !keys.shiftKey) return 'redo'
  return null
}

/** The modifier key's name on this device, for the keys a menu lists. */
export function modifier(platform = typeof navigator === 'undefined' ? '' : navigator.platform) {
  return /mac|iphone|ipad/i.test(platform) ? '⌘' : 'Ctrl+'
}
