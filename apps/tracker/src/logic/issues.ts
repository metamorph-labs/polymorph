import { richTextPlainText } from '@polymorph/engine/rich-text'

import { addDays } from '../data/dates'
import {
  OPEN_STATUSES,
  PRIORITIES,
  STATUSES,
  type Filters,
  type Issue,
  type Person,
  type Sort,
  type Status,
} from '../data/types'

/** The list narrowed by nothing. */
export const NO_FILTERS: Filters = {
  query: '',
  projectId: null,
  status: null,
  priority: null,
  assigneeId: null,
  label: null,
  cycleId: null,
  due: null,
}

/** The sort a list starts with: what changed last, first. */
export const DEFAULT_SORT: Sort = { key: 'updated', direction: 'desc' }

export const isOpen = (issue: Issue): boolean => OPEN_STATUSES.includes(issue.status)

/** Whether an open issue's due day has passed. A finished issue is never overdue. */
export const isOverdue = (issue: Issue, today: string): boolean =>
  issue.due !== null && issue.due < today && isOpen(issue)

/** How many of the filters narrow the list. The search text counts as one. */
export function filterCount(filters: Filters): number {
  return (
    (filters.query.trim() === '' ? 0 : 1) +
    [
      filters.projectId,
      filters.status,
      filters.priority,
      filters.assigneeId,
      filters.label,
      filters.cycleId,
      filters.due,
    ].filter((value) => value !== null).length
  )
}

export const isFiltered = (filters: Filters): boolean => filterCount(filters) > 0

export interface FilterContext {
  /** The signed-in person, which the `me` assignee stands for. */
  meId: string
  today: string
}

/**
 * The issues the filters leave. The search text matches the key, the title and the labels, every
 * word of it, in any order.
 */
export function filterIssues(issues: Issue[], filters: Filters, context: FilterContext): Issue[] {
  const words = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const assignee = filters.assigneeId === 'me' ? context.meId : filters.assigneeId
  const weekEnd = addDays(context.today, 7)
  return issues.filter((issue) => {
    if (filters.projectId !== null && issue.projectId !== filters.projectId) return false
    if (filters.status === 'open' && !isOpen(issue)) return false
    if (filters.status !== null && filters.status !== 'open' && issue.status !== filters.status) {
      return false
    }
    if (filters.priority !== null && issue.priority !== filters.priority) return false
    if (assignee === 'unassigned' && issue.assigneeId !== null) return false
    if (assignee !== null && assignee !== 'unassigned' && issue.assigneeId !== assignee) {
      return false
    }
    if (filters.label !== null && !issue.labels.includes(filters.label)) return false
    if (filters.cycleId !== null && issue.cycleId !== filters.cycleId) return false
    if (filters.due === 'overdue' && !isOverdue(issue, context.today)) return false
    if (filters.due === 'week') {
      if (issue.due === null || issue.due < context.today || issue.due > weekEnd) return false
    }
    if (filters.due === 'none' && issue.due !== null) return false
    if (words.length > 0) {
      const text = `${issue.id} ${issue.title} ${issue.labels.join(' ')}`.toLowerCase()
      if (!words.every((word) => text.includes(word))) return false
    }
    return true
  })
}

const compareText = (a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base' })

/**
 * The issues in a sort's order. An issue with no value for the column (no assignee, no estimate,
 * no due day) comes last in both directions, so a sort never opens on a page of blanks. Equal
 * rows keep the order of their keys, so a page boundary never moves between two draws.
 */
export function sortIssues(issues: Issue[], sort: Sort, people: Person[]): Issue[] {
  const names = new Map(people.map((person) => [person.id, person.name]))
  const sign = sort.direction === 'asc' ? 1 : -1
  const prefixOf = (issue: Issue) => issue.id.slice(0, issue.id.indexOf('-'))
  const byKey = (a: Issue, b: Issue) => compareText(prefixOf(a), prefixOf(b)) || a.number - b.number
  const blanksLast = <T>(a: T | null, b: T | null, compare: (x: T, y: T) => number): number => {
    if (a === null && b === null) return 0
    if (a === null) return 1
    if (b === null) return -1
    return sign * compare(a, b)
  }
  const compare = (a: Issue, b: Issue): number => {
    switch (sort.key) {
      case 'id':
        return sign * byKey(a, b)
      case 'title':
        return sign * compareText(a.title, b.title)
      case 'status':
        return sign * (STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status))
      case 'priority':
        return sign * (PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority))
      case 'assignee':
        return blanksLast(
          a.assigneeId === null ? null : (names.get(a.assigneeId) ?? ''),
          b.assigneeId === null ? null : (names.get(b.assigneeId) ?? ''),
          compareText,
        )
      case 'estimate':
        return blanksLast(a.estimate, b.estimate, (x, y) => x - y)
      case 'due':
        return blanksLast(a.due, b.due, (x, y) => x.localeCompare(y))
      case 'updated':
        return sign * a.updatedAt.localeCompare(b.updatedAt)
    }
  }
  return [...issues].sort((a, b) => compare(a, b) || byKey(a, b))
}

export interface Page<T> {
  rows: T[]
  /** The page drawn, which is the last page when the one asked for is past the end. */
  page: number
  pageCount: number
}

/** One page of a list. A page past the end is the last page, so a filter never leaves a blank one. */
export function pageOf<T>(rows: T[], page: number, perPage: number): Page<T> {
  const pageCount = Math.max(1, Math.ceil(rows.length / perPage))
  const at = Math.min(Math.max(1, page), pageCount)
  return { rows: rows.slice((at - 1) * perPage, at * perPage), page: at, pageCount }
}

/** How many issues are in each status, every status present. */
export function countByStatus(issues: Issue[]): Record<Status, number> {
  const counts = Object.fromEntries(STATUSES.map((status) => [status, 0])) as Record<Status, number>
  for (const issue of issues) counts[issue.status] += 1
  return counts
}

/** Every label in use, most used first. */
export function labelsInUse(issues: Issue[]): string[] {
  const counts = new Map<string, number>()
  for (const issue of issues) {
    for (const label of issue.labels) counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([label]) => label)
}

export const subIssuesOf = (issues: Issue[], id: string): Issue[] =>
  issues.filter((issue) => issue.parentId === id)

/** The share of a parent's sub-issues that are done, from 0 to 100. Cancelled ones do not count. */
export function subProgress(children: Issue[]): number {
  const counted = children.filter((child) => child.status !== 'cancelled')
  if (counted.length === 0) return 0
  return Math.round(
    (counted.filter((child) => child.status === 'done').length / counted.length) * 100,
  )
}

/** A label as the list keeps it: lower case, hyphens for spaces. Empty when nothing is left. */
export function cleanLabel(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
}

/** The issues whose key, title or description holds every word of the text, best match first. */
export function searchIssues(issues: Issue[], text: string, limit: number): Issue[] {
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const scored: { issue: Issue; score: number }[] = []
  for (const issue of issues) {
    const key = issue.id.toLowerCase()
    const title = issue.title.toLowerCase()
    let score = 0
    let matched = true
    for (const word of words) {
      if (key === word) score += 100
      else if (key.startsWith(word) || key.endsWith(`-${word}`)) score += 40
      else if (title.includes(word)) score += title.startsWith(word) ? 12 : 10
      else if (issue.labels.some((label) => label.includes(word))) score += 4
      else if (richTextPlainText(issue.description).toLowerCase().includes(word)) score += 2
      else matched = false
    }
    if (matched) scored.push({ issue, score: score + (isOpen(issue) ? 1 : 0) })
  }
  return scored
    .sort((a, b) => b.score - a.score || b.issue.updatedAt.localeCompare(a.issue.updatedAt))
    .slice(0, limit)
    .map((entry) => entry.issue)
}

/**
 * The issues before and after one in the order the list shows them. An issue the filters leave
 * out is placed among its own project's issues, by key.
 */
export function neighbours(
  issues: Issue[],
  listed: Issue[],
  id: string,
): { previous: Issue | null; next: Issue | null; at: number; total: number } {
  const current = issues.find((issue) => issue.id === id)
  const order = listed.some((issue) => issue.id === id)
    ? listed
    : issues
        .filter((issue) => issue.projectId === current?.projectId)
        .sort((a, b) => a.number - b.number)
  const at = order.findIndex((issue) => issue.id === id)
  return {
    previous: order[at - 1] ?? null,
    next: at === -1 ? null : (order[at + 1] ?? null),
    at: at + 1,
    total: order.length,
  }
}
