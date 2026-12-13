/**
 * A development warning for a law a type cannot express, the counterpart of
 * the React foundation's `useDevWarning` for a framework that is not React. A
 * member calls it from an effect, so the message appears once per mount and
 * again when the condition changes, not once per render.
 *
 * `process.env.NODE_ENV` is written as the bare member expression that every
 * application bundler replaces, so the body drops out of the application's
 * production build. The engine's own library build leaves it in place, because
 * the application decides which build it is. It is declared locally, because
 * the engine compiles with no ambient environment types.
 */

import { gallerySlug } from './slug'

declare const process: { env: { NODE_ENV?: string } }

export function devWarning(unlawful: boolean, message: string): void {
  if (process.env.NODE_ENV === 'production') return
  if (unlawful) console.warn(`polymorph: ${message}`)
}

/** The page archetypes, each of which brings its own measure and insets. */
const PAGE_ARCHETYPES = [
  'ListPage',
  'DetailPage',
  'FormPage',
  'SettingsPage',
  'Dashboard',
  'SearchPage',
  'MasterDetailPage',
  'ConversationPage',
  'AuthPage',
]

/**
 * Warns in development when AppShell's `contentLayout="page"` reading surface
 * holds a page archetype. The surface and the archetype each draw the page's
 * insets, so the content starts twice as far from the edge as either intends.
 * `page` is the surface; a shell with `contentLayout="full"` has none and
 * passes `null`. Reads the DOM now and again when the surface's content
 * changes, because a router puts the archetype several components below the
 * shell and draws it after the shell mounts. Each archetype is reported once.
 * Returns the function that stops watching.
 */
export function watchArchetypeInPage(page: Element | null | undefined): () => void {
  if (process.env.NODE_ENV === 'production' || page == null) return () => {}
  const told = new WeakSet<Element>()
  const check = () => {
    for (const name of PAGE_ARCHETYPES) {
      const found = page.querySelector(`[data-member="${gallerySlug(name)}"]`)
      if (found === null || told.has(found)) continue
      told.add(found)
      devWarning(
        true,
        `AppShell: contentLayout="page" holds a ${name}, which brings its own measure and ` +
          'insets, so the page is inset twice. Leave contentLayout at "full" for a page built on ' +
          'a page archetype; "page" is for a screen composed straight from controls.',
      )
    }
  }
  check()
  const View = page.ownerDocument.defaultView?.MutationObserver
  if (View === undefined) return () => {}
  const observer = new View(check)
  observer.observe(page, { childList: true, subtree: true })
  return () => observer.disconnect()
}

/** How long the content region stays unchanged before the content-inset warning reads it. */
const QUIET = 500

/** The members a screen draws that show an edge: a control, or a box that paints. */
const CONTROL = 'a[href], button, input, select, textarea, [role="button"]'

const CORNERS = [
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-right-radius',
  'border-bottom-left-radius',
]

/** Whether a box draws an edge of its own: a border, a fill or a shadow. */
function paintsEdge(style: CSSStyleDeclaration): boolean {
  return (
    parseFloat(style.borderLeftWidth) > 0 ||
    parseFloat(style.borderRightWidth) > 0 ||
    !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(style.backgroundColor) ||
    style.backgroundImage !== 'none' ||
    style.boxShadow !== 'none'
  )
}

/**
 * Whether something around a node inside `region` places it at an edge on purpose: a positioned
 * box (an overlay places itself), or a region that pans sideways and carries its content past its
 * own edges.
 */
function placed(node: Element, region: Element, view: Window): boolean {
  for (
    let level: Element | null = node;
    level !== null && level !== region;
    level = level.parentElement
  ) {
    const style = view.getComputedStyle(level)
    if (style.position === 'fixed' || style.position === 'absolute') return true
    if (level !== node && (style.overflowX === 'auto' || style.overflowX === 'scroll')) return true
  }
  return false
}

/** The box of the words a node holds itself, outside any child element, or `null`. */
function wordsBox(node: Element): DOMRect | null {
  const range = node.ownerDocument.createRange()
  let left = Infinity
  let right = -Infinity
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType !== 3 || (child.textContent ?? '').trim() === '') continue
    range.selectNodeContents(child)
    const box = range.getBoundingClientRect()
    if (box.width === 0) continue
    left = Math.min(left, box.left)
    right = Math.max(right, box.right)
  }
  return left === Infinity ? null : new DOMRect(left, 0, right - left, 1)
}

/**
 * Warns in development when AppShell's `contentLayout="full"` content region holds a screen with
 * no inset: a member that shows an edge, or a line of text, lies against the region's left or
 * right edge, and no page archetype is there to inset the page. `frame` is the shell's root; a
 * shell with `contentLayout="page"` passes `null`, because its reading surface insets the page.
 *
 * It reads the layout a frame after the shell's content changes, because a router draws the page
 * after the shell mounts. A bar that spans the region and anything positioned are passed over, as
 * the layout measure's `page-edge` fault passes them over. Text is measured by the box of its
 * own words. The shell is reported once. Returns the
 * function that stops watching.
 */
export function watchContentInset(frame: Element | null | undefined): () => void {
  if (process.env.NODE_ENV === 'production' || frame == null) return () => {}
  const view = frame.ownerDocument.defaultView
  if (view === null) return () => {}
  let told = false
  let pending: number | undefined
  const check = () => {
    pending = undefined
    const region = frame.querySelector('main')
    if (told || region === null) return
    const archetype = PAGE_ARCHETYPES.some(
      (name) => region.querySelector(`[data-member="${gallerySlug(name)}"]`) !== null,
    )
    // The region counts only when it paints, so its edge can be seen, as the layout measure's
    // `page-edge` counts a `main`.
    if (archetype || !paintsEdge(view.getComputedStyle(region))) return
    const outer = region.getBoundingClientRect()
    const left = outer.left + region.clientLeft
    const right = left + region.clientWidth
    for (const node of Array.from(region.querySelectorAll('*'))) {
      const style = view.getComputedStyle(node)
      const member =
        node.hasAttribute('data-member') && (node.matches(CONTROL) || paintsEdge(style))
      const box = member
        ? node.getBoundingClientRect()
        : style.display === 'inline'
          ? null
          : wordsBox(node)
      if (box === null || box.width <= 1 || (member && box.height <= 1)) continue
      if (Math.abs(box.left - left) > 1 && Math.abs(right - box.right) > 1) continue
      const bar =
        member &&
        CORNERS.every((corner) => parseFloat(style.getPropertyValue(corner)) === 0) &&
        box.width >= right - left - 1
      if (bar || placed(node, region, view)) continue
      told = true
      devWarning(
        true,
        'AppShell: contentLayout="full" holds a screen with no inset: ' +
          `${node.getAttribute('data-member') ?? node.tagName.toLowerCase()} lies against the ` +
          'edge of the content region. Set contentLayout="page" for a screen composed straight ' +
          'from controls; a page built on a page archetype is inset by the archetype.',
      )
      observer.disconnect()
      return
    }
  }
  // The check reads the style and the box of every node in the region, so it runs once the
  // region has been still for QUIET milliseconds, not on each change while a page loads.
  const schedule = () => {
    if (pending !== undefined) view.clearTimeout(pending)
    pending = view.setTimeout(check, QUIET)
  }
  const observer = new view.MutationObserver(schedule)
  schedule()
  observer.observe(frame, { childList: true, subtree: true })
  return () => {
    observer.disconnect()
    if (pending !== undefined) view.clearTimeout(pending)
  }
}
