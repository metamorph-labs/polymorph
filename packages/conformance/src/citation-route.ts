import { beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for Citation's routing seam (`design/components/citation.md` §Routing), which every
 * web shell's Citation test calls with a mount of its own. Unrouted, the mark opens its source in
 * a new tab and the browser keeps every click. Given `onNavigate`, the mark opens in this tab: a
 * click with the primary button and no modifier key, that no other handler has taken, goes to
 * `onNavigate` with the source's `href`, with the browser's navigation stopped, and every other
 * click stays the browser's.
 */

export interface CitationRouteSource {
  readonly title: string
  readonly href: string
  readonly domain?: string
}

export interface CitationRouteLaw {
  /** The shell's name as the law's titles say it: `Svelte`. */
  readonly shell: string
  /** Mounts the shell's Citation with these props, and `onNavigate` as its handler when given. */
  mount(props: {
    readonly index: number
    readonly source: CitationRouteSource
    readonly onNavigate?: (href: string) => void
  }): Promise<unknown>
}

const SOURCE: CitationRouteSource = {
  title: 'Webhook delivery and retries',
  href: '#webhook-retries',
  domain: 'docs.example.org',
}

const MODIFIED: MouseEventInit[] = [
  { metaKey: true },
  { ctrlKey: true },
  { shiftKey: true },
  { altKey: true },
  { button: 1 },
]

/** The mark the last mount drew. */
function mark(): HTMLAnchorElement {
  const marks = document.querySelectorAll<HTMLAnchorElement>('a[data-member="citation"]')
  const found = marks[marks.length - 1]
  if (found === undefined) throw new Error('no Citation mark is drawn as a link')
  return found
}

/**
 * Dispatches a click on `element` and reports whether the member took the navigation from the
 * browser. A listener on the document hears the click after the member, reads its decision, and
 * then stops the navigation itself, so a click the member leaves alone does not move the runner's
 * page. `before` prevents the click's default first, as another handler that took it would.
 */
function taken(element: Element, init: MouseEventInit = {}, before = false): boolean {
  let prevented = false
  const first = (event: Event) => event.preventDefault()
  const watch = (event: Event) => {
    prevented = event.defaultPrevented
    event.preventDefault()
  }
  if (before) document.addEventListener('click', first, true)
  document.addEventListener('click', watch)
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }))
  document.removeEventListener('click', watch)
  document.removeEventListener('click', first, true)
  return prevented
}

export function citationRouteLaw(law: CitationRouteLaw): void {
  describe(`Citation's routing seam in ${law.shell}`, () => {
    beforeAll(installTestTheme)

    it('opens an unrouted source in a new tab, and leaves every click to the browser', async () => {
      await law.mount({ index: 1, source: SOURCE })
      const link = mark()
      expect(link.getAttribute('href')).toBe(SOURCE.href)
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toBe('noreferrer')
      expect(taken(link), 'the member took a click with no router').toBe(false)
    })

    it('opens a routed source in this tab, and hands a plain click to onNavigate', async () => {
      const onNavigate = vi.fn<(href: string) => void>()
      await law.mount({ index: 1, source: SOURCE, onNavigate })
      const link = mark()
      expect(link.getAttribute('href')).toBe(SOURCE.href)
      expect(link.hasAttribute('target'), 'a routed mark opens a new tab').toBe(false)
      expect(link.getAttribute('aria-label')).toBe(`1. ${SOURCE.title}`)
      expect(taken(link), 'the browser kept a click the router takes').toBe(true)
      expect(onNavigate).toHaveBeenCalledExactlyOnceWith(SOURCE.href)
    })

    it('leaves a click that opens a tab or a window, or that a handler took, to the browser', async () => {
      const onNavigate = vi.fn<(href: string) => void>()
      await law.mount({ index: 1, source: SOURCE, onNavigate })
      const link = mark()
      for (const init of MODIFIED) expect(taken(link, init), JSON.stringify(init)).toBe(false)
      taken(link, {}, true)
      expect(onNavigate).not.toHaveBeenCalled()
    })
  })
}
