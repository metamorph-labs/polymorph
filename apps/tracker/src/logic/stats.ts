import { addDays, mondayOf } from '../data/dates'
import { STATUSES, type Issue, type Person, type Status } from '../data/types'
import { isOpen, isOverdue } from './issues'

export interface WeekFlow {
  /** The Monday the week starts on. */
  week: string
  created: number
  completed: number
}

/** Issues written and finished in each of the last `weeks` weeks, oldest first. */
export function weeklyFlow(issues: Issue[], today: string, weeks: number): WeekFlow[] {
  const thisWeek = mondayOf(today)
  return Array.from({ length: weeks }, (_, at) => {
    const week = addDays(thisWeek, (at - weeks + 1) * 7)
    const end = addDays(week, 6)
    const inWeek = (moment: string | null) =>
      moment !== null && moment.slice(0, 10) >= week && moment.slice(0, 10) <= end
    return {
      week,
      created: issues.filter((issue) => inWeek(issue.createdAt)).length,
      completed: issues.filter((issue) => issue.status === 'done' && inWeek(issue.completedAt))
        .length,
    }
  })
}

export interface StatusShare {
  status: Status
  count: number
}

/** The open statuses and done, with how many issues each holds. Empty statuses are left out. */
export function statusShares(issues: Issue[]): StatusShare[] {
  return STATUSES.filter((status) => status !== 'cancelled')
    .map((status) => ({
      status,
      count: issues.filter((issue) => issue.status === status).length,
    }))
    .filter((share) => share.count > 0)
}

export interface Load {
  person: Person
  open: number
  /** Points across the person's open issues. */
  points: number
  overdue: number
  inReview: number
}

/** What each person is carrying now, heaviest first. */
export function workload(issues: Issue[], people: Person[], today: string): Load[] {
  return people
    .map((person) => {
      const mine = issues.filter((issue) => issue.assigneeId === person.id && isOpen(issue))
      return {
        person,
        open: mine.length,
        points: mine.reduce((total, issue) => total + (issue.estimate ?? 0), 0),
        overdue: mine.filter((issue) => isOverdue(issue, today)).length,
        inReview: mine.filter((issue) => issue.status === 'in-review').length,
      }
    })
    .sort((a, b) => b.points - a.points || a.person.name.localeCompare(b.person.name))
}

/** Median days from written to done, over the issues finished in the last `days` days. */
export function medianLeadDays(issues: Issue[], today: string, days: number): number | null {
  const since = addDays(today, -days)
  const leads = issues
    .filter(
      (issue) =>
        issue.status === 'done' &&
        issue.completedAt !== null &&
        issue.completedAt.slice(0, 10) >= since,
    )
    .map(
      (issue) =>
        (Date.parse(issue.completedAt ?? issue.createdAt) - Date.parse(issue.createdAt)) /
        86_400_000,
    )
    .sort((a, b) => a - b)
  if (leads.length === 0) return null
  const middle = Math.floor(leads.length / 2)
  const median =
    leads.length % 2 === 1
      ? (leads[middle] ?? 0)
      : ((leads[middle - 1] ?? 0) + (leads[middle] ?? 0)) / 2
  return Math.round(median * 10) / 10
}

/** How many issues were finished in the `days` up to today, and in the `days` before that. */
export function completedIn(issues: Issue[], today: string, days: number): [number, number] {
  const from = addDays(today, -days)
  const before = addDays(today, -2 * days)
  const done = issues.filter((issue) => issue.status === 'done' && issue.completedAt !== null)
  const day = (issue: Issue) => (issue.completedAt ?? '').slice(0, 10)
  return [
    done.filter((issue) => day(issue) > from).length,
    done.filter((issue) => day(issue) > before && day(issue) <= from).length,
  ]
}
