import { describe, expect, it } from 'vitest'

import { testContext, testData } from '../test/data'
import { total } from './query'
import {
  blank,
  describe as describeReport,
  fault,
  KINDS,
  run,
  SCATTER_LIMIT,
  tableText,
  type FunnelDef,
  type ReportDef,
  type TrendDef,
} from './reports'
import { isoOfDay } from './time'

const data = testData()
const context = testContext()
const trend = blank('trend', data.lastDay) as TrendDef

describe('every kind of report', () => {
  it('runs from its blank definition and shows something', () => {
    for (const kind of KINDS) {
      const def = blank(kind, data.lastDay)
      expect(fault(def)).toBeNull()
      const result = run(def, context)
      expect(result.empty, kind).toBe(false)
      expect(result.table.rows.length, kind).toBeGreaterThan(0)
      expect(describeReport(def, context).length, kind).toBeGreaterThan(10)
    }
  })

  it('is empty, not broken, when the filters keep nothing', () => {
    for (const kind of KINDS) {
      const def = { ...blank(kind, data.lastDay), segmentId: 's-gone' } as ReportDef
      expect(run(def, context).empty, kind).toBe(true)
    }
  })
})

describe('a trend', () => {
  it('draws this period beside the one before, and its table has both', () => {
    const result = run(trend, context)
    if (result.view.type !== 'line') throw new Error('not a line')
    expect(result.view.series.map((series) => series.key)).toEqual(['current', 'previous'])
    expect(result.table.columns.map((column) => column.key)).toEqual([
      'date',
      'current',
      'previous',
      'change',
    ])
    expect(result.headlines[0]?.value).toBe(
      total(context, 'signups', { range: result.range, filters: [], segmentId: null }),
    )
  })

  it('splits into groups, and then has no previous period', () => {
    const result = run({ ...trend, dim: 'plan' }, context)
    if (result.view.type !== 'line') throw new Error('not a line')
    expect(result.view.series.map((series) => series.label)).toContain('Team')
    expect(result.view.series.some((series) => series.key === 'previous')).toBe(false)
  })

  it('ignores a breakdown the measure does not have', () => {
    const result = run({ ...trend, dim: 'feature' }, context)
    if (result.view.type !== 'line') throw new Error('not a line')
    expect(result.view.series).toHaveLength(2)
  })

  it('names monthly bars with their year, so a year of months has no name twice', () => {
    const result = run(
      { ...trend, display: 'bar', grain: 'month', range: { preset: '12m' } },
      context,
    )
    if (result.view.type !== 'bar') throw new Error('not bars')
    const names = result.view.data.map((row) => String(row['date']))
    expect(names.length).toBeGreaterThan(12)
    expect(new Set(names).size).toBe(names.length)
  })

  it('puts an annotation on the bucket its day is in', () => {
    const date = isoOfDay(data.launchDay + 2)
    const result = run(
      { ...trend, range: { preset: '12m' }, grain: 'month' },
      testContext({ annotations: [{ id: 'n-1', date, label: 'Launch', kind: 'launch' }] }),
    )
    if (result.view.type !== 'line') throw new Error('not a line')
    expect(result.view.annotations).toHaveLength(1)
    expect(result.view.annotations[0]).toMatchObject({
      kind: 'point',
      label: 'Launch',
      x: `${date.slice(0, 7)}-01`,
    })
  })

  it('finds the accounts behind a bucket, as many as the bucket counts', () => {
    const result = run({ ...trend, compare: false }, context)
    if (result.view.type !== 'line') throw new Error('not a line')
    const drill = result.view.drill(3)
    expect(drill?.accounts).toHaveLength(Number(result.view.data[3]?.['current']))
  })

  it('writes money in the workspace currency', () => {
    const usd = run({ ...trend, measure: 'mrr' }, context)
    const yen = run({ ...trend, measure: 'mrr' }, testContext({ rate: 151 }))
    expect(yen.headlines[0]?.value).toBeCloseTo((usd.headlines[0]?.value ?? 0) * 151, 4)
  })

  it('cannot run when its measure is gone', () => {
    expect(fault({ ...trend, measure: 'pageviews' })).toContain('pageviews')
  })
})

describe('a funnel', () => {
  const funnel = blank('funnel', data.lastDay) as FunnelDef

  it('never grows from one step to the next', () => {
    const result = run(funnel, context)
    if (result.view.type !== 'funnel') throw new Error('not a funnel')
    const values = result.view.stages.map((stage) => stage.value)
    expect(values[0]).toBeGreaterThan(0)
    for (let index = 1; index < values.length; index += 1) {
      expect(values[index]).toBeLessThanOrEqual(values[index - 1] ?? 0)
    }
  })

  it('changes when its steps are reordered', () => {
    const one = run(funnel, context)
    const other = run(
      { ...funnel, steps: [funnel.steps[0], funnel.steps[2], funnel.steps[1]] } as FunnelDef,
      context,
    )
    if (one.view.type !== 'funnel' || other.view.type !== 'funnel') throw new Error('not a funnel')
    expect(other.view.stages[1]?.label).toBe('Upgraded')
    expect(other.view.stages[2]?.value).not.toBe(one.view.stages[2]?.value)
  })

  it('lets fewer through a shorter window', () => {
    const wide = run({ ...funnel, windowDays: 90 }, context)
    const narrow = run({ ...funnel, windowDays: 3 }, context)
    expect(narrow.headlines[0]?.value ?? 0).toBeLessThan(wide.headlines[0]?.value ?? 0)
  })

  it('compares groups in its table', () => {
    const result = run({ ...funnel, dim: 'channel' }, context)
    expect(result.table.columns[0]?.header).toBe('Channel')
    expect(result.table.rows.length).toBeGreaterThan(3)
  })
})

describe('retention', () => {
  it('starts every cohort at the share that used the product in its first period, and leaves the future blank', () => {
    const result = run(blank('retention', data.lastDay), context)
    const last = result.table.rows.at(-1)?.cells ?? {}
    expect(last['p1']).toBeNull()
    expect(result.table.rows.at(-2)?.cells['p0']).toBeGreaterThan(0)
    const first = result.table.rows[0]?.cells ?? {}
    expect(first['p8']).not.toBeNull()
    expect(Number(first['p1'])).toBeLessThanOrEqual(1)
  })
})

describe('a scatter', () => {
  it('draws a sample and lists every account', () => {
    const result = run(blank('scatter', data.lastDay), context)
    if (result.view.type !== 'scatter') throw new Error('not a scatter')
    expect(result.view.data.length).toBeLessThanOrEqual(SCATTER_LIMIT)
    expect(result.table.rows.length).toBeGreaterThan(result.view.data.length)
    expect(result.notes).toHaveLength(1)
  })
})

describe('a table as text', () => {
  it('is tab-separated with plain numbers, and quoted where a comma would split a cell', () => {
    const result = run(
      { ...blank('breakdown', data.lastDay), dim: 'country' } as ReportDef,
      context,
    )
    const tsv = tableText(result.table, '\t').split('\n')
    expect(tsv[0]).toBe('Country\tSign-ups\tShare (%)')
    expect(tsv[1]).toMatch(/^United States\t\d+\t\d+\.\d$/)
    const csv = tableText(
      {
        columns: [{ key: 'a', header: 'A, B', unit: 'text' }],
        rows: [{ id: '1', cells: { a: 'x "y"' } }],
      },
      ',',
    )
    expect(csv).toBe('"A, B"\n"x ""y"""')
  })
})

describe('a definition as text', () => {
  it('says what is measured, over what and for whom', () => {
    const text = describeReport(
      { ...trend, dim: 'plan', filters: [{ dim: 'country', values: ['de', 'fr'] }] },
      context,
    )
    expect(text).toBe(
      [
        'trend of sign-ups',
        '  by a grain that fits the range',
        '  split by plan',
        'over last 90 days',
        'where country is Germany or France',
      ].join('\n'),
    )
  })
})
