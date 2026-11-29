import { beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for a DonutChart's centre (`design/components/donut-chart.md`,
 * Recipe), which every web shell's DonutChart test calls with a mount of its
 * own. The centre is text in a box as wide as the square inscribed in the
 * hole: the value, a figure on one line stepped down to fit
 * (`design/components/README.md` §14), and the label laid out under it. The
 * law measures what is painted, so it holds the same drawing in every shell.
 */

/** The props the law mounts a DonutChart with. */
export interface DonutCentreLawProps {
  label: string
  segments: readonly { key: string; label: string; value: number }[]
  center: { value: string; label?: string }
}

export interface DonutCentreLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /**
   * Mounts one DonutChart with these props, after any the test mounted before
   * it, in a box whose width the law sets on the chart's element.
   */
  mount(props: DonutCentreLawProps): Promise<unknown>
}

const SEGMENTS = [
  { key: 'rooms', label: 'Rooms', value: 90_000 },
  { key: 'food', label: 'Food', value: 40_000 },
  { key: 'travel', label: 'Travel', value: 28_460 },
]

/** The DonutChart mounted last. */
const root = (): HTMLElement => {
  const element = [...document.querySelectorAll<HTMLElement>('[data-member="donut-chart"]')].at(-1)
  if (element === undefined) throw new Error('the DonutChart rendered nothing')
  return element
}

/** The centre's value, once it has been fitted and carries its step. */
const figure = (): HTMLElement => {
  const element = root().querySelector<HTMLElement>('[data-fit]')
  if (element === null) throw new Error('the DonutChart drew no fitted centre value')
  return element
}

/** The painted box of the element's text. */
const textBox = (element: Element): DOMRect => {
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getBoundingClientRect()
}

/** The number of lines the element's text is laid out on. */
const lines = (element: Element): number => {
  const range = document.createRange()
  range.selectNodeContents(element)
  return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size
}

/** The centre's label: the text in the centre box after its value. */
const label = (): HTMLElement => {
  const element = figure().nextElementSibling
  if (!(element instanceof HTMLElement)) throw new Error('the DonutChart drew no centre label')
  return element
}

/** The ring's outer box, from the painted segments. */
const ring = (): DOMRect => {
  const group = root().querySelector('svg g')
  if (group === null) throw new Error('the DonutChart drew no ring')
  return group.getBoundingClientRect()
}

/** A pixel of the plot's whole-pixel measure, and of the text's subpixel layout. */
const TOLERANCE_PX = 1

export function donutCentreLaw({ shell, mount }: DonutCentreLaw): void {
  describe(`${shell} DonutChart — its centre`, () => {
    beforeAll(installTestTheme)

    it('draws the value and the label as text, the label under the value', async () => {
      await mount({
        label: 'Open tickets by channel',
        segments: SEGMENTS,
        center: { value: '369', label: 'Open tickets' },
      })
      await vi.waitFor(() => expect(figure().textContent?.trim()).toBe('369'))
      expect(label().textContent?.trim()).toBe('Open tickets')
      expect(textBox(label()).top).toBeGreaterThanOrEqual(textBox(figure()).bottom - TOLERANCE_PX)
      expect(figure().dataset['fit']).toBe('2xl')
    })

    it('keeps a long value on one line inside the hole, stepped down to fit, in a narrow panel', async () => {
      await mount({
        label: 'Spending by category',
        segments: SEGMENTS,
        center: { value: 'JP¥158,460', label: 'Spent' },
      })
      root().style.inlineSize = '22rem'
      await vi.waitFor(() => expect(['xl', 'lg']).toContain(figure().dataset['fit']))
      await vi.waitFor(() => {
        const outer = ring()
        const thickness = 24
        const hole = Math.min(outer.width, outer.height) - thickness * 2
        expect(textBox(figure()).width).toBeLessThanOrEqual(hole / Math.SQRT2 + TOLERANCE_PX)
      })
      expect(lines(figure())).toBe(1)
      expect(textBox(label()).top).toBeGreaterThanOrEqual(textBox(figure()).bottom - TOLERANCE_PX)
    })
  })
}
