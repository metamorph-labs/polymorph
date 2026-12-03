import { describe, expect, it } from 'vitest'

import { buildData } from '../data/seed'
import type { Cycle } from '../data/types'
import { burnUp, cycleIssues, daysLeft, phaseOf, progressOf } from './cycles'

const TODAY = '2026-12-03'
const data = buildData(TODAY)
const current = data.cycles.find((cycle) => phaseOf(cycle, TODAY) === 'current') as Cycle

describe('cycles', () => {
  it('has one current cycle, one next, and the rest finished', () => {
    const phases = data.cycles.map((cycle) => phaseOf(cycle, TODAY))
    expect(phases.filter((phase) => phase === 'current')).toHaveLength(1)
    expect(phases.filter((phase) => phase === 'next')).toHaveLength(1)
    expect(phases.at(-1)).toBe('next')
  })

  it('counts the days left with today included, and none once it has ended', () => {
    expect(daysLeft(current, current.end)).toBe(1)
    expect(daysLeft(current, current.start)).toBe(14)
    expect(daysLeft(data.cycles[0] as Cycle, TODAY)).toBe(0)
  })

  it('leaves cancelled issues out of a cycle’s scope', () => {
    const scope = cycleIssues(data.issues, current.id)
    expect(scope.every((issue) => issue.status !== 'cancelled')).toBe(true)
    const progress = progressOf(scope)
    expect(progress.total).toBe(scope.length)
    expect(progress.percent).toBe(Math.round((progress.done / progress.total) * 100))
    expect(progressOf([]).percent).toBe(0)
  })

  it('draws a day for each day of the cycle, with no done count for days to come', () => {
    const scope = cycleIssues(data.issues, current.id)
    const points = burnUp(current, scope, TODAY)
    expect(points).toHaveLength(14)
    expect(points.filter((point) => point.done === null).length).toBe(
      points.filter((point) => point.day > TODAY).length,
    )
    const drawn = points.filter((point) => point.done !== null).map((point) => point.done ?? 0)
    expect(drawn).toEqual([...drawn].sort((a, b) => a - b))
    expect(points.at(-1)?.ideal).toBe(scope.length)
  })
})
