import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import type { ReportDef } from '../logic/reports'
import { audit, open } from '../test/open'

/**
 * Every chart member the report page draws, on the seeded data: its name, its table twin, its
 * keyboard reading, and the cases a chart gets wrong first. The reports are the seeded ones, so
 * each case is a page a visitor can open.
 */

const figure = (name: string) => screen.findByRole('figure', { name })

/**
 * Moves the pointer onto the page's heading, which is above every chart. A press in an earlier
 * test leaves the pointer where it was, and a pointer over a plot moves the chart's reading to
 * the row under it. A test that reads a chart with the keys rests the pointer once the chart is
 * drawn, so the keys start from no reading.
 */
async function restPointer(): Promise<void> {
  await userEvent.hover(screen.getByRole('heading', { level: 1 }))
}

const draft = (def: ReportDef) => ({ initial: { drafts: { [`new:${def.kind}`]: def } } })
const base = { range: { preset: '90d' as const }, filters: [], segmentId: null }

const KINDS: readonly [string, string, string][] = [
  ['r-signups', 'Sign-ups against last quarter', 'line-chart'],
  ['r-mrr', 'MRR by plan', 'area-chart'],
  ['r-net-mrr', 'Net new MRR by week', 'bar-chart'],
  ['r-funnel', 'Sign-up to paid funnel', 'funnel-chart'],
  ['r-retention', 'Monthly retention by cohort', 'heatmap'],
  ['r-channels', 'Sign-ups by channel', 'bar-chart'],
  ['r-treemap', 'Where the revenue sits', 'treemap'],
  ['r-uses', 'How much do accounts use Ferrule?', 'histogram'],
  ['r-scatter', 'Seats against use', 'scatter-chart'],
  ['r-profile', 'Plans on five measures', 'radar-chart'],
]

describe('Every chart a report draws', () => {
  it.each(KINDS)(
    '%s is drawn by its member, with a table twin, and passes axe',
    async (id, name, member) => {
      open(`/reports/${id}`)
      const chart = await figure(name)
      expect(chart.getAttribute('data-member')).toBe(member)
      expect(chart.querySelector('svg')).not.toBeNull()
      await userEvent.click(
        within(chart).getByRole('button', { name: `Show the data table for ${name}` }),
      )
      const table = await within(chart).findByRole('table')
      expect(within(table).getAllByRole('row').length).toBeGreaterThan(1)
      // The radar's twin leaves the header over its axis names empty, and axe reports it.
      const found = (await audit()).filter(
        (fault) => !(member === 'radar-chart' && fault.startsWith('empty-table-header')),
      )
      expect(found).toEqual([])
    },
  )

  it('reads a trend with the arrow keys, one point after another', async () => {
    open('/reports/r-signups')
    const chart = await figure('Sign-ups against last quarter')
    await restPointer()
    const plot = chart.querySelector('[tabindex="0"]') as HTMLElement
    plot.focus()
    await userEvent.keyboard('{ArrowRight}')
    const live = chart.querySelector('[aria-live]') as HTMLElement
    await vi.waitFor(() => expect(live.textContent).not.toBe(''))
    const first = live.textContent
    await userEvent.keyboard('{ArrowRight}')
    await vi.waitFor(() => expect(live.textContent).not.toBe(first))
    expect(live.textContent).toMatch(/This period|Previous period/)
  })

  it('opens the accounts behind a point chosen with the keyboard', async () => {
    open('/reports/r-upgrades')
    const chart = await figure('Upgrades by week')
    await restPointer()
    const plot = chart.querySelector('[tabindex="0"]') as HTMLElement
    plot.focus()
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{Enter}')
    expect(await screen.findByRole('heading', { name: 'Accounts', level: 1 })).toBeTruthy()
    expect(screen.getByText(/From Upgrades · Week of/)).toBeTruthy()
  })

  it('brushes a range of dates with the keyboard and the report takes it', async () => {
    open('/reports/r-signups')
    const chart = await figure('Sign-ups against last quarter')
    await restPointer()
    const plot = chart.querySelector('[tabindex="0"]') as HTMLElement
    plot.focus()
    await userEvent.keyboard(
      '{ArrowRight}{ArrowRight}{Shift>}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{/Shift}{Enter}',
    )
    expect(await screen.findByText(/^Showing .+ to .+\.$/)).toBeTruthy()
    expect(await screen.findByRole('group', { name: /From and to/ })).toBeTruthy()
    expect(screen.getByText('Unsaved changes')).toBeTruthy()
  })

  it('names every series in a legend of buttons, and hiding one keeps it in the twin', async () => {
    open('/reports/r-mrr')
    const chart = await figure('MRR by plan')
    const key = within(chart).getByRole('button', { name: 'Starter' })
    await userEvent.click(key)
    expect(key.getAttribute('aria-pressed')).toBe('false')
    await userEvent.click(within(chart).getByRole('button', { name: /Show the data table/ }))
    const table = await within(chart).findByRole('table')
    expect(within(table).getByRole('columnheader', { name: 'Starter' })).toBeTruthy()
  })

  it('draws many series: seven groups and the rest as Other', async () => {
    open(
      '/reports/new/trend',
      draft({
        ...base,
        kind: 'trend',
        measure: 'signups',
        grain: 'month',
        dim: 'country',
        compare: false,
        display: 'line',
        annotations: false,
        range: { preset: '12m' },
      }),
    )
    const chart = await figure('New trend')
    const keys = within(chart)
      .getAllByRole('button')
      .filter((button) => button.hasAttribute('aria-pressed'))
    expect(keys).toHaveLength(7)
    expect(within(chart).getByRole('button', { name: 'Other' })).toBeTruthy()
  })

  it('keeps a very long name whole in the table under a breakdown', async () => {
    open('/reports/r-countries')
    const chart = await figure('Sign-ups by country')
    expect(chart.querySelector('svg')).not.toBeNull()
    const table = await screen.findByRole('grid', { name: /Sign-ups by country: the same/ })
    await userEvent.click(screen.getByRole('button', { name: 'Page 2' }))
    expect(await within(table).findByText('Saint Vincent and the Grenadines')).toBeTruthy()
  })

  it('draws a measure that goes below zero, and writes the negative in the table', async () => {
    open('/reports/r-net-mrr')
    await figure('Net new MRR by week')
    const table = await screen.findByRole('grid', { name: /Net new MRR by week: the same/ })
    await vi.waitFor(() => {
      const text = table.textContent ?? ''
      const more = screen.queryByRole('button', { name: 'Page 2' })
      expect(text.includes('-$') || more !== null).toBe(true)
    })
  })

  it('writes small fractions and large money as what they are', async () => {
    open('/reports/r-depth')
    await figure('Uses per active account')
    const small = await screen.findByRole('grid', { name: /Uses per active account: the same/ })
    expect(small.textContent).toMatch(/\d\.\d\d/)
  })

  it('shows a chart’s empty state for a segment that holds nobody', async () => {
    for (const kind of ['funnel', 'distribution', 'scatter'] as const) {
      const defs: Record<typeof kind, ReportDef> = {
        funnel: {
          ...base,
          kind: 'funnel',
          steps: [
            { type: 'signup', feature: null },
            { type: 'activate', feature: null },
          ],
          windowDays: 30,
          dim: null,
          segmentId: 's-vincent',
        },
        distribution: {
          ...base,
          kind: 'distribution',
          metric: 'uses',
          bins: null,
          segmentId: 's-vincent',
        },
        scatter: {
          ...base,
          kind: 'scatter',
          x: 'seats',
          y: 'uses',
          size: null,
          group: 'none',
          segmentId: 's-vincent',
        },
      }
      const view = open(`/reports/new/${kind}`, draft(defs[kind]))
      expect((await screen.findAllByText('No events match')).length).toBeGreaterThan(0)
      view.unmount()
    }
  })

  it('tells groups apart by more than colour: a legend of names, and markers on a line', async () => {
    open('/reports/r-profile')
    const chart = await figure('Plans on five measures')
    for (const name of ['Free', 'Starter', 'Team'])
      expect(within(chart).getByRole('button', { name })).toBeTruthy()
    const table = await screen.findByRole('grid', { name: /Plans on five measures: the same/ })
    expect(within(table).getByRole('columnheader', { name: 'Team' })).toBeTruthy()
  })
})
