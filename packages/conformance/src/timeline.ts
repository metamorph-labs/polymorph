import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { provideAppNavigation } from '@polymorph/engine'
import { createAgentBridge } from '@polymorph/engine/agent'
import { installTestTheme } from '@polymorph/engine/testing'

import { harness } from './harness'
import { restPointer, type MountAdapter, type Mounted, type Override } from './run'

/**
 * The law for a Timeline event that opens its detail or is picked
 * (`design/components/timeline.md`, The interactive event), which every web
 * shell's Timeline test calls with its own adapter. A contract statement reads
 * one part's role, name or attribute in a fixture entry. This law reads which
 * element a real press on a row reaches, where the router, the application's
 * navigation or the browser takes a click, where the marks and the rule are
 * drawn, and what an agent lists, from four entries of the states fixture.
 *
 * A real press is the test runner's: it presses a point and fails when an
 * element outside the one it presses would take the press there. So a press on
 * a row's time or mark is aimed at that point through the row, which the
 * title's stretched target covers. Every link's `href` is a fragment, and a
 * click the member leaves to the browser is stopped at the document.
 */

const READ = 'a history — mixed marks and tones'
const LINKED = 'events that open their detail — a read event between them'
const OPEN = 'the event whose detail is open is current'
const PICKED = 'events that are picked — the first is current'

export interface TimelineLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

const MODIFIED: MouseEventInit[] = [
  { metaKey: true },
  { ctrlKey: true },
  { shiftKey: true },
  { altKey: true },
  { button: 1 },
]

/**
 * Dispatches a click on a link and reports whether the member took it from
 * the browser. The watch is on the document, so it runs after the member's
 * handler and reads what the member decided, and then it cancels the click
 * itself, so a click the member leaves alone does not move the runner's page.
 */
function taken(link: Element, init: MouseEventInit = {}): boolean {
  let prevented = false
  const watch = (event: MouseEvent) => {
    prevented = event.defaultPrevented
    event.preventDefault()
  }
  document.addEventListener('click', watch)
  link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }))
  document.removeEventListener('click', watch)
  return prevented
}

/** A role's colour as the theme resolves it, so the law names no colour. */
function resolved(property: 'color' | 'background-color', token: string): string {
  const probe = document.createElement('span')
  probe.style.setProperty(property, `var(${token})`)
  document.body.append(probe)
  const value = getComputedStyle(probe).getPropertyValue(property)
  probe.remove()
  return value
}

/** A length token as the theme resolves it, in pixels. */
function length(token: string): number {
  const probe = document.createElement('span')
  probe.style.cssText = `display: block; inline-size: var(${token})`
  document.body.append(probe)
  const value = probe.getBoundingClientRect().width
  probe.remove()
  return value
}

const box = (element: Element) => element.getBoundingClientRect()
const px = (value: string) => Number.parseFloat(value)

export function timelineLaw({ shell, adapter }: TimelineLaw): void {
  describe(`${shell} Timeline — an event that opens its detail or is picked`, () => {
    beforeAll(installTestTheme)

    let mounted: Mounted | null = null
    const undo: (() => void)[] = []

    afterEach(() => {
      mounted?.unmount()
      mounted = null
      for (const step of undo.splice(0).reverse()) step()
    })

    async function draw(state: string, overrides?: Readonly<Record<string, Override>>) {
      mounted?.unmount()
      mounted = await adapter.mount(
        'Timeline',
        overrides === undefined ? { state } : { state, overrides },
      )
      const root = mounted.root.querySelector<HTMLElement>('[data-member="timeline"]')
      expect(root, `the entry "${state}" draws a Timeline`).not.toBeNull()
      return root as HTMLElement
    }

    const eventsOf = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>(':scope > li')]
    const markerOf = (event: HTMLElement) => event.firstElementChild as HTMLElement
    const markOf = (event: HTMLElement) => event.querySelector('[data-mark]') as HTMLElement
    const timeOf = (event: HTMLElement) =>
      (event.lastElementChild as HTMLElement).children[1] as HTMLElement

    /** Stops at the document every navigation a click would make. */
    function stopNavigation() {
      const stop = (event: Event) => event.preventDefault()
      document.addEventListener('click', stop)
      undo.push(() => document.removeEventListener('click', stop))
    }

    /** A real press at the centre of `target`, aimed through the row that holds it. */
    async function pressAt(row: HTMLElement, target: Element) {
      const outer = box(row)
      const inner = box(target)
      await userEvent.click(row, {
        position: {
          x: inner.left + inner.width / 2 - outer.left,
          y: inner.top + inner.height / 2 - outer.top,
        },
      })
    }

    it('draws an event with none of the props as text: no control, no stop, no surface', async () => {
      const root = await draw(READ)
      expect(root.querySelectorAll('a, button, [tabindex]')).toHaveLength(0)
      expect(root.querySelectorAll('[data-interactive], [data-current]')).toHaveLength(0)
      const events = eventsOf(root)
      for (const event of events) {
        const style = getComputedStyle(event)
        expect([
          style.paddingTop,
          style.paddingRight,
          style.paddingBottom,
          style.paddingLeft,
        ]).toEqual(['0px', '0px', '0px', '0px'])
      }
      expect(px(getComputedStyle(root).rowGap) || 0).toBe(0)
      const copy = events[0]?.lastElementChild as HTMLElement
      expect(px(getComputedStyle(copy).paddingBlockEnd)).toBeCloseTo(length('--pm-space-5'), 1)
    })

    it('makes an event with an href a link named by its title, whose target covers the row', async () => {
      const onNavigate = vi.fn()
      const root = await draw(LINKED, { onNavigate })
      const events = eventsOf(root)
      expect(events.map((event) => event.hasAttribute('data-interactive'))).toEqual([
        true,
        false,
        true,
        true,
      ])
      const links = [...root.querySelectorAll('a')]
      expect(links.map((link) => link.textContent?.trim())).toEqual([
        'Ticket opened',
        'Escalated to urgent',
        'Replied to the customer',
      ])
      expect(links.map((link) => link.getAttribute('href'))).toEqual([
        '#event-1',
        '#event-3',
        '#event-4',
      ])
      // The read event between them is text, and no stop.
      expect(events[1]?.querySelector('a, button, [tabindex]')).toBeNull()

      // A press on the time, and one on the mark, is a press on the event's link.
      await pressAt(events[2] as HTMLElement, timeOf(events[2] as HTMLElement))
      expect(onNavigate).toHaveBeenLastCalledWith('#event-3')
      await pressAt(events[0] as HTMLElement, markOf(events[0] as HTMLElement))
      expect(onNavigate).toHaveBeenLastCalledWith('#event-1')
      expect(onNavigate).toHaveBeenCalledTimes(2)
    })

    it('leaves a click that opens a tab or a window to the browser', async () => {
      const onNavigate = vi.fn()
      const root = await draw(LINKED, { onNavigate })
      const link = root.querySelector('a') as HTMLAnchorElement
      for (const init of MODIFIED) expect(taken(link, init), JSON.stringify(init)).toBe(false)
      expect(onNavigate).not.toHaveBeenCalled()
      expect(taken(link)).toBe(true)
      expect(onNavigate).toHaveBeenCalledExactlyOnceWith('#event-1')
    })

    it('routes through the application’s navigation when it has no router of its own, and its own wins', async () => {
      const app = vi.fn()
      const release = provideAppNavigation(app)
      undo.push(release)
      let root = await draw(LINKED)
      expect(taken(root.querySelector('a') as HTMLAnchorElement)).toBe(true)
      expect(app).toHaveBeenCalledExactlyOnceWith('#event-1')

      const own = vi.fn()
      root = await draw(LINKED, { onNavigate: own })
      expect(taken(root.querySelector('a') as HTMLAnchorElement)).toBe(true)
      expect(own).toHaveBeenCalledExactlyOnceWith('#event-1')
      expect(app).toHaveBeenCalledTimes(1)

      // With neither, the browser follows the link.
      release()
      root = await draw(LINKED)
      expect(taken(root.querySelector('a') as HTMLAnchorElement)).toBe(false)
    })

    it('runs an event’s onSelect beside its link’s click', async () => {
      const onNavigate = vi.fn()
      const onSelect = vi.fn()
      const root = await draw(LINKED, {
        onNavigate,
        events: [{ title: 'Ticket opened', time: '3 days ago', href: '#opened', onSelect }],
      })
      expect(taken(root.querySelector('a') as HTMLAnchorElement)).toBe(true)
      expect(onSelect).toHaveBeenCalledTimes(1)
      expect(onNavigate).toHaveBeenCalledExactlyOnceWith('#opened')
    })

    it('makes an event with onSelect alone a button, and a press anywhere on the row picks it', async () => {
      const first = vi.fn()
      const second = vi.fn()
      const root = await draw(PICKED, {
        events: [
          { title: 'Ticket opened', time: '3 days ago', onSelect: first, current: true },
          { title: 'Escalated to urgent', time: '4 hours ago', onSelect: second },
        ],
      })
      const buttons = [...root.querySelectorAll('button')]
      expect(buttons.map((button) => button.textContent?.trim())).toEqual([
        'Ticket opened',
        'Escalated to urgent',
      ])
      expect(buttons.map((button) => button.getAttribute('aria-current'))).toEqual(['true', null])
      expect(buttons.map((button) => button.getAttribute('type'))).toEqual(['button', 'button'])
      const [opened, escalated] = eventsOf(root) as [HTMLElement, HTMLElement]
      expect(opened.hasAttribute('data-current')).toBe(true)
      expect(escalated.hasAttribute('data-current')).toBe(false)
      await pressAt(escalated, timeOf(escalated))
      expect(second).toHaveBeenCalledTimes(1)
      expect(first).not.toHaveBeenCalled()
    })

    it('never marks an event that is only read as current', async () => {
      const root = await draw(READ, {
        events: [
          { title: 'Ticket opened', time: '3 days ago', current: true },
          { title: 'Escalated to urgent', time: '4 hours ago', href: '#escalated' },
        ],
      })
      const [opened] = eventsOf(root) as [HTMLElement]
      expect(opened.hasAttribute('data-current')).toBe(false)
      expect(opened.hasAttribute('data-interactive')).toBe(false)
      expect(getComputedStyle(opened).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    })

    it('fills the current event with the selected surface, and its text keeps its colours', async () => {
      // An earlier test's press leaves the pointer where this entry draws an event, and an
      // engine that matches `:hover` once the event is laid out under it washes that event.
      await restPointer(harness)
      const root = await draw(OPEN)
      expect(root.querySelector(':hover')).toBeNull()
      const links = [...root.querySelectorAll('a')]
      expect(links.map((link) => link.getAttribute('aria-current'))).toEqual(['page', null, null])
      const [current, other] = eventsOf(root) as [HTMLElement, HTMLElement]
      expect(current.hasAttribute('data-current')).toBe(true)
      expect(getComputedStyle(current).backgroundColor).toBe(
        resolved('background-color', '--pm-selection-surface'),
      )
      expect(getComputedStyle(other).backgroundColor).toBe('rgba(0, 0, 0, 0)')
      // The contrast law holds every text role on the selected surface.
      expect(getComputedStyle(timeOf(current)).color).toBe(getComputedStyle(timeOf(other)).color)
      expect(getComputedStyle(links[0] as Element).color).toBe(
        getComputedStyle(links[1] as Element).color,
      )
    })

    it('washes an event the pointer is over, and the marks stay where they are', async () => {
      const root = await draw(LINKED)
      const events = eventsOf(root)
      const before = events.map((event) => box(markOf(event)).toJSON())
      await userEvent.hover(events[2] as HTMLElement)
      await vi.waitFor(() =>
        expect(getComputedStyle(events[2] as HTMLElement).backgroundColor).toBe(
          resolved('background-color', '--pm-bg-subtle'),
        ),
      )
      expect(events.map((event) => box(markOf(event)).toJSON())).toEqual(before)
      // The read event takes no wash.
      await userEvent.hover(events[1] as HTMLElement)
      await vi.waitFor(() =>
        expect(getComputedStyle(events[2] as HTMLElement).backgroundColor).toBe('rgba(0, 0, 0, 0)'),
      )
      expect(getComputedStyle(events[1] as HTMLElement).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    })

    it('keeps the marks where they are whichever event is current', async () => {
      const opened = [
        { title: 'Ticket opened', time: '3 days ago', href: '#opened', current: true },
        { title: 'Escalated to urgent', time: '4 hours ago', href: '#escalated' },
      ]
      let root = await draw(OPEN, { events: opened })
      const marks = eventsOf(root).map((event) => box(markOf(event)).toJSON())
      root = await draw(OPEN, { events: opened.map((event) => ({ ...event, current: false })) })
      expect(eventsOf(root).map((event) => box(markOf(event)).toJSON())).toEqual(marks)
    })

    it('carries the rule through every event’s padding and the gap to the next mark', async () => {
      const root = await draw(LINKED)
      const events = eventsOf(root)
      const gap = px(getComputedStyle(root).rowGap)
      expect(gap).toBeCloseTo(length('--pm-space-1'), 1)
      for (const [at, event] of events.slice(0, -1).entries()) {
        const next = events[at + 1] as HTMLElement
        const style = getComputedStyle(event)
        expect(box(next).top - box(event).bottom).toBeCloseTo(gap, 1)
        // The marker fills the event's content box, and the rule runs past it by the
        // event's bottom padding and the gap, to the next event's top edge.
        expect(box(markerOf(event)).bottom).toBeCloseTo(
          box(event).bottom - px(style.paddingBlockEnd),
          1,
        )
        const rule = getComputedStyle(markerOf(event), '::after')
        expect(rule.content).not.toBe('none')
        expect(-px(rule.marginBlockEnd)).toBeCloseTo(px(style.paddingBlockEnd) + gap, 1)
        // From the next event's top edge, a segment runs down through its padding to its mark.
        const above = getComputedStyle(markerOf(next), '::before')
        expect(above.content).not.toBe('none')
        expect(px(above.blockSize)).toBeCloseTo(px(getComputedStyle(next).paddingBlockStart), 1)
        expect(px(above.marginBlockStart)).toBeCloseTo(-px(above.blockSize), 1)
        expect(box(markerOf(next)).top).toBeCloseTo(
          box(next).top + px(getComputedStyle(next).paddingBlockStart),
          1,
        )
      }
      expect(getComputedStyle(markerOf(events[0] as HTMLElement), '::before').content).toBe('none')
      const last = events.at(-1) as HTMLElement
      expect(getComputedStyle(markerOf(last), '::after').content).toBe('none')
    })

    it('draws the focus mark on the event’s own edge, inside it', async () => {
      const root = await draw(LINKED)
      const link = root.querySelector('a') as HTMLAnchorElement
      // A keyboard's focus, which every engine draws as one. Each engine decides by its own
      // rule whether a script's focus after a key press is visible, and Tab passes over links
      // in WebKit (`TAB_PASSES_BUTTONS`).
      link.focus({ focusVisible: true } as FocusOptions)
      expect(link.matches(':focus-visible')).toBe(true)
      const event = link.closest('li') as HTMLElement
      const style = getComputedStyle(event)
      const width = length('--pm-focus-width')
      expect(style.outlineStyle).toBe('solid')
      expect(px(style.outlineWidth)).toBeCloseTo(width, 1)
      expect(px(style.outlineOffset)).toBeCloseTo(-width, 1)
      expect(style.outlineColor).toBe(resolved('color', '--pm-border-focus-solid'))
      link.blur()
    })

    it('is listed for an agent only while an event is a choice, and picks one with a press', async () => {
      const bridge = createAgentBridge()
      undo.push(() => bridge.dispose())
      await draw(READ)
      expect(bridge.snapshot().members.some((member) => member.member === 'Timeline')).toBe(false)

      const onNavigate = vi.fn()
      await draw(LINKED, { onNavigate })
      const timeline = await vi.waitFor(() => {
        const found = bridge.snapshot().members.find((member) => member.member === 'Timeline')
        expect(found).toBeDefined()
        return found as NonNullable<typeof found>
      })
      expect(timeline).toMatchObject({
        name: 'Ticket history',
        state: {
          items: [
            { id: '#event-1', label: 'Ticket opened' },
            { id: '#event-3', label: 'Escalated to urgent' },
            { id: '#event-4', label: 'Replied to the customer' },
          ],
          current: null,
        },
        actions: [{ name: 'choose', argument: 'id' }],
      })
      stopNavigation()
      const { results } = await bridge.act([
        { id: timeline.id, action: 'choose', value: '#event-3' },
        { id: timeline.id, action: 'choose', value: 'Assigned to Ada Okonkwo' },
      ])
      expect(results).toMatchObject([{ ok: true }, { ok: false, error: { code: 'invalid-value' } }])
      expect(onNavigate).toHaveBeenCalledExactlyOnceWith('#event-3')
    })
  })
}
