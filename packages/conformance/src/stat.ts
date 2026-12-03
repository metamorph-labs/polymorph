import { beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for what a Stat's delta says (`design/components/stat.md`, A11y)
 * and for how its value fits its width (`stat.md`, The value's fit), which
 * every web shell's Stat test calls with a mount of its own. The delta's
 * sentence is visually hidden text in an element with no role, so no contract
 * statement reads it (`docs/conformance.md`). This law reads the sentence a
 * shell speaks by default and the one a host passes in `deltaLabel`, with what
 * `deltaLabel` is given, and measures the value's lines and its step in a box
 * narrower than the figure, and whether a spark beside it gives way.
 */

/** What `deltaLabel` is given: the delta, with its sentiment resolved. */
export interface StatDeltaFacts {
  value: string
  direction: 'up' | 'down'
  positive: boolean
}

/** The props the law mounts a Stat with. */
export interface StatLawProps {
  label: string
  value: string
  delta?: { value: string; direction: 'up' | 'down'; positive?: boolean }
  deltaLabel?: (delta: StatDeltaFacts) => string
  spark?: readonly number[]
  loading?: boolean
}

export interface StatLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /**
   * Mounts one Stat with these props, after any the test mounted before it. A
   * prop the law leaves out is not passed.
   */
  mount(props: StatLawProps): Promise<unknown>
}

/** The Stat mounted last: a test mounts several, and each mount is added at the end of the body. */
const root = (): HTMLElement => {
  const element = [...document.querySelectorAll<HTMLElement>('[data-member="stat"]')].at(-1)
  if (element === undefined) throw new Error('the Stat rendered nothing')
  return element
}

/** The delta, the element that carries its direction, or `null`. */
const delta = (): HTMLElement | null => root().querySelector<HTMLElement>('[data-direction]')

/** The text under `node` that a screen reader hears: none of it inside `aria-hidden`. */
const heard = (node: Node): string =>
  [...node.childNodes]
    .map((child) => {
      if (child.nodeType === Node.TEXT_NODE) return child.textContent ?? ''
      if (child instanceof Element && child.getAttribute('aria-hidden') !== 'true') {
        return heard(child)
      }
      return ''
    })
    .join('')

/** What the delta says: its value is drawn hidden, so this is the sentence alone. */
const spoken = (): string => {
  const element = delta()
  if (element === null) throw new Error('the Stat drew no delta')
  return heard(element).replace(/\s+/g, ' ').trim()
}

/** The value as drawn: the figure, once it has been fitted and carries its step. */
const figure = (): HTMLElement => {
  const element = root().querySelector<HTMLElement>('[data-fit]')
  if (element === null) throw new Error('the Stat drew no fitted value')
  return element
}

/** The spark's wrapper, the element after the value in the value row. */
const spark = (): HTMLElement => {
  const element = figure().nextElementSibling
  if (!(element instanceof HTMLElement)) throw new Error('the Stat drew no spark beside its value')
  return element
}

/** Whether the element is laid out at all: an element that is not drawn has no boxes. */
const drawn = (element: Element): boolean => element.getClientRects().length > 0

/** A trend of twelve points, which a Sparkline draws at its own width. */
const TREND = [180, 195, 190, 210, 220, 216, 240, 251, 248, 262, 270, 284]

/** The number of lines the element's text is laid out on, from its line boxes. */
const lines = (element: Element): number => {
  const range = document.createRange()
  range.selectNodeContents(element)
  return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size
}

/** How far the element's text runs past the stat's inline end, in pixels; 0 when it does not. */
const overrun = (element: Element): number => {
  const range = document.createRange()
  range.selectNodeContents(element)
  return Math.max(0, range.getBoundingClientRect().right - root().getBoundingClientRect().right)
}

/**
 * Narrows the Stat mounted last to `width` and lets its words break anywhere,
 * as AppShell's content region does for everything it holds, so a figure that
 * may break inside itself does.
 */
const narrow = (width: string) => {
  const element = root()
  element.style.inlineSize = width
  element.style.overflowWrap = 'anywhere'
}

/** A host's sentence in French, and the facts it was given, last call last. */
function french() {
  const given: StatDeltaFacts[] = []
  const deltaLabel = (facts: StatDeltaFacts) => {
    given.push(facts)
    const moved = facts.direction === 'down' ? 'en baisse' : 'en hausse'
    return `${moved} de ${facts.value}, ${facts.positive ? 'favorable' : 'défavorable'}`
  }
  return { given, deltaLabel }
}

export function statLaw({ shell, mount }: StatLaw): void {
  describe(`${shell} Stat — what its delta says`, () => {
    beforeAll(installTestTheme)

    it('speaks the direction, the value and the sentiment, in English by default', async () => {
      await mount({ label: 'Resolved', value: '342', delta: { value: '12%', direction: 'up' } })
      expect(spoken()).toBe('up 12% — positive')

      await mount({
        label: 'Open tickets',
        value: '128',
        delta: { value: '8%', direction: 'down', positive: true },
      })
      expect(spoken()).toBe('down 8% — positive')

      await mount({
        label: 'Satisfaction',
        value: '91%',
        delta: { value: '3pts', direction: 'down' },
      })
      expect(spoken()).toBe('down 3pts — negative')
    })

    it('speaks the host’s sentence from deltaLabel, given the value, the direction and the resolved sentiment', async () => {
      const host = french()
      await mount({
        label: 'Satisfaction',
        value: '91 %',
        delta: { value: '3 pts', direction: 'down' },
        deltaLabel: host.deltaLabel,
      })
      expect(spoken()).toBe('en baisse de 3 pts, défavorable')
      expect(host.given.at(-1)).toEqual({ value: '3 pts', direction: 'down', positive: false })
      expect(root().textContent).not.toMatch(/negative|positive/)

      // Direction is not sentiment: the host hears the sentiment the caller set.
      await mount({
        label: 'Tickets ouverts',
        value: '128',
        delta: { value: '8 %', direction: 'down', positive: true },
        deltaLabel: host.deltaLabel,
      })
      expect(spoken()).toBe('en baisse de 8 %, favorable')
      expect(host.given.at(-1)).toEqual({ value: '8 %', direction: 'down', positive: true })
    })

    it('keeps a value that fits at the top of its ladder', async () => {
      await mount({ label: 'Open tickets', value: '42' })
      narrow('8rem')
      await vi.waitFor(() => expect(figure().dataset['fit']).toBe('3xl'))
      expect(lines(figure())).toBe(1)
    })

    it('never breaks its value inside the figure: it steps the value down until it fits', async () => {
      await mount({ label: 'Spent', value: 'JP¥158,460' })
      narrow('8rem')
      await vi.waitFor(() => expect(['2xl', 'xl', 'lg']).toContain(figure().dataset['fit']))
      expect(lines(figure())).toBe(1)
      expect(overrun(figure())).toBeLessThanOrEqual(1)
    })

    it('scales the last step down when even that does not fit, and still draws one line', async () => {
      await mount({ label: 'Spent', value: 'JP¥158,460' })
      narrow('3rem')
      await vi.waitFor(() => expect(figure().dataset['fit']).toBe('lg'))
      await vi.waitFor(() => expect(overrun(figure())).toBeLessThanOrEqual(1))
      expect(lines(figure())).toBe(1)
    })

    it('keeps its spark beside a value that fits beside it', async () => {
      await mount({ label: 'Revenue', value: '$173.8K', spark: TREND })
      narrow('20rem')
      await vi.waitFor(() => expect(figure().dataset['fit']).toBe('3xl'))
      expect(drawn(spark())).toBe(true)
      expect(spark().hasAttribute('data-yielded')).toBe(false)
    })

    it('lets its spark give way where the last step does not fit beside it, and does not scale the value', async () => {
      await mount({ label: 'Revenue', value: '$173.8K', spark: TREND })
      narrow('8rem')
      await vi.waitFor(() => expect(spark().hasAttribute('data-yielded')).toBe(true))
      expect(drawn(spark())).toBe(false)
      expect(figure().style.fontSize).toBe('')
      expect(lines(figure())).toBe(1)
      expect(overrun(figure())).toBeLessThanOrEqual(1)
    })

    it('draws its spark again when its box widens', async () => {
      await mount({ label: 'Revenue', value: '$173.8K', spark: TREND })
      narrow('8rem')
      await vi.waitFor(() => expect(spark().hasAttribute('data-yielded')).toBe(true))
      root().style.inlineSize = '20rem'
      await vi.waitFor(() => expect(spark().hasAttribute('data-yielded')).toBe(false))
      expect(drawn(spark())).toBe(true)
      expect(figure().dataset['fit']).toBe('3xl')
    })

    it('fits again when its box widens', async () => {
      await mount({ label: 'Spent', value: 'JP¥158,460' })
      narrow('3rem')
      await vi.waitFor(() => expect(figure().dataset['fit']).toBe('lg'))
      root().style.inlineSize = '40rem'
      await vi.waitFor(() => expect(figure().dataset['fit']).toBe('3xl'))
      expect(figure().style.fontSize).toBe('')
    })

    it('says nothing of a delta that has not arrived, in the host’s words or its own', async () => {
      const host = french()
      await mount({
        label: 'Résolus',
        value: '342',
        delta: { value: '12 %', direction: 'up' },
        deltaLabel: host.deltaLabel,
        loading: true,
      })
      expect(delta()).toBeNull()
      expect(root().textContent).not.toMatch(/en hausse|positive/)
    })
  })
}
