#!/usr/bin/env node
/**
 * Writes `Resources/data.json`, Cairn's seed for iOS, from the web app's seed
 * (`apps/tracker/src/data/seed.ts`). The web seed is built against a fixed day
 * in UTC, and every date in it is written as an offset from that day, so the
 * app resolves the same workspace against the day it is opened on:
 *
 * - a day (a due date, a cycle's first and last day, a project's start) is a
 *   whole number of days from today, where the web app writes an ISO day;
 * - a moment (when an issue was written, changed or commented on) is a whole
 *   number of minutes from the start of today, where the web app writes an
 *   ISO moment.
 *
 * Every other value, and every field's name, is the web seed's.
 *
 * Run it from the repository's root, then format the file:
 *
 *   node platforms/ios/Examples/Cairn/seed.mjs
 *   pnpm exec prettier --write platforms/ios/Examples/Cairn/Resources/data.json
 */

import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'

import { createJiti } from 'jiti'

process.env.TZ = 'UTC'

const ROOT = resolve(import.meta.dirname, '../../../..')
const TODAY = '2026-01-14'
const jiti = createJiti(import.meta.url)
const { buildData } = await jiti.import(join(ROOT, 'apps/tracker/src/data/seed.ts'))

const data = buildData(TODAY)
const midnight = Date.parse(`${TODAY}T00:00:00Z`)

/** Days from the fixed day to an ISO day. */
const days = (day) =>
  day === null ? null : Math.round((Date.parse(`${day}T00:00:00Z`) - midnight) / 86_400_000)

/** Minutes from the start of the fixed day to an ISO moment. */
const minutes = (moment) =>
  moment === null ? null : Math.round((Date.parse(moment) - midnight) / 60_000)

const reply = (entry) => ({
  id: entry.id,
  authorId: entry.authorId,
  at: minutes(entry.at),
  body: entry.body,
  edited: entry.edited,
})

const out = {
  people: data.people,
  accountIds: data.accountIds,
  projects: data.projects.map((project) => ({
    ...project,
    startedOn: days(project.startedOn),
  })),
  cycles: data.cycles.map((cycle) => ({
    ...cycle,
    start: days(cycle.start),
    end: days(cycle.end),
  })),
  issues: data.issues.map((issue) => ({
    id: issue.id,
    projectId: issue.projectId,
    number: issue.number,
    title: issue.title,
    description: issue.description,
    status: issue.status,
    priority: issue.priority,
    assigneeId: issue.assigneeId,
    reporterId: issue.reporterId,
    labels: issue.labels,
    estimate: issue.estimate,
    due: days(issue.due),
    parentId: issue.parentId,
    cycleId: issue.cycleId,
    componentId: issue.componentId,
    createdAt: minutes(issue.createdAt),
    updatedAt: minutes(issue.updatedAt),
    completedAt: minutes(issue.completedAt),
    activity: issue.activity.map(({ at, ...entry }) => ({ ...entry, at: minutes(at) })),
    comments: issue.comments.map((comment) => ({
      ...reply(comment),
      replies: comment.replies.map(reply),
    })),
    flaky: issue.flaky === true,
  })),
  views: data.views,
  notifications: data.notifications.map(({ at, ...entry }) => ({ ...entry, at: minutes(at) })),
}

writeFileSync(
  join(import.meta.dirname, 'Resources/data.json'),
  `${JSON.stringify(out, null, 2)}\n`,
)
