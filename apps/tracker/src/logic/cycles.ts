import { addDays, daysBetween } from '../data/dates'
import type { Cycle, Issue } from '../data/types'

export type CyclePhase = 'past' | 'current' | 'next'

export function phaseOf(cycle: Cycle, today: string): CyclePhase {
  if (cycle.end < today) return 'past'
  return cycle.start > today ? 'next' : 'current'
}

export interface CycleProgress {
  total: number
  done: number
  /** Points over every issue that has an estimate. */
  points: number
  donePoints: number
  /** The share of issues done, from 0 to 100. */
  percent: number
}

/** A cycle's issues. Cancelled issues are out of its scope. */
export const cycleIssues = (issues: Issue[], cycleId: string): Issue[] =>
  issues.filter((issue) => issue.cycleId === cycleId && issue.status !== 'cancelled')

export function progressOf(scope: Issue[]): CycleProgress {
  const done = scope.filter((issue) => issue.status === 'done')
  const sum = (list: Issue[]) => list.reduce((total, issue) => total + (issue.estimate ?? 0), 0)
  return {
    total: scope.length,
    done: done.length,
    points: sum(scope),
    donePoints: sum(done),
    percent: scope.length === 0 ? 0 : Math.round((done.length / scope.length) * 100),
  }
}

export interface BurnPoint {
  day: string
  /** Issues done by the end of the day. `null` for a day that has not come. */
  done: number | null
  /** Where an even pace would be. */
  ideal: number
}

/** A cycle day by day: what was done by each day, against an even pace to its scope. */
export function burnUp(cycle: Cycle, scope: Issue[], today: string): BurnPoint[] {
  const days = daysBetween(cycle.start, cycle.end) + 1
  return Array.from({ length: days }, (_, at) => {
    const day = addDays(cycle.start, at)
    const done = scope.filter(
      (issue) =>
        issue.status === 'done' &&
        issue.completedAt !== null &&
        issue.completedAt.slice(0, 10) <= day,
    ).length
    return {
      day,
      done: day > today ? null : done,
      ideal: Math.round(((at + 1) / days) * scope.length * 10) / 10,
    }
  })
}

/** Whole days left in a cycle, today included. Zero once it has ended. */
export function daysLeft(cycle: Cycle, today: string): number {
  return Math.max(0, daysBetween(today, cycle.end) + 1)
}
