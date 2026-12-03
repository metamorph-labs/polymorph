import { describe, expect, it } from 'vitest'

import { doc, mention, para } from '../data/rich'
import { buildData } from '../data/seed'
import type { Comment, Issue } from '../data/types'
import { NO_FILTERS } from '../logic/issues'
import {
  componentPath,
  emptyDraft,
  initialState,
  nextIssueKey,
  reduce,
  viewChanged,
  type Action,
  type AppState,
} from './reduce'

const TODAY = '2026-12-03'
const data = buildData(TODAY)
const AT = '2026-12-03T10:00:00.000Z'
const start = initialState(data, 'ines')
const run = (state: AppState, ...actions: Action[]) =>
  actions.reduce((held, action) => reduce(held, action, data), state)
const find = (state: AppState, id: string) => state.issues.find((issue) => issue.id === id) as Issue
const target = data.issues.find(
  (issue) => issue.status === 'todo' && issue.assigneeId === 'tomasz',
) as Issue

describe('editing issues', () => {
  it('changes the field, records it in the activity and keeps an undo point', () => {
    const next = run(start, {
      type: 'edit',
      ids: [target.id],
      patch: { status: 'in-progress' },
      at: AT,
      label: 'moved',
    })
    const changed = find(next, target.id)
    expect(changed.status).toBe('in-progress')
    expect(changed.updatedAt).toBe(AT)
    expect(changed.activity.at(-1)).toMatchObject({
      kind: 'changed',
      field: 'status',
      from: 'Todo',
      to: 'In progress',
      actorId: 'ines',
    })
    expect(next.undo?.label).toBe('moved')
    expect(find(run(next, { type: 'undo' }), target.id).status).toBe('todo')
  })

  it('returns the same state when nothing would change', () => {
    const same = run(start, {
      type: 'edit',
      ids: [target.id],
      patch: { status: target.status },
      at: AT,
      label: 'nothing',
    })
    expect(same).toBe(start)
  })

  it('stamps the day an issue is finished, and clears it when it is reopened', () => {
    const done = run(start, {
      type: 'edit',
      ids: [target.id],
      patch: { status: 'done' },
      at: AT,
      label: 'x',
    })
    expect(find(done, target.id).completedAt).toBe(AT)
    const reopened = run(done, {
      type: 'edit',
      ids: [target.id],
      patch: { status: 'todo' },
      at: AT,
      label: 'x',
    })
    expect(find(reopened, target.id).completedAt).toBeNull()
  })

  it('adds labels to what each of several issues has, once each', () => {
    const ids = data.issues.slice(0, 3).map((issue) => issue.id)
    const next = run(start, {
      type: 'edit',
      ids,
      patch: { addLabels: ['triage', 'triage'] },
      at: AT,
      label: 'x',
    })
    for (const id of ids) {
      const labels = find(next, id).labels
      expect(labels.filter((label) => label === 'triage')).toHaveLength(1)
      expect(labels).toEqual(expect.arrayContaining(find(start, id).labels))
    }
  })

  it('tells the other account an issue was assigned to them', () => {
    const before = start.notifications.length
    const next = run(start, {
      type: 'edit',
      ids: [target.id],
      patch: { assigneeId: 'mireille' },
      at: AT,
      label: 'x',
    })
    expect(next.notifications).toHaveLength(before + 1)
    expect(next.notifications[0]).toMatchObject({
      personId: 'mireille',
      kind: 'assigned',
      issueId: target.id,
      actorId: 'ines',
      read: false,
    })
  })
})

describe('creating and deleting', () => {
  it('takes the next key of the project', () => {
    const highest = Math.max(
      ...data.issues.filter((issue) => issue.projectId === 'web').map((issue) => issue.number),
    )
    expect(nextIssueKey(data.issues, data, 'web')).toEqual({
      id: `WEB-${highest + 1}`,
      number: highest + 1,
    })
    expect(nextIssueKey(data.issues, data, 'heat')).toEqual({ id: 'HEAT-1', number: 1 })
  })

  it('deletes issues with the selection, and brings them back on undo', () => {
    const ids = data.issues.slice(0, 2).map((issue) => issue.id)
    const selected = run(start, { type: 'select', ids })
    const next = run(selected, { type: 'delete', ids, label: 'deleted' })
    expect(next.issues).toHaveLength(data.issues.length - 2)
    expect(next.selection).toEqual([])
    expect(run(next, { type: 'undo' }).issues).toHaveLength(data.issues.length)
  })

  it('starts a draft empty', () => {
    expect(emptyDraft('mobile')).toMatchObject({ projectId: 'mobile', title: '', status: 'todo' })
  })
})

describe('comments', () => {
  const comment: Comment = {
    id: 'c-new',
    authorId: 'ines',
    at: AT,
    body: doc(para('Over to ', mention('tomasz', 'Tomasz Wren'))),
    edited: false,
    replies: [],
  }

  it('adds a comment, clears its draft and notifies the person it mentions', () => {
    const drafted = run(start, { type: 'commentDraft', issueId: target.id, body: comment.body })
    expect(drafted.commentDrafts[target.id]).toBeDefined()
    const next = run(drafted, { type: 'comment', issueId: target.id, comment, replyTo: null })
    expect(find(next, target.id).comments.at(-1)?.id).toBe('c-new')
    expect(next.commentDrafts[target.id]).toBeUndefined()
    expect(next.notifications[0]).toMatchObject({ personId: 'tomasz', kind: 'mentioned' })
  })

  it('adds a reply under its comment, edits it and deletes it', () => {
    const posted = run(start, { type: 'comment', issueId: target.id, comment, replyTo: null })
    const replied = run(posted, {
      type: 'comment',
      issueId: target.id,
      comment: { ...comment, id: 'r-new' },
      replyTo: 'c-new',
    })
    const parent = () => find(replied, target.id).comments.find((entry) => entry.id === 'c-new')
    expect(parent()?.replies.map((reply) => reply.id)).toEqual(['r-new'])
    const edited = run(replied, {
      type: 'editComment',
      issueId: target.id,
      commentId: 'r-new',
      body: doc(para('Changed')),
    })
    expect(
      find(edited, target.id).comments.find((entry) => entry.id === 'c-new')?.replies[0]?.edited,
    ).toBe(true)
    const deleted = run(edited, {
      type: 'deleteComment',
      issueId: target.id,
      commentId: 'c-new',
      label: 'x',
    })
    expect(find(deleted, target.id).comments.some((entry) => entry.id === 'c-new')).toBe(false)
    expect(run(deleted, { type: 'undo' })).toMatchObject({ undo: null })
  })
})

describe('views and the list', () => {
  it('applies a view, notices a change to it, and leaves it when the filters are cleared', () => {
    const view = data.views[0]
    if (view === undefined) throw new Error('the seed has no view')
    const applied = run(start, { type: 'applyView', viewId: view.id })
    expect(applied.filters).toEqual(view.filters)
    expect(viewChanged(applied)).toBe(false)
    const narrowed = run(applied, {
      type: 'filters',
      filters: { ...view.filters, query: 'pairing' },
    })
    expect(narrowed.viewId).toBe(view.id)
    expect(viewChanged(narrowed)).toBe(true)
    expect(run(narrowed, { type: 'filters', filters: NO_FILTERS }).viewId).toBeNull()
  })

  it('saves, renames and deletes a view, and undoes the delete', () => {
    const filtered = run(start, { type: 'filters', filters: { ...NO_FILTERS, priority: 'urgent' } })
    const saved = run(filtered, { type: 'saveView', id: 'v-new', name: 'Fires' })
    expect(saved.viewId).toBe('v-new')
    const renamed = run(saved, { type: 'renameView', viewId: 'v-new', name: 'Fires only' })
    expect(renamed.views.at(-1)?.name).toBe('Fires only')
    const deleted = run(renamed, { type: 'deleteView', viewId: 'v-new', label: 'x' })
    expect(deleted.views.some((view) => view.id === 'v-new')).toBe(false)
    expect(run(deleted, { type: 'undo' }).views.some((view) => view.id === 'v-new')).toBe(true)
  })

  it('goes back to the first page when the filters, the sort or the page size change', () => {
    const paged = run(start, { type: 'page', page: 3 })
    expect(run(paged, { type: 'sort', sort: { key: 'id', direction: 'asc' } }).page).toBe(1)
    expect(run(paged, { type: 'pref', prefs: { perPage: 50 } }).page).toBe(1)
    expect(run(paged, { type: 'filters', filters: { ...NO_FILTERS, label: 'bug' } }).page).toBe(1)
  })
})

describe('the account', () => {
  it('reads and archives notifications, and undoes the archive', () => {
    const mine = start.notifications.filter((entry) => entry.personId === 'ines')
    const ids = mine.map((entry) => entry.id)
    const read = run(start, { type: 'read', ids, read: true })
    expect(
      read.notifications.filter((entry) => entry.personId === 'ines' && !entry.read),
    ).toHaveLength(0)
    const archived = run(read, { type: 'archive', ids, label: 'x' })
    expect(archived.notifications.some((entry) => entry.personId === 'ines')).toBe(false)
    expect(run(archived, { type: 'undo' }).notifications).toHaveLength(start.notifications.length)
  })

  it('renames the signed-in person only', () => {
    const next = run(start, { type: 'rename', name: 'Ines C.' })
    expect(next.people.find((person) => person.id === 'ines')?.name).toBe('Ines C.')
    expect(
      next.people.filter(
        (person) => person.name !== data.people.find((p) => p.id === person.id)?.name,
      ),
    ).toHaveLength(1)
  })

  it('resets the data and keeps who is signed in and their preferences', () => {
    const changed = run(
      start,
      { type: 'pref', prefs: { perPage: 100 } },
      { type: 'delete', ids: [target.id], label: 'x' },
    )
    const reset = run(changed, { type: 'reset', data })
    expect(reset.issues).toHaveLength(data.issues.length)
    expect(reset.accountId).toBe('ines')
    expect(reset.prefs.perPage).toBe(100)
  })

  it('signs out without losing the issues', () => {
    const out = run(start, { type: 'signOut' })
    expect(out.accountId).toBeNull()
    expect(out.issues).toBe(start.issues)
  })
})

describe('componentPath', () => {
  it('names a component with the areas above it', () => {
    const mobile = data.projects.find((project) => project.id === 'mobile')
    expect(componentPath(mobile?.components ?? [], 'mob-signup')).toBe('Onboarding / Sign-up')
    expect(componentPath(mobile?.components ?? [], 'nope')).toBeUndefined()
  })
})
