import {
  richTextEntities,
  richTextEquals,
  type RichTextDocument,
} from '@polymorph/engine/rich-text'

import { PRIORITY_LABEL, STATUS_LABEL } from '../data/labels'
import type {
  Activity,
  ActivityField,
  Comment,
  Component,
  Data,
  Filters,
  Issue,
  Notification,
  Person,
  Priority,
  Sort,
  Status,
  View,
} from '../data/types'
import { DEFAULT_SORT, isFiltered, NO_FILTERS } from '../logic/issues'

/**
 * Everything a person changes in a session, and the one function that changes it. The state starts
 * from the seeded data. `store.tsx` keeps it in the browser's storage, so it is still there after
 * a reload.
 */

export type Density = 'compact' | 'standard' | 'comfortable'

export const COLUMN_KEYS = [
  'status',
  'priority',
  'assignee',
  'labels',
  'estimate',
  'due',
  'updated',
] as const
export type ColumnKey = (typeof COLUMN_KEYS)[number]

export const PER_PAGE = [25, 50, 100] as const
export type PerPage = (typeof PER_PAGE)[number]

export const START_PAGES = ['my-work', 'issues', 'inbox'] as const
export type StartPage = (typeof START_PAGES)[number]

export interface Prefs {
  /** `null` leaves the density to the theme. */
  density: Density | null
  perPage: PerPage
  startPage: StartPage
  /** Whether single keys act. The palette's shortcut always does. */
  shortcuts: boolean
  /** The optional columns the issue list draws, in the list's own order. */
  columns: ColumnKey[]
  notifyAssigned: boolean
  notifyMentions: boolean
  notifyStatus: boolean
}

export const DEFAULT_PREFS: Prefs = {
  density: null,
  perPage: 25,
  startPage: 'my-work',
  shortcuts: true,
  columns: ['status', 'priority', 'assignee', 'labels', 'due', 'updated'],
  notifyAssigned: true,
  notifyMentions: true,
  notifyStatus: true,
}

/** What the new-issue form holds while it is being written. */
export interface IssueDraft {
  projectId: string | null
  title: string
  description: RichTextDocument | null
  status: Status
  priority: Priority
  assigneeId: string | null
  labels: string[]
  estimate: number | null
  due: string | null
  parentId: string | null
  cycleId: string | null
  componentId: string | null
}

/** What undo puts back: the three lists as they were before the last change. */
export interface UndoPoint {
  label: string
  issues: Issue[]
  notifications: Notification[]
  views: View[]
}

export interface AppState {
  /** Who is signed in, or `null`. */
  accountId: string | null
  people: Person[]
  issues: Issue[]
  views: View[]
  notifications: Notification[]
  filters: Filters
  sort: Sort
  page: number
  /** The saved view the list shows, while its filters and sort are still the view's. */
  viewId: string | null
  /** The issues ticked in the list. */
  selection: string[]
  prefs: Prefs
  undo: UndoPoint | null
  /** The comment each issue's composer holds, so leaving the page does not lose it. */
  commentDrafts: Record<string, RichTextDocument>
  issueDraft: IssueDraft | null
}

/** The fields of an issue a person edits. */
export interface IssuePatch {
  title?: string
  description?: RichTextDocument
  status?: Status
  priority?: Priority
  assigneeId?: string | null
  labels?: string[]
  /** Labels to add to what each issue has, for a change to several issues. */
  addLabels?: string[]
  estimate?: number | null
  due?: string | null
  parentId?: string | null
  cycleId?: string | null
  componentId?: string | null
}

export type Action =
  | { type: 'signIn'; accountId: string }
  | { type: 'signOut' }
  | { type: 'rename'; name: string }
  | { type: 'pref'; prefs: Partial<Prefs> }
  | { type: 'filters'; filters: Filters }
  | { type: 'sort'; sort: Sort }
  | { type: 'page'; page: number }
  | { type: 'select'; ids: string[] }
  | { type: 'applyView'; viewId: string }
  | { type: 'saveView'; id: string; name: string }
  | { type: 'updateView'; viewId: string }
  | { type: 'renameView'; viewId: string; name: string }
  | { type: 'deleteView'; viewId: string; label: string }
  | { type: 'edit'; ids: string[]; patch: IssuePatch; at: string; label: string }
  | { type: 'create'; issue: Issue; label: string }
  | { type: 'delete'; ids: string[]; label: string }
  | { type: 'comment'; issueId: string; comment: Comment; replyTo: string | null }
  | { type: 'editComment'; issueId: string; commentId: string; body: RichTextDocument }
  | { type: 'deleteComment'; issueId: string; commentId: string; label: string }
  | { type: 'commentDraft'; issueId: string; body: RichTextDocument | null }
  | { type: 'issueDraft'; draft: IssueDraft | null }
  | { type: 'read'; ids: string[]; read: boolean }
  | { type: 'archive'; ids: string[]; label: string }
  | { type: 'undo' }
  | { type: 'reset'; data: Data }

export function initialState(data: Data, accountId: string | null): AppState {
  return {
    accountId,
    people: data.people,
    issues: data.issues,
    views: data.views,
    notifications: data.notifications,
    filters: NO_FILTERS,
    sort: DEFAULT_SORT,
    page: 1,
    viewId: null,
    selection: [],
    prefs: DEFAULT_PREFS,
    undo: null,
    commentDrafts: {},
    issueDraft: null,
  }
}

const sameFilters = (a: Filters, b: Filters): boolean =>
  (Object.keys(a) as (keyof Filters)[]).every((key) => a[key] === b[key])

const sameSort = (a: Sort, b: Sort): boolean => a.key === b.key && a.direction === b.direction

/** Whether the list has moved off the saved view it started from. */
export function viewChanged(state: AppState): boolean {
  const view = state.views.find((candidate) => candidate.id === state.viewId)
  if (view === undefined) return false
  return !sameFilters(view.filters, state.filters) || !sameSort(view.sort, state.sort)
}

function findComponent(components: Component[], id: string): Component | undefined {
  for (const component of components) {
    if (component.id === id) return component
    const under = findComponent(component.children ?? [], id)
    if (under !== undefined) return under
  }
  return undefined
}

/** A component's name with the areas above it: "Onboarding / Sign-up". */
export function componentPath(components: Component[], id: string): string | undefined {
  for (const component of components) {
    if (component.id === id) return component.name
    const under = componentPath(component.children ?? [], id)
    if (under !== undefined) return `${component.name} / ${under}`
  }
  return undefined
}

const snapshot = (state: AppState, label: string): UndoPoint => ({
  label,
  issues: state.issues,
  notifications: state.notifications,
  views: state.views,
})

/** A notification for another account, when that account wants its kind. */
function note(data: Data, entry: Omit<Notification, 'id' | 'read'>): Notification[] {
  if (entry.personId === entry.actorId || !data.accountIds.includes(entry.personId)) return []
  return [
    {
      ...entry,
      id: `note-${entry.personId}-${entry.at}-${entry.issueId}-${entry.kind}`,
      read: false,
    },
  ]
}

/**
 * The state after an action. `data` is the seeded workspace, read for the names of projects,
 * cycles and components that the activity records.
 */
export function reduce(state: AppState, action: Action, data: Data): AppState {
  const personName = (id: string | null) =>
    id === null ? '' : (state.people.find((person) => person.id === id)?.name ?? '')
  const cycleName = (id: string | null) =>
    id === null ? '' : (data.cycles.find((cycle) => cycle.id === id)?.name ?? '')

  switch (action.type) {
    case 'signIn':
      return { ...state, accountId: action.accountId, selection: [], undo: null }
    case 'signOut':
      return { ...state, accountId: null, selection: [], undo: null }
    case 'rename':
      return {
        ...state,
        people: state.people.map((person) =>
          person.id === state.accountId ? { ...person, name: action.name } : person,
        ),
      }
    case 'pref':
      return { ...state, prefs: { ...state.prefs, ...action.prefs }, page: 1 }
    case 'filters':
      return {
        ...state,
        filters: action.filters,
        page: 1,
        // Clearing every filter leaves the view. Changing one keeps it, as a view with changes.
        viewId: isFiltered(action.filters) ? state.viewId : null,
      }
    case 'sort':
      return {
        ...state,
        sort: action.sort,
        page: 1,
      }
    case 'page':
      return { ...state, page: action.page }
    case 'select':
      return { ...state, selection: action.ids }
    case 'applyView': {
      const view = state.views.find((candidate) => candidate.id === action.viewId)
      if (view === undefined) return state
      return {
        ...state,
        filters: view.filters,
        sort: view.sort,
        page: 1,
        viewId: view.id,
        selection: [],
      }
    }
    case 'saveView':
      return {
        ...state,
        views: [
          ...state.views,
          { id: action.id, name: action.name, filters: state.filters, sort: state.sort },
        ],
        viewId: action.id,
      }
    case 'updateView':
      return {
        ...state,
        views: state.views.map((view) =>
          view.id === action.viewId ? { ...view, filters: state.filters, sort: state.sort } : view,
        ),
        viewId: action.viewId,
      }
    case 'renameView':
      return {
        ...state,
        views: state.views.map((view) =>
          view.id === action.viewId ? { ...view, name: action.name } : view,
        ),
      }
    case 'deleteView':
      return {
        ...state,
        undo: snapshot(state, action.label),
        views: state.views.filter((view) => view.id !== action.viewId),
        viewId: state.viewId === action.viewId ? null : state.viewId,
      }
    case 'edit': {
      const actorId = state.accountId ?? ''
      const notes: Notification[] = []
      let changedAny = false
      const issues = state.issues.map((issue) => {
        if (!action.ids.includes(issue.id)) return issue
        const project = data.projects.find((candidate) => candidate.id === issue.projectId)
        const { addLabels, ...fields } = action.patch
        const patch: IssuePatch = { ...fields }
        if (addLabels !== undefined) {
          const merged = [...new Set([...issue.labels, ...addLabels])]
          if (merged.length !== issue.labels.length) patch.labels = merged
        }
        const changes: Activity[] = []
        const record = (field: ActivityField, from: string, to: string) => {
          changes.push({
            id: `act-${issue.id}-${action.at}-${field}`,
            at: action.at,
            actorId,
            kind: 'changed',
            field,
            from,
            to,
          })
        }
        const next: Issue = { ...issue }
        if (patch.title !== undefined && patch.title !== issue.title) {
          record('title', issue.title, patch.title)
          next.title = patch.title
        }
        if (
          patch.description !== undefined &&
          !richTextEquals(patch.description, issue.description)
        ) {
          record('description', '', '')
          next.description = patch.description
        }
        if (patch.status !== undefined && patch.status !== issue.status) {
          record('status', STATUS_LABEL[issue.status], STATUS_LABEL[patch.status])
          next.status = patch.status
          const closed = patch.status === 'done' || patch.status === 'cancelled'
          next.completedAt = closed ? action.at : null
          if (issue.assigneeId !== null && state.prefs.notifyStatus) {
            notes.push(
              ...note(data, {
                personId: issue.assigneeId,
                at: action.at,
                kind: 'status',
                issueId: issue.id,
                actorId,
                summary: `moved this to ${STATUS_LABEL[patch.status]}`,
              }),
            )
          }
        }
        if (patch.priority !== undefined && patch.priority !== issue.priority) {
          record('priority', PRIORITY_LABEL[issue.priority], PRIORITY_LABEL[patch.priority])
          next.priority = patch.priority
        }
        if (patch.assigneeId !== undefined && patch.assigneeId !== issue.assigneeId) {
          record('assignee', personName(issue.assigneeId), personName(patch.assigneeId))
          next.assigneeId = patch.assigneeId
          if (patch.assigneeId !== null && state.prefs.notifyAssigned) {
            notes.push(
              ...note(data, {
                personId: patch.assigneeId,
                at: action.at,
                kind: 'assigned',
                issueId: issue.id,
                actorId,
                summary: 'assigned this to you',
              }),
            )
          }
        }
        if (patch.labels !== undefined && patch.labels.join('|') !== issue.labels.join('|')) {
          record('labels', issue.labels.join(', '), patch.labels.join(', '))
          next.labels = patch.labels
        }
        if (patch.estimate !== undefined && patch.estimate !== issue.estimate) {
          record(
            'estimate',
            issue.estimate === null ? '' : String(issue.estimate),
            patch.estimate === null ? '' : String(patch.estimate),
          )
          next.estimate = patch.estimate
        }
        if (patch.due !== undefined && patch.due !== issue.due) {
          record('due', issue.due ?? '', patch.due ?? '')
          next.due = patch.due
        }
        if (patch.parentId !== undefined && patch.parentId !== issue.parentId) {
          record('parent', issue.parentId ?? '', patch.parentId ?? '')
          next.parentId = patch.parentId
        }
        if (patch.cycleId !== undefined && patch.cycleId !== issue.cycleId) {
          record('cycle', cycleName(issue.cycleId), cycleName(patch.cycleId))
          next.cycleId = patch.cycleId
        }
        if (patch.componentId !== undefined && patch.componentId !== issue.componentId) {
          const name = (id: string | null) =>
            id === null ? '' : (findComponent(project?.components ?? [], id)?.name ?? '')
          record('component', name(issue.componentId), name(patch.componentId))
          next.componentId = patch.componentId
        }
        if (changes.length === 0) return issue
        changedAny = true
        return { ...next, updatedAt: action.at, activity: [...issue.activity, ...changes] }
      })
      if (!changedAny) return state
      return {
        ...state,
        undo: snapshot(state, action.label),
        issues,
        notifications: [...notes, ...state.notifications],
      }
    }
    case 'create': {
      const { issue } = action
      const notes =
        issue.assigneeId !== null && state.prefs.notifyAssigned
          ? note(data, {
              personId: issue.assigneeId,
              at: issue.createdAt,
              kind: 'assigned',
              issueId: issue.id,
              actorId: issue.reporterId,
              summary: 'assigned this to you',
            })
          : []
      return {
        ...state,
        undo: snapshot(state, action.label),
        issues: [...state.issues, issue],
        notifications: [...notes, ...state.notifications],
        issueDraft: null,
      }
    }
    case 'delete': {
      const gone = new Set(action.ids)
      return {
        ...state,
        undo: snapshot(state, action.label),
        issues: state.issues
          .filter((issue) => !gone.has(issue.id))
          .map((issue) =>
            issue.parentId !== null && gone.has(issue.parentId)
              ? { ...issue, parentId: null }
              : issue,
          ),
        notifications: state.notifications.filter((entry) => !gone.has(entry.issueId)),
        selection: state.selection.filter((id) => !gone.has(id)),
      }
    }
    case 'comment': {
      const { comment } = action
      const target = state.issues.find((issue) => issue.id === action.issueId)
      if (target === undefined) return state
      const mentioned = new Set(
        richTextEntities(comment.body)
          .filter((entity) => entity.kind === 'user')
          .map((entity) => entity.id),
      )
      const notes: Notification[] = []
      if (state.prefs.notifyMentions) {
        for (const personId of mentioned) {
          notes.push(
            ...note(data, {
              personId,
              at: comment.at,
              kind: 'mentioned',
              issueId: target.id,
              actorId: comment.authorId,
              summary: 'mentioned you in a comment',
            }),
          )
        }
      }
      if (target.assigneeId !== null && !mentioned.has(target.assigneeId)) {
        notes.push(
          ...note(data, {
            personId: target.assigneeId,
            at: comment.at,
            kind: 'commented',
            issueId: target.id,
            actorId: comment.authorId,
            summary: 'commented',
          }),
        )
      }
      const { [action.issueId]: _sent, ...commentDrafts } = state.commentDrafts
      return {
        ...state,
        commentDrafts: action.replyTo === null ? commentDrafts : state.commentDrafts,
        notifications: [...notes, ...state.notifications],
        issues: state.issues.map((issue) =>
          issue.id !== action.issueId
            ? issue
            : {
                ...issue,
                updatedAt: comment.at,
                activity: [
                  ...issue.activity,
                  {
                    id: `act-${comment.id}`,
                    at: comment.at,
                    actorId: comment.authorId,
                    kind: 'commented',
                  },
                ],
                comments:
                  action.replyTo === null
                    ? [...issue.comments, comment]
                    : issue.comments.map((held) =>
                        held.id === action.replyTo
                          ? { ...held, replies: [...held.replies, { ...comment }] }
                          : held,
                      ),
              },
        ),
      }
    }
    case 'editComment':
      return {
        ...state,
        issues: state.issues.map((issue) =>
          issue.id !== action.issueId
            ? issue
            : {
                ...issue,
                comments: issue.comments.map((comment) =>
                  comment.id === action.commentId
                    ? { ...comment, body: action.body, edited: true }
                    : {
                        ...comment,
                        replies: comment.replies.map((reply) =>
                          reply.id === action.commentId
                            ? { ...reply, body: action.body, edited: true }
                            : reply,
                        ),
                      },
                ),
              },
        ),
      }
    case 'deleteComment':
      return {
        ...state,
        undo: snapshot(state, action.label),
        issues: state.issues.map((issue) =>
          issue.id !== action.issueId
            ? issue
            : {
                ...issue,
                comments: issue.comments
                  .filter((comment) => comment.id !== action.commentId)
                  .map((comment) => ({
                    ...comment,
                    replies: comment.replies.filter((reply) => reply.id !== action.commentId),
                  })),
              },
        ),
      }
    case 'commentDraft': {
      if (action.body === null) {
        const { [action.issueId]: _dropped, ...commentDrafts } = state.commentDrafts
        return { ...state, commentDrafts }
      }
      return {
        ...state,
        commentDrafts: { ...state.commentDrafts, [action.issueId]: action.body },
      }
    }
    case 'issueDraft':
      return { ...state, issueDraft: action.draft }
    case 'read':
      return {
        ...state,
        notifications: state.notifications.map((entry) =>
          action.ids.includes(entry.id) ? { ...entry, read: action.read } : entry,
        ),
      }
    case 'archive':
      return {
        ...state,
        undo: snapshot(state, action.label),
        notifications: state.notifications.filter((entry) => !action.ids.includes(entry.id)),
      }
    case 'undo':
      if (state.undo === null) return state
      return {
        ...state,
        issues: state.undo.issues,
        notifications: state.undo.notifications,
        views: state.undo.views,
        undo: null,
        selection: state.selection.filter((id) =>
          state.undo?.issues.some((issue) => issue.id === id),
        ),
      }
    case 'reset':
      return { ...initialState(action.data, state.accountId), prefs: state.prefs }
  }
}

/** The key the next issue of a project takes: one past the highest number the project has used. */
export function nextIssueKey(
  issues: Issue[],
  data: Data,
  projectId: string,
): { id: string; number: number } {
  const project = data.projects.find((candidate) => candidate.id === projectId)
  const highest = issues
    .filter((issue) => issue.projectId === projectId)
    .reduce((top, issue) => Math.max(top, issue.number), 0)
  const number = highest + 1
  return { id: `${project?.key ?? 'ISSUE'}-${number}`, number }
}

export const emptyDraft = (projectId: string | null): IssueDraft => ({
  projectId,
  title: '',
  description: null,
  status: 'todo',
  priority: 'medium',
  assigneeId: null,
  labels: [],
  estimate: null,
  due: null,
  parentId: null,
  cycleId: null,
  componentId: null,
})
