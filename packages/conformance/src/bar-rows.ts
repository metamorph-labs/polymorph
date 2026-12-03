import { beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for the height of a horizontal BarChart (`design/components/bar-chart.md`, `size`),
 * which every web shell's BarChart test calls with a mount of its own. A horizontal chart's
 * categories stack down the plot, so its frame follows them: it takes its size's height at
 * least, and past it a row per category (`--pm-chart-height-row`), so every bar keeps a line
 * for its name. A vertical chart keeps its size's height whatever its count. The engine gives
 * the count (`barChartModel`'s `rows`) and the frame's stylesheet the height, and this law
 * measures what the two give together in each shell.
 *
 * Heights are compared with each other, never with a number of pixels, because the tokens
 * are the theme's at the density the test runs in.
 */

/** A series as the law passes it, in the shape of the grammar's `ChartSeries`. */
export interface BarRowsLawSeries {
  key: string
  label: string
}

/** The props the law mounts a BarChart with. A prop the law leaves out is not passed. */
export interface BarRowsLawProps {
  data: Record<string, string | number>[]
  series: BarRowsLawSeries[]
  x: { key: string; label?: string }
  label: string
  orientation?: 'vertical' | 'horizontal'
  mode?: 'grouped' | 'stacked'
  size?: 'sm' | 'md' | 'lg'
}

export interface BarRowsLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** Mounts one BarChart with these props, and returns the element it is mounted in. */
  mount(props: BarRowsLawProps): Promise<Element>
}

const TEAMS = Array.from({ length: 12 }, (_, index) => ({
  team: `Team ${index + 1}`,
  open: 60 - index * 4,
  waiting: 12 + index,
  closed: 30 - index,
}))

const OPEN: BarRowsLawSeries[] = [{ key: 'open', label: 'Open' }]
const THREE: BarRowsLawSeries[] = [
  ...OPEN,
  { key: 'waiting', label: 'Waiting' },
  { key: 'closed', label: 'Closed' },
]

const chart = (count: number, over: Partial<BarRowsLawProps> = {}): BarRowsLawProps => ({
  data: TEAMS.slice(0, count),
  series: OPEN,
  x: { key: 'team', label: 'Team' },
  label: 'Open tickets by team',
  orientation: 'horizontal',
  ...over,
})

/** The plot region: the plot, its y gutter and its x axis's band. */
const region = (host: Element) =>
  host.querySelector('figure > [class*="region"]') as HTMLElement | null

/** The names drawn down the y axis. */
const names = (host: Element) =>
  [...host.querySelectorAll('[data-orientation="y"] [class*="tick"]')].map(
    (tick) => tick.textContent ?? '',
  )

/** Mounts a chart and waits for its marks, which are drawn after the plot is measured. */
async function drawn(mount: BarRowsLaw['mount'], props: BarRowsLawProps) {
  const host = await mount(props)
  await vi.waitFor(() => expect(host.querySelector('svg[data-mode]')).not.toBeNull())
  const box = region(host)
  expect(box, 'the frame draws its plot region').not.toBeNull()
  return { host, height: box?.getBoundingClientRect().height ?? Number.NaN }
}

export function barRowsLaw({ shell, mount }: BarRowsLaw): void {
  describe(`${shell} BarChart — a horizontal chart's height follows its rows`, () => {
    beforeAll(installTestTheme)

    it('keeps its size’s height while its rows fit in it, as a vertical chart does', async () => {
      const few = await drawn(mount, chart(3))
      const upright = await drawn(mount, chart(3, { orientation: 'vertical' }))
      expect(few.height).toBeCloseTo(upright.height, 0)
      expect(few.host.querySelector('figure')?.getAttribute('data-rows')).toBe('3')
      expect(upright.host.querySelector('figure')?.hasAttribute('data-rows')).toBe(false)
      const small = await drawn(mount, chart(3, { size: 'sm' }))
      expect(small.height).toBeLessThan(few.height)
    })

    it('takes a row per category past its size’s height, and names every bar', async () => {
      const many = await drawn(mount, chart(12))
      const upright = await drawn(mount, chart(12, { orientation: 'vertical' }))
      expect(many.height).toBeGreaterThan(upright.height)
      await vi.waitFor(() => expect(names(many.host)).toEqual(TEAMS.map((row) => row.team)))
      // Twelve rows are taller than every size, so each size draws the same chart.
      for (const size of ['sm', 'lg'] as const) {
        const sized = await drawn(mount, chart(12, { size }))
        expect(sized.height, size).toBeCloseTo(many.height, 0)
      }
    })

    it('counts its categories, not its series', async () => {
      const one = await drawn(mount, chart(12))
      const grouped = await drawn(mount, chart(12, { series: THREE }))
      const stacked = await drawn(mount, chart(12, { series: THREE, mode: 'stacked' }))
      expect(grouped.height).toBeCloseTo(one.height, 0)
      expect(stacked.height).toBeCloseTo(one.height, 0)
    })
  })
}
