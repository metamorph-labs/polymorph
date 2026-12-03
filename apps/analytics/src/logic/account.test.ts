import { describe, expect, it } from 'vitest'

import { testData } from '../test/data'
import { momentsOf, usesOf, weeklyUses } from './account'
import { TYPE } from './events'

const data = testData()
const upgraded = data.accounts.find((account) =>
  (data.byAccount[account.index] ?? []).some((event) => event.type === TYPE.UPGRADE),
)

describe('one account', () => {
  it('has a history that ends with its sign-up', () => {
    for (const account of data.accounts.slice(0, 50)) {
      const moments = momentsOf(data, account, 0)
      expect(moments.at(-1)?.kind).toBe('signup')
      const days = moments.map((moment) => moment.day)
      expect([...days].sort((one, other) => other - one)).toEqual(days)
    }
  })

  it('names each feature once, the first time it was used', () => {
    for (const account of data.accounts.slice(0, 50)) {
      const first = momentsOf(data, account, 0).filter((moment) => moment.kind === 'firstUse')
      const features = first.map((moment) => moment.feature)
      expect(new Set(features).size).toBe(features.length)
    }
  })

  it('carries the plan before and the revenue after an upgrade', () => {
    expect(upgraded).toBeDefined()
    if (upgraded === undefined) return
    const upgrade = momentsOf(data, upgraded, 0).find((moment) => moment.kind === 'upgrade')
    expect(upgrade?.plan).toBeGreaterThan(upgrade?.fromPlan ?? 99)
    expect(upgrade?.mrr).toBeGreaterThan(0)
  })

  it('counts the uses of the last weeks, and never more than every use', () => {
    for (const account of data.accounts.slice(0, 50)) {
      const weekly = weeklyUses(data, account, 26)
      expect(weekly).toHaveLength(26)
      const sum = weekly.reduce((all, value) => all + value, 0)
      expect(sum).toBeLessThanOrEqual(usesOf(data, account))
    }
  })

  it('counts every use when the weeks cover all the data', () => {
    const account = data.accounts[10]
    if (account === undefined) return
    const weekly = weeklyUses(data, account, 105)
    expect(weekly.reduce((all, value) => all + value, 0)).toBe(usesOf(data, account))
  })
})
