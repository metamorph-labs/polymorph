import { describe, expect, it } from 'vitest'

import { buildData } from '../data/seed'
import { completedIn, medianLeadDays, statusShares, weeklyFlow, workload } from './stats'

const TODAY = '2026-12-03'
const data = buildData(TODAY)

describe('stats', () => {
  it('counts what was written and finished in each of the last weeks, oldest first', () => {
    const flow = weeklyFlow(data.issues, TODAY, 12)
    expect(flow).toHaveLength(12)
    expect(flow.at(-1)?.week).toBe('2026-11-30')
    expect(flow.map((week) => week.week)).toEqual([...flow.map((week) => week.week)].sort())
    expect(flow.some((week) => week.created > 0)).toBe(true)
    expect(flow.some((week) => week.completed > 0)).toBe(true)
  })

  it('shares out the statuses that hold an issue, without cancelled', () => {
    const shares = statusShares(data.issues)
    expect(shares.some((share) => share.status === 'cancelled')).toBe(false)
    expect(shares.every((share) => share.count > 0)).toBe(true)
  })

  it('orders people by the points they carry, heaviest first', () => {
    const loads = workload(data.issues, data.people, TODAY)
    expect(loads).toHaveLength(data.people.length)
    expect(loads.map((load) => load.points)).toEqual(
      [...loads.map((load) => load.points)].sort((a, b) => b - a),
    )
  })

  it('finds the median lead time, and none when nothing was finished', () => {
    expect(medianLeadDays(data.issues, TODAY, 90)).toBeGreaterThan(0)
    expect(medianLeadDays([], TODAY, 90)).toBeNull()
  })

  it('counts what was finished in a window and in the window before it', () => {
    const [now, before] = completedIn(data.issues, TODAY, 30)
    expect(now).toBeGreaterThan(0)
    expect(before).toBeGreaterThanOrEqual(0)
    expect(completedIn([], TODAY, 30)).toEqual([0, 0])
  })
})
