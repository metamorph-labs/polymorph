/** What the global shortcuts read from the page: where focus is, and whether a key is being typed. */

import { paths } from '../router'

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

/** What the address of every issue starts with. */
const ISSUE_ADDRESS = `${paths.issues}/`

const ISSUE_LINK = `a[href^="${ISSUE_ADDRESS}"]`

/** The key of the issue a link names, or `null` for the new-issue link. */
function keyOf(link: Element | null): string | null {
  const href = link?.getAttribute('href') ?? ''
  const id = decodeURIComponent(href.replace(ISSUE_ADDRESS, ''))
  return id === '' || id === 'new' || id.includes('/') ? null : id
}

/**
 * The issue focus is on: the link that has focus, the one in the table row, list item or card
 * around it, or the board card it is in, whose id is the issue's key.
 */
export function focusedIssue(): string | null {
  const active = document.activeElement
  if (active === null || active === document.body) return null
  if (active.matches(ISSUE_LINK)) return keyOf(active)
  const onBoard = active.closest('[data-board-item]')
  if (onBoard !== null) return onBoard.getAttribute('data-board-item')
  const holder = active.closest('tr, li, [data-member="Card"]')
  return keyOf(holder?.querySelector(ISSUE_LINK) ?? null)
}

/**
 * Moves focus one row down or up in the page's grid, as the arrow key does. With focus outside
 * the grid, it goes to the first row's issue.
 */
export function moveRow(direction: 1 | -1): void {
  const active = document.activeElement
  if (active instanceof HTMLElement && active.closest('table[role="grid"]') !== null) {
    active.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: direction === 1 ? 'ArrowDown' : 'ArrowUp',
        bubbles: true,
        cancelable: true,
      }),
    )
    return
  }
  document.querySelector<HTMLElement>(`table[role="grid"] tbody ${ISSUE_LINK}`)?.focus()
}

/** Moves focus to the page's search field. False when the page has none. */
export function focusSearch(): boolean {
  const field = document.querySelector<HTMLInputElement>('main input[type="search"]')
  field?.focus()
  field?.select()
  return field !== null
}
