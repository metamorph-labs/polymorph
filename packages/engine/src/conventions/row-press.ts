/**
 * Whether a press reached a clickable table row as the row's own. A row that opens on a press
 * holds content that acts on a press of its own: a link, a button, a switch, a menu trigger, a
 * field. A press on one of those is that control's, so the row does not open as well.
 *
 * A press that reaches the row from outside its document subtree is not the row's either. React
 * and Solid pass an event from a portal to the component that holds the portal, so a press in a
 * menu opened from a row's menu trigger reaches the row although the menu is in the body.
 */

/**
 * What acts on a press of its own. A `[tabindex]` covers any other focusable element, and a
 * `label` passes its press to its control. A cell that takes the grid's stop has a `tabindex`
 * and is excluded where this is read, because a press on a cell is the row's.
 */
const CONTROL = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  'summary',
  'label',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
  '[role="button"]',
  '[role="link"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="radio"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="tab"]',
  '[role="combobox"]',
  '[role="slider"]',
].join(', ')

/**
 * Whether a press on `target` is `row`'s own: inside the row's document subtree and not inside a
 * control in it. A press on a cell or on a cell's text is the row's.
 */
export function rowOwnsPress(row: Element, target: EventTarget | null): boolean {
  if (!(target instanceof Element) || !row.contains(target)) return false
  const control = target.closest(CONTROL)
  return control === null || !row.contains(control) || control === row || control.matches('th, td')
}
