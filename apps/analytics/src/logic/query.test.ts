import { describe, expect, it } from 'vitest'

import { PLANS } from '../data/catalog'
import { SEED_DAY, testContext, testData } from '../test/data'
import { DAYS, generate, TYPE } from './events'
import {
  accountsBehind,
  accountsIn,
  accountsMatching,
  breakdown,
  metricOf,
  series,
  total,
  type Scope,
  type Segment,
} from './query'
import { previousRange } from './time'

const data = testData()
const context = testContext()
const year: Scope = {
  range: { start: data.lastDay - 364, end: data.lastDay },
  filters: [],
  segmentId: null,
}
const sum = (values: (number | null)[]) =>
  values.reduce<number>((all, value) => all + (value ?? 0), 0)

describe('the seeded stream', () => {
  it('is the same for the same seed day', () => {
    const again = generate(SEED_DAY)
    expect(again.events.length).toBe(data.events.length)
    expect(again.accounts.at(-1)).toEqual(data.accounts.at(-1))
  })

  it('covers two years with tens of thousands of events', () => {
    expect(data.lastDay - data.firstDay + 1).toBe(DAYS)
    expect(data.events.length).toBeGreaterThan(40_000)
    expect(data.accounts.length).toBeGreaterThan(2_000)
  })

  it('has a launch that triples sign-ups and a week that loses customers', () => {
    const launch: Scope = { ...year, range: { start: data.launchDay, end: data.launchDay + 4 } }
    const weekBefore = { ...year, range: { start: data.launchDay - 7, end: data.launchDay - 3 } }
    expect(total(context, 'signups', launch)).toBeGreaterThan(
      (total(context, 'signups', weekBefore) ?? 0) * 2,
    )

    const outage: Scope = { ...year, range: { start: data.outageDay, end: data.outageDay + 6 } }
    expect(total(context, 'churned', outage)).toBeGreaterThan(
      (total(context, 'churned', { ...outage, range: previousRange(outage.range) }) ?? 0) * 2,
    )
    expect(total(context, 'netMrr', outage)).toBeLessThan(0)
  })

  it('names every account once', () => {
    expect(new Set(data.accounts.map((account) => account.name)).size).toBe(data.accounts.length)
  })
})

describe('one number, however it is asked for', () => {
  it('adds a breakdown up to the total', () => {
    for (const dim of ['plan', 'country', 'channel', 'device'] as const) {
      const parts = breakdown(context, 'signups', dim, year)
      expect(sum(parts.map((part) => part.value))).toBe(total(context, 'signups', year))
    }
  })

  it('adds the buckets of a trend up to the total, at every grain', () => {
    for (const grain of ['day', 'week', 'month'] as const) {
      const result = series(context, { ...year, measure: 'featureUses', grain, dim: null })
      expect(sum(result.groups[0]?.values ?? [])).toBe(total(context, 'featureUses', year))
    }
  })

  it('folds the groups past the sixth into one, and loses nothing', () => {
    const result = series(context, { ...year, measure: 'signups', grain: 'month', dim: 'country' })
    expect(result.groups).toHaveLength(7)
    expect(result.groups.at(-1)?.key).toBe('other')
    expect(sum(result.groups.map((group) => group.total))).toBe(result.total)
  })

  it('counts an account once in a period, so active accounts do not add up across days', () => {
    const days = series(context, { ...year, measure: 'activeAccounts', grain: 'day', dim: null })
    expect(sum(days.groups[0]?.values ?? [])).toBeGreaterThan(days.total ?? 0)
    expect(days.total).toBe(accountsBehind(context, 'activeAccounts', year).length)
  })

  it('states a rate over nothing as no value, not as zero', () => {
    const nobody: Scope = { ...year, filters: [{ dim: 'feature', values: ['api'] }] }
    expect(total(context, 'signups', nobody)).toBe(0)
    expect(total(context, 'activationRate', nobody)).toBeNull()
  })

  it('keeps only what a filter names', () => {
    const team: Scope = { ...year, filters: [{ dim: 'plan', values: ['team'] }] }
    const two: Scope = { ...year, filters: [{ dim: 'plan', values: ['team', 'business'] }] }
    const parts = breakdown(context, 'upgrades', 'plan', year)
    const of = (key: string) => parts.find((part) => part.key === key)?.value ?? 0
    expect(total(context, 'upgrades', team)).toBe(of('team'))
    expect(total(context, 'upgrades', two)).toBe(of('team') + of('business'))
  })
})

describe('revenue', () => {
  const everything: Scope = {
    range: { start: data.firstDay, end: data.lastDay },
    filters: [],
    segmentId: null,
  }
  const today = data.accounts.reduce((all, account) => all + account.mrr, 0) / 100

  it('ends at what the accounts pay today', () => {
    expect(total(context, 'mrr', year)).toBeCloseTo(today, 6)
    expect(total(context, 'netMrr', everything)).toBeCloseTo(today, 6)
  })

  it('moves an upgrade from the old plan to the new one', () => {
    const parts = breakdown(context, 'mrr', 'plan', year)
    for (const part of parts) {
      const index = PLANS.findIndex((plan) => plan.key === part.key)
      const paid = data.accounts.filter((account) => account.plan === index && !account.churned)
      expect(part.value).toBeCloseTo(paid.reduce((all, account) => all + account.mrr, 0) / 100, 6)
    }
    expect(
      total(context, 'mrr', { ...year, filters: [{ dim: 'plan', values: ['team'] }] }),
    ).toBeCloseTo(parts.find((part) => part.key === 'team')?.value ?? 0, 6)
  })

  it('draws a balance that carries on from before the range', () => {
    const month = series(context, {
      range: { start: data.lastDay - 29, end: data.lastDay },
      filters: [],
      segmentId: null,
      measure: 'mrr',
      grain: 'day',
      dim: null,
    })
    expect(month.groups[0]?.values.at(-1)).toBeCloseTo(today, 6)
    expect(month.groups[0]?.values[0]).toBeGreaterThan(today * 0.5)
  })
})

describe('the workspace', () => {
  it('moves events near midnight to another day when the zone changes', () => {
    const range = { start: data.lastDay - 6, end: data.lastDay - 6 }
    const utc = total(context, 'featureUses', { ...year, range })
    const tokyo = total(
      testContext({ workspace: { weekStart: 1, zoneOffset: 540 } }),
      'featureUses',
      {
        ...year,
        range,
      },
    )
    expect(tokyo).not.toBe(utc)
  })

  it('cuts weeks where the week starts', () => {
    const range = { start: data.lastDay - 27, end: data.lastDay }
    const monday = series(context, { ...year, range, measure: 'signups', grain: 'week', dim: null })
    const sunday = series(testContext({ workspace: { weekStart: 0, zoneOffset: 0 } }), {
      ...year,
      range,
      measure: 'signups',
      grain: 'week',
      dim: null,
    })
    expect(sunday.buckets[0]).toBe((monday.buckets[0] ?? 0) - 1)
    expect(sum(sunday.groups[0]?.values ?? [])).toBe(sum(monday.groups[0]?.values ?? []))
  })
})

describe('segments', () => {
  const large: Segment = {
    id: 's-large',
    name: 'Large teams',
    description: '',
    match: 'all',
    rules: [
      { field: 'seats', op: 'atLeast', value: '20' },
      { field: 'plan', op: 'isNot', value: 'free' },
    ],
  }
  const withSegment = testContext({ segments: [large] })

  it('holds the accounts every rule is true of', () => {
    const members = accountsMatching(data, 'all', large.rules)
    expect(members.size).toBeGreaterThan(0)
    for (const index of members) {
      expect(data.accounts[index]?.seats).toBeGreaterThanOrEqual(20)
      expect(data.accounts[index]?.plan).toBeGreaterThan(0)
    }
    expect(accountsMatching(data, 'any', large.rules).size).toBeGreaterThan(members.size)
  })

  it('gives the same accounts as a filter on a report and as a list', () => {
    const scope: Scope = { ...year, segmentId: 's-large' }
    const listed = accountsIn(withSegment, {
      ...scope,
      range: { start: data.firstDay, end: data.lastDay },
    })
    expect(listed).toHaveLength(accountsMatching(data, 'all', large.rules).size)
    const signed = accountsBehind(withSegment, 'signups', scope)
    expect(total(withSegment, 'signups', scope)).toBe(signed.length)
    for (const index of signed) expect(listed.some((account) => account.index === index)).toBe(true)
  })

  it('holds nobody once it is deleted', () => {
    expect(total(context, 'signups', { ...year, segmentId: 's-gone' })).toBe(0)
  })
})

describe('one account', () => {
  it('measures its use over a range', () => {
    const busiest = [...data.byAccount].sort((one, other) => other.length - one.length)[0] ?? []
    const account = data.accounts[busiest[0]?.a ?? 0]
    if (account === undefined) throw new Error('no account')
    const all = { start: data.firstDay, end: data.lastDay }
    expect(metricOf(context, 'uses', account, all)).toBe(
      busiest.filter((event) => event.type === TYPE.FEATURE).length,
    )
    expect(metricOf(context, 'activeDays', account, all)).toBeLessThanOrEqual(
      metricOf(context, 'uses', account, all) ?? 0,
    )
    expect(metricOf(context, 'features', account, all)).toBeLessThanOrEqual(6)
  })

  it('has no use to measure in a range it did nothing in', () => {
    const account = data.accounts.at(-1)
    if (account === undefined) throw new Error('no account')
    const before = { start: data.firstDay, end: data.firstDay }
    expect(metricOf(context, 'uses', account, before)).toBeNull()
    expect(metricOf(context, 'features', account, before)).toBeNull()
    expect(metricOf(context, 'seats', account, before)).toBe(account.seats)
  })

  it('has no days to activate when it never did', () => {
    const never = data.accounts.find((account) => account.activatedMinute === null)
    if (never === undefined) throw new Error('every account activated')
    expect(metricOf(context, 'daysToActivate', never, year.range)).toBeNull()
  })
})
