import type { RichTextDocument } from '@polymorph/engine/rich-text'

/** The six places an issue can be, in the order the board draws them. */
export const STATUSES = [
  'backlog',
  'todo',
  'in-progress',
  'in-review',
  'done',
  'cancelled',
] as const
export type Status = (typeof STATUSES)[number]

/** The statuses that still ask for work. */
export const OPEN_STATUSES: readonly Status[] = ['backlog', 'todo', 'in-progress', 'in-review']

/** Most pressing first, which is the order a sort by priority uses. */
export const PRIORITIES = ['urgent', 'high', 'medium', 'low', 'none'] as const
export type Priority = (typeof PRIORITIES)[number]

export type TeamName = 'Mobile' | 'Platform' | 'Web' | 'Design'

export interface Person {
  id: string
  name: string
  role: string
  team: TeamName
  email: string
  /** Where they work from, as the team page says it. */
  place: string
  /** One line about what they look after. */
  about: string
}

/** One product area of a project. An area with `children` is a branch of the component tree. */
export interface Component {
  id: string
  name: string
  children?: Component[]
}

export interface Project {
  id: string
  /** The prefix of its issues' keys: `MOB`. */
  key: string
  name: string
  summary: string
  leadId: string
  memberIds: string[]
  components: Component[]
  /** The ISO day the project began. */
  startedOn: string
}

/** The fields whose changes the activity records. */
export type ActivityField =
  | 'status'
  | 'priority'
  | 'assignee'
  | 'labels'
  | 'estimate'
  | 'due'
  | 'title'
  | 'description'
  | 'parent'
  | 'cycle'
  | 'component'

export type Activity =
  | { id: string; at: string; actorId: string; kind: 'created' }
  | { id: string; at: string; actorId: string; kind: 'commented' }
  | {
      id: string
      at: string
      actorId: string
      kind: 'changed'
      field: ActivityField
      /** The value before and after, as the person reads it. Empty for "none". */
      from: string
      to: string
    }

export interface Reply {
  id: string
  authorId: string
  at: string
  body: RichTextDocument
  edited: boolean
}

export interface Comment extends Reply {
  replies: Reply[]
}

export interface Issue {
  /** The key a person reads and an address names: `MOB-142`. */
  id: string
  projectId: string
  number: number
  title: string
  description: RichTextDocument
  status: Status
  priority: Priority
  assigneeId: string | null
  reporterId: string
  labels: string[]
  /** Points, or `null` when nobody has estimated it. */
  estimate: number | null
  /** An ISO day, or `null`. */
  due: string | null
  parentId: string | null
  cycleId: string | null
  componentId: string | null
  /** ISO moments. */
  createdAt: string
  updatedAt: string
  completedAt: string | null
  activity: Activity[]
  comments: Comment[]
  /** The issue whose first load fails, so the error state can be seen. */
  flaky?: boolean
}

export interface Cycle {
  id: string
  number: number
  name: string
  /** ISO days, both inside the cycle. */
  start: string
  end: string
}

export type DueFilter = 'overdue' | 'week' | 'none'

/** What the issue list is narrowed by. `null` and the empty string narrow nothing. */
export interface Filters {
  query: string
  projectId: string | null
  /** A status, or `open` for every status that still asks for work. */
  status: Status | 'open' | null
  priority: Priority | null
  /** A person's id, `unassigned`, or `null` for anyone. */
  assigneeId: string | null
  label: string | null
  cycleId: string | null
  due: DueFilter | null
}

export type SortKey =
  'id' | 'title' | 'status' | 'priority' | 'assignee' | 'estimate' | 'due' | 'updated'

export interface Sort {
  key: SortKey
  direction: 'asc' | 'desc'
}

export interface View {
  id: string
  name: string
  filters: Filters
  sort: Sort
}

export type NotificationKind = 'assigned' | 'mentioned' | 'commented' | 'status'

export interface Notification {
  id: string
  /** Whose inbox it is in. */
  personId: string
  at: string
  kind: NotificationKind
  issueId: string
  actorId: string
  /** What happened, in a sentence fragment after the actor's name. */
  summary: string
  read: boolean
}

/** Everything the app starts from, with every date resolved against one day. */
export interface Data {
  /** The ISO day the data was resolved against. */
  today: string
  people: Person[]
  /** The accounts the sign-in page offers. */
  accountIds: string[]
  projects: Project[]
  cycles: Cycle[]
  issues: Issue[]
  views: View[]
  notifications: Notification[]
}
