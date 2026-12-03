import { describe, expect, it } from 'vitest'

import { buildData } from '../data/seed'
import type { Issue } from '../data/types'
import {
  cleanLabel,
  filterCount,
  filterIssues,
  isOverdue,
  neighbours,
  NO_FILTERS,
  pageOf,
  searchIssues,
  sortIssues,
  subProgress,
} from './issues'

const TODAY = '2026-12-03'
const data = buildData(TODAY)
const context = { meId: 'ines', today: TODAY }

describe('filterIssues', () => {
  it('leaves every issue when nothing narrows', () => {
    expect(filterIssues(data.issues, NO_FILTERS, context)).toHaveLength(data.issues.length)
    expect(filterCount(NO_FILTERS)).toBe(0)
  })

  it('reads `open` as every status that still asks for work', () => {
    const open = filterIssues(data.issues, { ...NO_FILTERS, status: 'open' }, context)
    expect(open.length).toBeGreaterThan(0)
    expect(open.every((issue) => issue.status !== 'done' && issue.status !== 'cancelled')).toBe(
      true,
    )
  })

  it('reads `me` as the signed-in person and `unassigned` as no one', () => {
    const mine = filterIssues(data.issues, { ...NO_FILTERS, assigneeId: 'me' }, context)
    expect(mine.every((issue) => issue.assigneeId === 'ines')).toBe(true)
    const none = filterIssues(data.issues, { ...NO_FILTERS, assigneeId: 'unassigned' }, context)
    expect(none.length).toBeGreaterThan(0)
    expect(none.every((issue) => issue.assigneeId === null)).toBe(true)
  })

  it('matches every word of the search, in any order, in the key, title or labels', () => {
    const found = filterIssues(data.issues, { ...NO_FILTERS, query: 'meter onboarding' }, context)
    expect(found.map((issue) => issue.title)).toContain(
      'Rework onboarding so a household can finish without a meter',
    )
    expect(filterIssues(data.issues, { ...NO_FILTERS, query: 'zzzz' }, context)).toHaveLength(0)
  })

  it('combines filters, and counts each one', () => {
    const filters = { ...NO_FILTERS, projectId: 'mobile', label: 'bug', due: 'overdue' as const }
    const found = filterIssues(data.issues, filters, context)
    expect(
      found.every(
        (issue) =>
          issue.projectId === 'mobile' && issue.labels.includes('bug') && isOverdue(issue, TODAY),
      ),
    ).toBe(true)
    expect(filterCount(filters)).toBe(3)
  })

  it('reads `week` as due from today through seven days on', () => {
    const found = filterIssues(data.issues, { ...NO_FILTERS, due: 'week' }, context)
    expect(found.length).toBeGreaterThan(0)
    expect(
      found.every((issue) => (issue.due ?? '') >= TODAY && (issue.due ?? '') <= '2026-12-10'),
    ).toBe(true)
  })
})

describe('sortIssues', () => {
  it('orders by key within a project, by number', () => {
    const sorted = sortIssues(data.issues, { key: 'id', direction: 'asc' }, data.people)
    const mobile = sorted
      .filter((issue) => issue.projectId === 'mobile')
      .map((issue) => issue.number)
    expect(mobile).toEqual([...mobile].sort((a, b) => a - b))
  })

  it('puts issues with no value last in both directions', () => {
    for (const direction of ['asc', 'desc'] as const) {
      const sorted = sortIssues(data.issues, { key: 'due', direction }, data.people)
      const firstBlank = sorted.findIndex((issue) => issue.due === null)
      expect(sorted.slice(firstBlank).every((issue) => issue.due === null)).toBe(true)
    }
  })

  it('orders by priority from the most pressing', () => {
    const sorted = sortIssues(data.issues, { key: 'priority', direction: 'asc' }, data.people)
    expect(sorted[0]?.priority).toBe('urgent')
    expect(sorted.at(-1)?.priority).toBe('none')
  })

  it('does not change the list it is given', () => {
    const before = data.issues.map((issue) => issue.id)
    sortIssues(data.issues, { key: 'title', direction: 'desc' }, data.people)
    expect(data.issues.map((issue) => issue.id)).toEqual(before)
  })
})

describe('pageOf', () => {
  const rows = Array.from({ length: 53 }, (_, at) => at)

  it('cuts one page', () => {
    expect(pageOf(rows, 2, 25)).toEqual({ rows: rows.slice(25, 50), page: 2, pageCount: 3 })
  })

  it('draws the last page for a page past the end', () => {
    expect(pageOf(rows, 9, 25).page).toBe(3)
    expect(pageOf(rows, 9, 25).rows).toHaveLength(3)
  })

  it('has one empty page for an empty list', () => {
    expect(pageOf([], 1, 25)).toEqual({ rows: [], page: 1, pageCount: 1 })
  })
})

describe('searchIssues', () => {
  it('puts an exact key first', () => {
    const target = data.issues[40] as Issue
    expect(searchIssues(data.issues, target.id, 5)[0]?.id).toBe(target.id)
  })

  it('finds nothing for no words, and keeps to its limit', () => {
    expect(searchIssues(data.issues, '   ', 5)).toEqual([])
    expect(searchIssues(data.issues, 'the', 4).length).toBeLessThanOrEqual(4)
  })
})

describe('neighbours', () => {
  it('names the issues before and after in the listed order', () => {
    const listed = data.issues.slice(0, 5)
    const around = neighbours(data.issues, listed, listed[2]?.id ?? '')
    expect(around.previous?.id).toBe(listed[1]?.id)
    expect(around.next?.id).toBe(listed[3]?.id)
    expect([around.at, around.total]).toEqual([3, 5])
  })

  it('places an issue the list leaves out among its own project, by key', () => {
    const outside = data.issues.find((issue) => issue.projectId === 'design') as Issue
    const around = neighbours(data.issues, [], outside.id)
    expect(around.total).toBe(data.issues.filter((issue) => issue.projectId === 'design').length)
  })
})

describe('labels and sub-issues', () => {
  it('cleans a label to lower case with hyphens', () => {
    expect(cleanLabel('  Needs Design ')).toBe('needs-design')
    expect(cleanLabel('!!!')).toBe('')
  })

  it('leaves cancelled sub-issues out of the progress', () => {
    const child = (status: Issue['status']) => ({ ...(data.issues[0] as Issue), status })
    expect(subProgress([child('done'), child('todo'), child('cancelled')])).toBe(50)
    expect(subProgress([])).toBe(0)
  })
})
