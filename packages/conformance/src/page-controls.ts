import { page } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { MountAdapter } from './run'

/**
 * The law for the two controls a page draws in its header and no application writes: the way
 * back above the title (`design/components/page-header.md`, The way back) and the Refresh control
 * at the end of the actions (`design/archetypes/list-page.md`, Refreshing). Every web shell's
 * archetype tests call it with their adapter.
 *
 * A contract statement holds each control's role, name, press and busy state. This law holds
 * what a statement cannot read: where each is drawn, against DetailPage's way back, which is the
 * drawing every other page copies; that the page draws neither without its props; and that a
 * page keeps what it draws while it refreshes.
 */

export interface PageControlsLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

interface Page {
  readonly member: string
  readonly slug: string
  /** The entry that draws the way back. */
  readonly back: string
  /** An entry without the way back or the Refresh control: the member as it was. */
  readonly plain: string
  /** The entry that draws the Refresh control, for the pages that take `onRefresh`. */
  readonly refresh?: string
  /** The entry with `refreshing`. */
  readonly refreshing?: string
}

/** DetailPage's way back, which every other page draws in the same place. */
const REFERENCE = { member: 'DetailPage', state: 'minimal — a way back, a name and a body' }

const BACK_AND_REFRESH =
  'a way back and a refresh — back above the title, Refresh after the actions'
const BACK = 'a way back — the back above the title, before the h1'

const PAGES: readonly Page[] = [
  {
    member: 'PageHeader',
    slug: 'page-header',
    back: 'with a way back — the back above the title, before the h1',
    plain: 'full',
  },
  {
    member: 'DetailPage',
    slug: 'detail-page',
    back: 'everything — back, meta, actions, tabs and an aside',
    plain: 'no way back — the frame draws it, so the picture is first',
    refresh: 'a refresh — the Refresh control after the actions',
    refreshing: 'refreshing — the body and the aside stay while the Refresh control is busy',
  },
  {
    member: 'ListPage',
    slug: 'list-page',
    back: BACK_AND_REFRESH,
    plain: 'full — header, filters, table',
    refresh: BACK_AND_REFRESH,
    refreshing: 'refreshing — the rows stay while the Refresh control is busy',
  },
  {
    member: 'Dashboard',
    slug: 'dashboard',
    back: BACK_AND_REFRESH,
    plain: 'three stats, a table and a narrow column',
    refresh: BACK_AND_REFRESH,
    refreshing: 'refreshing — the numbers stay while the Refresh control is busy',
  },
  {
    member: 'SearchPage',
    slug: 'search-page',
    back: BACK_AND_REFRESH,
    plain: 'results in groups — a heading over each kind',
    refresh: BACK_AND_REFRESH,
    refreshing: 'refreshing — the results stay while the Refresh control is busy',
  },
  {
    member: 'MasterDetailPage',
    slug: 'master-detail-page',
    back: 'a way back and a refresh — the page’s way back above the title, Refresh after the actions',
    plain: 'an item selected — the list beside its detail',
    refresh:
      'a way back and a refresh — the page’s way back above the title, Refresh after the actions',
    refreshing: 'refreshing — both panes stay while the Refresh control is busy',
  },
  {
    member: 'FormPage',
    slug: 'form-page',
    back: BACK,
    plain: 'a header, one card and the committing row',
  },
  {
    member: 'SettingsPage',
    slug: 'settings-page',
    back: BACK,
    plain: 'two groups, which is what a settings screen looks like',
  },
  {
    member: 'ConversationPage',
    slug: 'conversation-page',
    back: BACK,
    plain: 'a conversation — the thread over the composer',
  },
]

const box = (element: Element) => element.getBoundingClientRect()

const precedes = (first: Node, then: Node) =>
  (first.compareDocumentPosition(then) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

/** The elements a reader reaches with Tab, in the document's order. */
const TABBABLE =
  'button:not([disabled]), a[href], input:not([type="hidden"]):not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

/** The way back's Button: the header's part, or DetailPage's own. */
function wayBack(root: HTMLElement): HTMLElement | null {
  return root.querySelector<HTMLElement>(
    '[data-page-header-part="back"] button, [data-detail-page-part="back"] button',
  )
}

/** The Refresh control: the one icon-only Button in the page's header row. */
function refreshControl(root: HTMLElement, title: HTMLElement): HTMLElement | null {
  const header =
    root.querySelector<HTMLElement>('[data-member="page-header"]') ??
    // DetailPage draws its own header row: the box that holds the title and the actions.
    title.parentElement?.closest<HTMLElement>('div:has(button)') ??
    null
  return header?.querySelector<HTMLElement>('button[data-icon-only]') ?? null
}

/** The member's text, less the text inside `except`. */
function textOf(root: HTMLElement, except: HTMLElement | null): string {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const parts: string[] = []
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (except !== null && except.contains(node)) continue
    parts.push(node.textContent ?? '')
  }
  return parts.join('').replace(/\s+/g, ' ').trim()
}

export function pageControlsLaw({ shell, adapter }: PageControlsLaw): void {
  describe(`${shell} page archetypes — the way back and the Refresh control`, () => {
    beforeAll(installTestTheme)

    let unmount: (() => void) | undefined

    afterEach(async () => {
      unmount?.()
      unmount = undefined
      await page.viewport(1280, 800)
    })

    async function mounted(
      member: string,
      slug: string,
      state: string,
      overrides?: Readonly<Record<string, boolean>>,
    ): Promise<{ root: HTMLElement; title: HTMLElement }> {
      unmount?.()
      const drawn = await adapter.mount(member, { state, overrides })
      unmount = drawn.unmount
      return vi.waitFor(
        () => {
          const root = drawn.root.querySelector<HTMLElement>(`[data-member="${slug}"]`)
          if (root === null) throw new Error(`the entry draws no ${member}`)
          const title = root.querySelector<HTMLElement>('h1')
          if (title === null) throw new Error(`the ${member} draws no h1`)
          return { root, title }
        },
        { timeout: 3000 },
      )
    }

    /** How far below the way back the title starts, on DetailPage, measured once. */
    let reference: { gap: number; height: number } | undefined

    async function measured(): Promise<{ gap: number; height: number }> {
      if (reference !== undefined) return reference
      const { root, title } = await mounted(REFERENCE.member, 'detail-page', REFERENCE.state)
      const back = wayBack(root)
      expect(back, 'DetailPage’s way back').not.toBeNull()
      const button = box(back as HTMLElement)
      reference = { gap: box(title).top - button.bottom, height: button.height }
      unmount?.()
      unmount = undefined
      return reference
    }

    for (const each of PAGES) {
      it(`${each.member} draws the way back above the title, where DetailPage draws it`, async () => {
        await page.viewport(1280, 800)
        const { gap, height } = await measured()
        const { root, title } = await mounted(each.member, each.slug, each.back)
        const back = await vi.waitFor(() => {
          const found = wayBack(root)
          if (found === null) throw new Error('no way back')
          return found
        })
        // First in the document and first in the tab order, before the title.
        expect(precedes(back, title)).toBe(true)
        expect(root.querySelector(TABBABLE), 'the first tab stop').toBe(back)
        // The same Button: ghost, neutral, small, as tall as DetailPage's.
        expect(back.getAttribute('data-variant')).toBe('ghost')
        expect(back.getAttribute('data-tone')).toBe('neutral')
        expect(back.getAttribute('data-size')).toBe('sm')
        expect(Math.abs(box(back).height - height)).toBeLessThan(0.5)
        // At the title's start edge, the same distance above it as on DetailPage.
        expect(Math.abs(box(back).left - box(title).left)).toBeLessThan(0.5)
        expect(Math.abs(box(title).top - box(back).bottom - gap)).toBeLessThan(0.5)
      })

      it(`${each.member} draws no way back without its props, and its title is its first line`, async () => {
        await page.viewport(1280, 800)
        const { root, title } = await mounted(each.member, each.slug, each.plain)
        expect(wayBack(root)).toBeNull()
        const header = root.querySelector<HTMLElement>('[data-member="page-header"]')
        if (header !== null) {
          // Nothing above the title in the header: it starts at the header's top.
          expect(Math.abs(box(title).top - box(header).top)).toBeLessThan(0.5)
        }
        if (each.refresh !== undefined) {
          expect(refreshControl(root, title), 'a Refresh control').toBeNull()
        }
      })

      const { refresh, refreshing } = each
      if (refresh === undefined || refreshing === undefined) continue

      it(`${each.member} draws the Refresh control after the application's actions`, async () => {
        await page.viewport(1280, 800)
        const { root, title } = await mounted(each.member, each.slug, refresh)
        const control = await vi.waitFor(() => {
          const found = refreshControl(root, title)
          if (found === null) throw new Error('no Refresh control')
          return found
        })
        expect(control.getAttribute('aria-label')).toBe('Refresh')
        expect(control.getAttribute('data-variant')).toBe('ghost')
        expect(control.getAttribute('data-tone')).toBe('neutral')
        expect(control.getAttribute('aria-busy')).toBeNull()
        // After the title and every other action of the header row, and at its end.
        const row = control.parentElement?.closest<HTMLElement>(':has(h1)') ?? root
        const actions = [...row.querySelectorAll<HTMLElement>('button')].filter(
          (button) => button !== control && precedes(title, button) && wayBack(root) !== button,
        )
        for (const action of actions) {
          expect(precedes(action, control)).toBe(true)
          expect(box(control).right).toBeGreaterThanOrEqual(box(action).right - 0.5)
        }
      })

      it(`${each.member} keeps what it draws while it refreshes`, async () => {
        await page.viewport(1280, 800)
        const before = await mounted(each.member, each.slug, refreshing, { refreshing: false })
        const idle = refreshControl(before.root, before.title)
        expect(idle?.getAttribute('aria-busy')).toBeNull()
        const shown = textOf(before.root, idle)
        const during = await mounted(each.member, each.slug, refreshing)
        const busy = await vi.waitFor(() => {
          const found = refreshControl(during.root, during.title)
          if (found?.getAttribute('aria-busy') !== 'true') throw new Error('not busy')
          return found
        })
        expect(textOf(during.root, busy)).toBe(shown)
      })
    }
  })
}
