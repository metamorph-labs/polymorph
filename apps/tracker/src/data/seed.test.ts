import { describe, expect, it } from 'vitest'

import { isOpen } from '../logic/issues'
import { buildData } from './seed'
import { OPEN_STATUSES, STATUSES } from './types'

const TODAY = '2026-12-03'
const data = buildData(TODAY)

describe('the seeded workspace', () => {
  it('is the same every time it is built for a day', () => {
    expect(JSON.stringify(buildData(TODAY))).toBe(JSON.stringify(data))
  })

  it('holds a few projects, a dozen people and a few hundred issues', () => {
    expect(data.projects).toHaveLength(5)
    expect(data.people).toHaveLength(12)
    expect(data.issues.length).toBeGreaterThanOrEqual(200)
    expect(new Set(data.issues.map((issue) => issue.id)).size).toBe(data.issues.length)
  })

  it('has issues in every status, and one project with none', () => {
    for (const status of STATUSES) {
      expect(data.issues.some((issue) => issue.status === status)).toBe(true)
    }
    expect(data.issues.some((issue) => issue.projectId === 'heat')).toBe(false)
  })

  it('names only people, projects, cycles and parents that exist', () => {
    const people = new Set(data.people.map((person) => person.id))
    const projects = new Set(data.projects.map((project) => project.id))
    const cycles = new Set(data.cycles.map((cycle) => cycle.id))
    const issues = new Set(data.issues.map((issue) => issue.id))
    for (const issue of data.issues) {
      expect(projects.has(issue.projectId)).toBe(true)
      expect(people.has(issue.reporterId)).toBe(true)
      if (issue.assigneeId !== null) expect(people.has(issue.assigneeId)).toBe(true)
      if (issue.cycleId !== null) expect(cycles.has(issue.cycleId)).toBe(true)
      if (issue.parentId !== null) expect(issues.has(issue.parentId)).toBe(true)
    }
  })

  it('writes no moment after today, and finishes only what is done or cancelled', () => {
    const end = `${TODAY}T23:59:59`
    for (const issue of data.issues) {
      expect(issue.createdAt <= issue.updatedAt).toBe(true)
      expect(issue.updatedAt.slice(0, 19) <= end).toBe(true)
      expect(issue.completedAt === null).toBe(OPEN_STATUSES.includes(issue.status))
      expect(issue.activity[0]?.kind).toBe('created')
    }
  })

  it('gives each account open work, unread notifications and the saved views', () => {
    for (const account of data.accountIds) {
      expect(data.issues.some((issue) => issue.assigneeId === account && isOpen(issue))).toBe(true)
      expect(data.notifications.some((entry) => entry.personId === account && !entry.read)).toBe(
        true,
      )
    }
    expect(data.views.map((view) => view.name)).toContain('Urgent bugs')
  })

  it('marks one issue as the one whose first load fails', () => {
    expect(data.issues.filter((issue) => issue.flaky === true)).toHaveLength(1)
  })

  it('moves with the day it is built for', () => {
    const later = buildData('2027-02-10')
    expect(
      later.cycles.some((cycle) => cycle.start <= '2027-02-10' && cycle.end >= '2027-02-10'),
    ).toBe(true)
    expect(later.issues).toHaveLength(data.issues.length)
  })
})
