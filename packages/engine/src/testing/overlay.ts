'use client'

/**
 * Waits for an overlay to settle after an action: opened, drawn and holding focus, or closed with
 * focus back on the page.
 *
 * The members open and close their overlays a frame or a task after the press that asks for it.
 * A Radix overlay plays its entrance before focus moves in, a Zag machine focuses its panel a
 * frame after it opens, and an overlay gives focus back to its trigger after its exit. A test
 * that reads the overlay or `document.activeElement` straight after the press reads a state the
 * overlay is passing through, and passes or fails by timing. These helpers run the action and
 * wait until the overlay has settled, so the test reads the state a person would see.
 *
 * An overlay is an element whose role is one the vocabulary's overlays take (`OVERLAY_ROLES`).
 * One that was already on the page before the action is not the one the action opened, so a
 * listbox drawn inline is never taken for a popup.
 */

/** The roles an overlay's panel takes: a dialog or sheet, a menu, a listbox popup, a tooltip. */
const OVERLAY_ROLES =
  '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="tooltip"]'

/** How long each helper waits for the overlay to settle, in milliseconds. */
const SETTLE = 2000

export interface OverlayOptions {
  /** How long to wait for the overlay to settle, in milliseconds. 2000 by default. */
  timeout?: number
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

function shown(element: Element): boolean {
  return (
    element.isConnected &&
    element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  )
}

/** Whether a motion on the element or inside it is still running towards an end. */
function moving(element: Element): boolean {
  if (typeof element.getAnimations !== 'function') return false
  return element
    .getAnimations({ subtree: true })
    .some(
      (motion) =>
        motion.playState === 'running' &&
        motion.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY,
    )
}

/** The overlays drawn on the page now. */
const overlays = (): Element[] => [...document.querySelectorAll(OVERLAY_ROLES)].filter(shown)

/** Whether focus is on no element a person can act on. */
const lost = (element: Element | null): boolean =>
  element === null || element === document.body || element === document.documentElement

/**
 * Whether focus is where an open overlay keeps it: inside the overlay, or on the control that
 * names it, as a combobox's field keeps focus while its listbox shows the active option, and a
 * trigger keeps it while its tooltip describes it.
 */
function holdsFocus(overlay: Element): boolean {
  const active = document.activeElement
  if (active === null) return false
  if (overlay.contains(active)) return true
  const id = overlay.id
  if (id === '') return false
  return ['aria-controls', 'aria-owns', 'aria-describedby', 'aria-activedescendant'].some(
    (attribute) => (active.getAttribute(attribute) ?? '').split(/\s+/).includes(id),
  )
}

/** An element as a failure names it: its role or tag, and its label or text. */
function named(element: Element | null): string {
  if (element === null) return 'nothing'
  if (element === document.body || element === document.documentElement) {
    return `the document's <${element.tagName.toLowerCase()}>`
  }
  const role = element.getAttribute('role') ?? element.tagName.toLowerCase()
  const label = element.getAttribute('aria-label') ?? element.textContent ?? ''
  const text = label.replace(/\s+/g, ' ').trim()
  const short = text.length > 60 ? `${text.slice(0, 59)}…` : text
  return short === '' ? role : `${role} "${short}"`
}

/**
 * Runs an action that opens an overlay, waits until the overlay is drawn, its entrance has ended
 * and it holds focus, and returns it. Throws when no overlay opened, or when focus is elsewhere
 * once the wait is over.
 *
 * ```ts
 * const dialog = await overlayOpenedBy(() => userEvent.click(page.getByRole('button', { name: 'Invite' })))
 * expect(dialog).toHaveAccessibleName('Invite a teammate')
 * ```
 */
export async function overlayOpenedBy(
  action: () => unknown,
  options: OverlayOptions = {},
): Promise<Element> {
  const timeout = options.timeout ?? SETTLE
  const before = new Set(overlays())
  await action()

  const until = performance.now() + timeout
  let opened: Element | undefined
  for (;;) {
    await frame()
    opened = overlays()
      .filter((overlay) => !before.has(overlay))
      .at(-1)
    if (opened !== undefined && !moving(opened) && holdsFocus(opened)) return opened
    if (performance.now() >= until) break
  }

  if (opened === undefined) {
    throw new Error(
      `No overlay opened: ${String(timeout)}ms after the action, no dialog, menu, listbox or ` +
        'tooltip was drawn that was not on the page before it.',
    )
  }
  throw new Error(
    `The overlay opened and did not settle: ${String(timeout)}ms after the action, ` +
      `${named(opened)} ${moving(opened) ? 'is still moving' : 'is drawn'}, and focus is on ` +
      `${named(document.activeElement)}, outside it. An overlay a person opens takes focus, or ` +
      'keeps it on the control that names it.',
  )
}

/**
 * Runs an action that closes the open overlay, waits until every overlay that was open has left
 * the page or is hidden and focus is back on an element, and returns that element. Throws when
 * no overlay was open, when one is still drawn once the wait is over, or when focus was lost.
 *
 * ```ts
 * const focused = await overlayClosedBy(() => userEvent.keyboard('{Escape}'))
 * expect(focused).toBe(page.getByRole('button', { name: 'Invite' }).element())
 * ```
 */
export async function overlayClosedBy(
  action: () => unknown,
  options: OverlayOptions = {},
): Promise<Element> {
  const timeout = options.timeout ?? SETTLE
  const open = overlays()
  if (open.length === 0) {
    throw new Error('No overlay is open, so there is none for the action to close.')
  }
  await action()

  const until = performance.now() + timeout
  for (;;) {
    await frame()
    const drawn = open.filter(shown)
    const active = document.activeElement
    // An overlay that has faded out can still hold focus until it leaves the page, so focus
    // inside one is not yet given back.
    const given = !lost(active) && !open.some((overlay) => overlay.contains(active))
    if (drawn.length === 0 && given) return active as Element
    if (performance.now() >= until) {
      const still = drawn[0]
      if (still !== undefined) {
        throw new Error(
          `The overlay did not close: ${String(timeout)}ms after the action, ${named(still)} ` +
            'is still drawn.',
        )
      }
      throw new Error(
        lost(active)
          ? `Focus was lost: ${String(timeout)}ms after the overlay closed, focus is on ` +
              `${named(active)}. An overlay that closes gives focus back to its trigger, or to ` +
              'where it was before the overlay opened.'
          : `Focus was not given back: ${String(timeout)}ms after the overlay closed, focus is ` +
              `still on ${named(active)}, inside it.`,
      )
    }
  }
}
