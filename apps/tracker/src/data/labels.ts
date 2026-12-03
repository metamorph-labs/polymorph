import type { ActivityField, Priority, Status } from './types'

/** The words for an issue's status, priority and fields. The seed's activity and every screen use them. */

export const STATUS_LABEL: Record<Status, string> = {
  backlog: 'Backlog',
  todo: 'Todo',
  'in-progress': 'In progress',
  'in-review': 'In review',
  done: 'Done',
  cancelled: 'Cancelled',
}

export const PRIORITY_LABEL: Record<Priority, string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  none: 'No priority',
}

export const FIELD_LABEL: Record<ActivityField, string> = {
  status: 'status',
  priority: 'priority',
  assignee: 'assignee',
  labels: 'labels',
  estimate: 'estimate',
  due: 'due date',
  title: 'title',
  description: 'description',
  parent: 'parent issue',
  cycle: 'cycle',
  component: 'component',
}
