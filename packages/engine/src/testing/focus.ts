'use client'

/**
 * Where keyboard focus is after an action, and a failure when it is lost.
 *
 * Focus is lost when the element that has it leaves the page, or is hidden, and nothing moves
 * into its place: the browser puts focus on the document's body. A keyboard user then starts again
 * from the top of the page, and a screen reader says nothing about where they are. A dialog that
 * closes after its trigger is gone, a step that replaces the field that had focus and a row
 * removed by its own button all do this unless something moves focus on purpose. Nothing on the
 * screen shows it, so a test asks.
 *
 * The members move focus a frame or a task after the change that causes it: an overlay gives it
 * back to its trigger once it has closed, and an archetype moves it to a new page once the page is
 * drawn. So the check waits for focus to settle before it reads where focus is.
 */

/** How long `focusAfter` waits for focus to leave the body, in milliseconds. */
const SETTLE = 1000

/** The frames focus is given to settle before it is read the first time. */
const FRAMES = 2

export interface FocusAfterOptions {
  /** How long to wait for focus to leave the document's body, in milliseconds. 1000 by default. */
  timeout?: number
}

/** An element as a failure names it: its role or tag, and its label or text. */
function named(element: Element | null): string {
  if (element === null) return 'nothing'
  if (element === document.body || element === document.documentElement) {
    return `the document's <${element.tagName.toLowerCase()}>`
  }
  const role = element.getAttribute('role') ?? element.tagName.toLowerCase()
  const labelled = element.getAttribute('aria-labelledby')
  const label =
    element.getAttribute('aria-label') ??
    (labelled === null
      ? null
      : labelled
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent ?? '')
          .join(' ')) ??
    element.textContent ??
    ''
  const text = label.replace(/\s+/g, ' ').trim()
  const shown = text.length > 60 ? `${text.slice(0, 59)}…` : text
  return shown === '' ? role : `${role} "${shown}"`
}

/** Whether focus is on no element a person can act on. */
function lost(element: Element | null): boolean {
  return element === null || element === document.body || element === document.documentElement
}

/**
 * The next frame, or 50ms where the page draws no frames: a hidden page runs no animation frame,
 * and the wait must still end.
 */
const frame = (): Promise<void> =>
  new Promise((drawn) => {
    const late = setTimeout(drawn, 50)
    requestAnimationFrame(() => {
      clearTimeout(late)
      drawn()
    })
  })

/**
 * Runs an action, waits for focus to settle, and returns the element that has focus. Throws when
 * focus is on the document's body, or nowhere, once the wait is over.
 *
 * The action is what a person does: a press, a key, a submit, or a change of state the test makes
 * as the product would. Focus is read after two frames, and while it is on the body it is read
 * again on each frame until `timeout`, because a member that gives focus back does so after its
 * exit. The element returned is where focus settled, so a test states where it should be:
 *
 * ```ts
 * const focused = await focusAfter(() => userEvent.click(screen.getByRole('button', { name: 'Remove' })))
 * expect(focused).toBe(screen.getByRole('list', { name: 'Team' }))
 * ```
 */
export async function focusAfter(
  action: () => unknown,
  options: FocusAfterOptions = {},
): Promise<Element> {
  const timeout = options.timeout ?? SETTLE
  const before = named(document.activeElement)
  await action()
  for (let index = 0; index < FRAMES; index += 1) await frame()

  const until = performance.now() + timeout
  while (lost(document.activeElement) && performance.now() < until) await frame()

  const active = document.activeElement
  if (active === null || lost(active)) {
    throw new Error(
      `Focus was lost: ${String(timeout)}ms after the action, focus is on ${named(active)}, ` +
        `where a keyboard user starts again from the top of the page. Before the action it was ` +
        `on ${before}. Move focus on purpose when the element that had it leaves the page: to ` +
        'the new step, the list the removed row was in, or the trigger the overlay opened from.',
    )
  }
  return active
}
