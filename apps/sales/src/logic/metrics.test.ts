import { describe, expect, it } from 'vitest'

import type { Account, Activity, Person } from '../data/types'
import { deal, TODAY } from '../test/data'
import { isoOf } from './days'
import {
  accountRows,
  attention,
  buckets,
  byRegion,
  byStage,
  changeOf,
  conversion,
  cyclePoints,
  forecastByMonth,
  forecastDeals,
  forecastKey,
  forecastTotals,
  grainOf,
  headline,
  lastTouch,
  monthlyRevenue,
  openAt,
  pipelineHistory,
  quarterlyRevenue,
  repRows,
  revenueTrend,
  stageAt,
  wonByRepAndTime,
  wonIn,
} from './metrics'
import { quarterOf } from './period'

const QUARTER = quarterOf(TODAY, 0)
const START = QUARTER.start

const person = (id: string): Person => ({
  id,
  name: id,
  title: 'Account executive',
  role: 'rep',
  region: 'emea',
  quota: 100_000,
})
const account = (id: string, region: Account['region']): Account => ({
  id,
  name: id,
  industry: 'Road freight',
  region,
  city: 'Bergen',
  employees: 100,
  ownerId: 'tobias',
  since: 0,
})
const note = (dealId: string, day: number): Activity => ({
  id: `v-${dealId}-${day}`,
  dealId,
  day,
  kind: 'note',
  text: 'A note',
  byId: 'tobias',
})

describe('what was won and what is open', () => {
  const deals = [
    deal({ stage: 'won', close: START + 5, value: 40_000 }),
    deal({ stage: 'won', close: START + 40, value: 20_000 }),
    deal({ stage: 'won', close: START - 10, value: 99_000 }),
    deal({ stage: 'lost', close: START + 8, value: 15_000 }),
    deal({ stage: 'proposal', close: TODAY + 20, value: 30_000, created: START + 2 }),
  ]

  it('counts a won deal by the day it closed', () => {
    expect(wonIn(deals, QUARTER).map((one) => one.value)).toEqual([40_000, 20_000])
  })

  it('reads the stage a deal was in on a day', () => {
    const won = deals[0]!
    expect(stageAt(won, won.created - 1)).toBeNull()
    expect(stageAt(won, won.created)).toBe('lead')
    expect(stageAt(won, won.close)).toBe('won')
    expect(openAt(deals, START + 6).length).toBe(2)
  })

  it('makes the four headline figures', () => {
    const figures = headline(deals, { start: START, end: TODAY })
    expect(figures.revenue).toBe(60_000)
    expect(figures.won).toBe(2)
    expect(figures.lost).toBe(1)
    expect(figures.winRate).toBeCloseTo(2 / 3)
    expect(figures.averageDeal).toBe(30_000)
    expect(figures.pipeline).toBe(30_000)
  })

  it('has no win rate and no average when nothing closed', () => {
    const figures = headline([], QUARTER)
    expect(figures.winRate).toBeNull()
    expect(figures.averageDeal).toBeNull()
    expect(figures.revenue).toBe(0)
  })

  it('sets a figure against the one before, and refuses nothing to compare with', () => {
    expect(changeOf(120, 100)).toBeCloseTo(0.2)
    expect(changeOf(80, 100)).toBeCloseTo(-0.2)
    expect(changeOf(80, 0)).toBeNull()
    expect(changeOf(null, 100)).toBeNull()
  })

  it('adds revenue up bucket by bucket and stops at today', () => {
    const before = { start: START - 92, end: START - 1 }
    const trend = revenueTrend(deals, QUARTER, before, TODAY)
    expect(trend[0]?.date).toBe(isoOf(START))
    expect(trend[0]?.revenue).toBe(0)
    const known = trend.filter((point) => point.revenue !== null)
    expect(known.at(-1)?.revenue).toBe(60_000)
    expect(trend.at(-1)?.revenue).toBeNull()
    expect(trend.at(-1)?.before).toBe(99_000)
    expect(revenueTrend(deals, QUARTER, null, TODAY)[0]?.before).toBeNull()
  })

  it('chooses days for a month, weeks for a quarter and months for a year', () => {
    expect(grainOf({ start: 0, end: 30 })).toBe('day')
    expect(grainOf(QUARTER)).toBe('week')
    expect(grainOf({ start: 0, end: 364 })).toBe('month')
    expect(buckets({ start: 0, end: 2 }, 'day')).toEqual([0, 1, 2])
    expect(buckets(QUARTER, 'month').map(isoOf)).toEqual(['2026-10-01', '2026-11-01', '2026-12-01'])
    // 1 October 2026 is a Thursday, so the second week starts on Monday the 5th.
    expect(isoOf(buckets(QUARTER, 'week')[1]!)).toBe('2026-10-05')
  })

  it('totals the open deals of each stage', () => {
    const stages = byStage(deals)
    expect(stages.map((one) => one.stage)).toEqual(['lead', 'qualified', 'proposal', 'negotiation'])
    expect(stages[2]).toEqual({ stage: 'proposal', value: 30_000, count: 1 })
    expect(stages[0]?.count).toBe(0)
  })

  it('counts how far the closed deals came', () => {
    const far = deal({ stage: 'lost', close: START + 9, value: 1000 })
    far.history = [
      { stage: 'lead', day: START },
      { stage: 'qualified', day: START + 2 },
      { stage: 'proposal', day: START + 4 },
      { stage: 'lost', day: START + 9 },
    ]
    // Two won, one lost as a lead, one lost at proposal.
    expect(conversion([...deals, far], QUARTER)).toEqual([4, 3, 3, 2, 2])
  })

  it('places the closed deals by days to close', () => {
    const points = cyclePoints(deals, QUARTER)
    expect(points.length).toBe(3)
    expect(points[0]).toMatchObject({ days: 30, won: 40_000, lost: null })
    expect(points[2]).toMatchObject({ won: null, lost: 15_000 })
  })
})

describe('reps, regions and accounts', () => {
  const deals = [
    deal({ stage: 'won', close: START + 5, value: 40_000, ownerId: 'a', accountId: 'x' }),
    deal({ stage: 'lost', close: START + 6, value: 10_000, ownerId: 'a', accountId: 'x' }),
    deal({ stage: 'lead', close: TODAY + 9, value: 25_000, ownerId: 'a', accountId: 'y' }),
    deal({ stage: 'won', close: START + 7, value: 12_000, ownerId: 'b', accountId: 'y' }),
  ]

  it('makes a row for each rep, in the order given', () => {
    const rows = repRows(deals, [person('b'), person('a'), person('c')], QUARTER)
    expect(rows.map((row) => row.person.id)).toEqual(['b', 'a', 'c'])
    expect(rows[1]).toMatchObject({ revenue: 40_000, won: 1, lost: 1, winRate: 0.5, open: 1 })
    expect(rows[1]?.cycle).toBe(30)
    expect(rows[1]?.pipeline).toBe(25_000)
    expect(rows[2]).toMatchObject({ revenue: 0, winRate: null, averageDeal: null, cycle: null })
  })

  it('gives a rep six months of revenue, oldest first', () => {
    const months = monthlyRevenue(deals, 'a', TODAY, 6)
    expect(months.length).toBe(6)
    // October is two months before December.
    expect(months[3]).toBe(40_000)
    expect(months[5]).toBe(0)
  })

  it('gives each rep a cell for every week of a quarter, a zero where nothing was won', () => {
    const cells = wonByRepAndTime(deals, [person('a'), person('b')], QUARTER, (start, grain) =>
      grain === 'week' ? isoOf(start) : `month ${isoOf(start)}`,
    )
    const weeks = buckets(QUARTER, 'week').length
    expect(cells.length).toBe(2 * weeks)
    expect(cells.every((cell) => !cell.when.startsWith('month'))).toBe(true)
    const first = cells.filter((cell) => cell.rep === 'a')
    expect(first.reduce((total, cell) => total + cell.revenue, 0)).toBe(40_000)
    expect(cells.filter((cell) => cell.rep === 'b' && cell.revenue > 0).length).toBe(1)
  })

  it('splits won revenue by the region of the account', () => {
    const regions = byRegion(deals, [account('x', 'emea'), account('y', 'apac')], QUARTER)
    expect(regions.find((one) => one.region === 'emea')?.revenue).toBe(40_000)
    expect(regions.find((one) => one.region === 'apac')?.revenue).toBe(12_000)
  })

  it('totals an account and names its newest activity', () => {
    const open = deals[2]!
    const rows = accountRows(
      [account('x', 'emea'), account('y', 'apac'), account('z', 'apac')],
      deals,
      [note(open.id, TODAY - 1)],
    )
    expect(rows[0]).toMatchObject({ open: 0, pipeline: 0, won: 40_000, deals: 2 })
    expect(rows[1]).toMatchObject({ open: 1, pipeline: 25_000, won: 12_000, last: TODAY - 1 })
    expect(rows[2]).toMatchObject({ deals: 0, last: null })
  })

  it('gives an account its revenue by quarter, oldest first', () => {
    const quarters = quarterlyRevenue(deals, QUARTER, 4)
    expect(quarters.map((one) => isoOf(one.start))).toEqual([
      '2026-01-01',
      '2026-04-01',
      '2026-07-01',
      '2026-10-01',
    ])
    expect(quarters[3]?.revenue).toBe(52_000)
  })
})

describe('what needs attention', () => {
  it('lists an open deal once, for the first reason that holds, largest first', () => {
    const overdue = deal({ stage: 'proposal', close: TODAY - 3, value: 10_000, created: TODAY - 5 })
    const due = deal({
      stage: 'lead',
      close: TODAY + 30,
      value: 50_000,
      created: TODAY - 2,
      nextStepDay: TODAY,
    })
    const quiet = deal({ stage: 'lead', close: TODAY + 30, value: 20_000, created: TODAY - 40 })
    const busy = deal({ stage: 'lead', close: TODAY + 30, value: 90_000, created: TODAY - 40 })
    const won = deal({ stage: 'won', close: TODAY - 30, value: 70_000 })
    const found = attention([overdue, due, quiet, busy, won], [note(busy.id, TODAY - 2)], TODAY, 14)
    expect(found.map((one) => [one.deal.id, one.reason, one.days])).toEqual([
      [due.id, 'nextStep', 0],
      [quiet.id, 'stalled', 40],
      [overdue.id, 'overdue', 3],
    ])
  })

  it('reads the newest touch from the activity or the last stage change', () => {
    const one = deal({ stage: 'lead', close: TODAY + 5, value: 1, created: TODAY - 9 })
    const last = lastTouch([one], [note(one.id, TODAY - 4), note(one.id, TODAY - 6)])
    expect(last.get(one.id)).toBe(TODAY - 4)
    expect(lastTouch([one], []).get(one.id)).toBe(TODAY - 9)
  })
})

describe('the forecast', () => {
  const deals = [
    deal({ stage: 'won', close: START + 3, value: 50_000 }),
    deal({ stage: 'lost', close: START + 4, value: 9_000 }),
    deal({ stage: 'negotiation', close: START + 70, value: 30_000, forecast: 'commit' }),
    deal({ stage: 'proposal', close: START + 75, value: 20_000, forecast: 'best' }),
    deal({ stage: 'lead', close: START + 80, value: 8_000 }),
    deal({ stage: 'lead', close: QUARTER.end + 20, value: 77_000, forecast: 'commit' }),
  ]

  it('places a deal by its stage and its category', () => {
    expect(deals.map((one) => forecastKey(one, QUARTER))).toEqual([
      'closed',
      null,
      'commit',
      'best',
      'pipeline',
      null,
    ])
  })

  it('totals the quarter and each of its months', () => {
    expect(forecastTotals(deals, QUARTER)).toEqual({
      closed: 50_000,
      commit: 30_000,
      best: 20_000,
      pipeline: 8_000,
    })
    const months = forecastByMonth(deals, QUARTER)
    expect(months.map((one) => one.month)).toEqual(['2026-10-01', '2026-11-01', '2026-12-01'])
    expect(months[0]).toMatchObject({ closed: 50_000, commit: 0 })
    expect(months[2]).toMatchObject({ closed: 0, commit: 30_000, best: 20_000, pipeline: 8_000 })
  })

  it('lists the open deals closing in the quarter, largest first', () => {
    expect(forecastDeals(deals, QUARTER).map((one) => one.value)).toEqual([30_000, 20_000, 8_000])
  })

  it('keeps a row a week of what was open in each stage', () => {
    const open = deal({ stage: 'proposal', close: TODAY + 10, value: 5_000, created: TODAY - 10 })
    const history = pipelineHistory([open], TODAY, 3)
    expect(history.map((row) => row.proposal)).toEqual([0, 5_000, 5_000])
    expect(history.at(-1)?.date).toBe(isoOf(TODAY))
  })
})
