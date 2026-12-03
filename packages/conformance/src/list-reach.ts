import { queryAllByRole } from '@testing-library/dom'
import { expect } from 'vitest'

/**
 * Whether an open popup list is in the accessibility tree, which the laws for
 * a field's list read (`combobox-list.ts`, `multi-select-list.ts`,
 * `phone-input.ts`). A field drives its list by `aria-activedescendant`, and
 * an element inside an `aria-hidden="true"` or `inert` subtree is outside the
 * tree: a screen reader's own navigation cannot reach the options, and a
 * query by role, which reads the same rules, finds none. A substrate may hide
 * the rest of the page while the list is open; it may not hide the list.
 */

/** The element itself, or the nearest ancestor, that takes it out of the accessibility tree. */
export function hiddenBy(element: Element): Element | null {
  return element.closest('[aria-hidden="true"], [inert]')
}

/** Expects the list and every option in it to be in the accessibility tree. */
export function expectInReach(list: HTMLElement): void {
  const options = [...list.querySelectorAll<HTMLElement>('[role="option"]')]
  expect(options.length, 'the open list holds no option').toBeGreaterThan(0)
  for (const element of [list, ...options]) {
    const by = hiddenBy(element)
    expect(
      by,
      `${element.getAttribute('role')} "${element.textContent?.trim()}" is hidden by ${by?.outerHTML.slice(0, 120)}`,
    ).toBeNull()
  }
  // A query by role reads the accessibility tree's own rules, as an application's test does.
  expect(queryAllByRole(list.ownerDocument.body, 'option').length).toBeGreaterThanOrEqual(
    options.length,
  )
}
