import {
  Avatar,
  Badge,
  HoverCard,
  Inline,
  Link,
  Stack,
  Text,
  toast,
  type BadgeTone,
  type BadgeVariant,
  type MenuEntry,
  type MenuLeafEntry,
  type TreeItem,
} from '@polymorph/react-ui'

import { PRIORITY_LABEL, STATUS_LABEL } from '../data/labels'
import {
  PRIORITIES,
  STATUSES,
  type Component,
  type Filters,
  type Issue,
  type Person,
  type Priority,
  type Status,
} from '../data/types'
import { dueText } from '../format'
import { phaseOf } from '../logic/cycles'
import { isOpen, isOverdue, NO_FILTERS } from '../logic/issues'
import { navigate, paths } from '../router'
import { useApp, type App } from '../state/store'
import { WORDS } from '../words'
import type { Ui } from './ui'

/** The pieces more than one screen draws: an issue's status and priority, a person, an issue's menu. */

const STATUS_BADGE: Record<Status, { tone: BadgeTone; variant: BadgeVariant }> = {
  backlog: { tone: 'neutral', variant: 'outline' },
  todo: { tone: 'neutral', variant: 'soft' },
  'in-progress': { tone: 'info', variant: 'soft' },
  'in-review': { tone: 'warning', variant: 'soft' },
  done: { tone: 'success', variant: 'soft' },
  cancelled: { tone: 'neutral', variant: 'outline' },
}

export function StatusBadge({ status }: { status: Status }) {
  const { tone, variant } = STATUS_BADGE[status]
  return (
    <Badge tone={tone} variant={variant}>
      {STATUS_LABEL[status]}
    </Badge>
  )
}

const PRIORITY_BADGE: Record<Priority, { tone: BadgeTone; variant: BadgeVariant }> = {
  urgent: { tone: 'danger', variant: 'solid' },
  high: { tone: 'warning', variant: 'soft' },
  medium: { tone: 'neutral', variant: 'soft' },
  low: { tone: 'neutral', variant: 'outline' },
  none: { tone: 'neutral', variant: 'outline' },
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const { tone, variant } = PRIORITY_BADGE[priority]
  return (
    <Badge tone={tone} variant={variant}>
      {PRIORITY_LABEL[priority]}
    </Badge>
  )
}

/** A due day beside today, with the word "Overdue" when it has passed: the tone only adds to it. */
export function DueBadge({ issue }: { issue: Issue }) {
  const { data } = useApp()
  if (issue.due === null) return null
  const text = dueText(issue.due, data.today, isOpen(issue))
  if (isOverdue(issue, data.today)) return <Badge tone="danger">{text}</Badge>
  return <Text size="sm">{text}</Text>
}

interface PersonCardProps {
  person: Person
}

/** What a hover on a person shows: who they are and what they carry. Nothing in it is pressed. */
function PersonCard({ person }: PersonCardProps) {
  const { state } = useApp()
  const open = state.issues.filter((issue) => issue.assigneeId === person.id && isOpen(issue))
  return (
    <Stack gap={3}>
      <Inline gap={3} align="center">
        <Avatar name={person.name} size="lg" />
        <Stack gap={0}>
          <Text>{person.name}</Text>
          <Text size="sm" tone="secondary">
            {`${person.role} · ${person.place}`}
          </Text>
        </Stack>
      </Inline>
      <Text size="sm" tone="secondary">
        {person.about}
      </Text>
      <Inline gap={2}>
        <Badge variant="outline">{person.team}</Badge>
        <Badge>{WORDS.person.openIssues(open.length)}</Badge>
      </Inline>
    </Stack>
  )
}

interface PersonLinkProps {
  personId: string | null
  /** Draws the avatar before the name. */
  avatar?: boolean
  /** Draws the first name only, for a table column. The hover card holds the full name. */
  short?: boolean
}

/** A person as a link to their profile, with a preview on hover and focus. */
export function PersonLink({ personId, avatar = true, short = false }: PersonLinkProps) {
  const { person } = useApp()
  const found = person(personId)
  if (found === undefined) {
    return (
      <Text size="sm" tone="secondary">
        {WORDS.person.unassigned}
      </Text>
    )
  }
  return (
    <Inline gap={2} align="center">
      {avatar ? <Avatar name={found.name} size="sm" /> : null}
      <HoverCard content={<PersonCard person={found} />}>
        <Link href={paths.person(found.id)} variant="standalone">
          {short ? (found.name.split(' ')[0] ?? found.name) : found.name}
        </Link>
      </HoverCard>
    </Inline>
  )
}

/** What a hover on an issue's key shows. */
function IssueCard({ issue }: { issue: Issue }) {
  const { person, project } = useApp()
  const assignee = person(issue.assigneeId)
  return (
    <Stack gap={2}>
      <Text size="sm" tone="secondary">
        {`${issue.id} · ${project(issue.projectId)?.name ?? ''}`}
      </Text>
      <Text>{issue.title}</Text>
      <Inline gap={2} wrap>
        <StatusBadge status={issue.status} />
        <PriorityBadge priority={issue.priority} />
      </Inline>
      <Text size="sm" tone="secondary">
        {assignee === undefined ? WORDS.person.unassigned : assignee.name}
      </Text>
    </Stack>
  )
}

/** An issue's key as a link to it, with a preview on hover and focus. */
export function IssueKeyLink({ issue, withTitle = false }: { issue: Issue; withTitle?: boolean }) {
  return (
    <HoverCard content={<IssueCard issue={issue} />}>
      <Link href={paths.issue(issue.id)} variant="standalone">
        {withTitle ? `${issue.id} ${issue.title}` : issue.id}
      </Link>
    </HoverCard>
  )
}

/** Copies an issue's address and says whether it worked. */
export function copyIssueLink(id: string): void {
  const address = `${window.location.origin}${paths.issue(id)}`
  navigator.clipboard.writeText(address).then(
    () => toast.success(WORDS.said.linkCopied),
    () => toast.danger(WORDS.said.linkNotCopied),
  )
}

/**
 * The commands for one issue or several, as Menu, ContextMenu and the board's cards list them.
 * Every command here is also on a visible control or in the palette.
 */
export function issueEntries(app: App, ui: Ui, ids: string[], withOpen?: () => void): MenuEntry[] {
  const { data, state, me } = app
  const cycles = data.cycles.filter((cycle) => phaseOf(cycle, data.today) !== 'past')
  const people: MenuLeafEntry[] = [
    {
      label: WORDS.issueMenu.noOne,
      onSelect: () => app.edit(ids, { assigneeId: null }, WORDS.said.unassigned(ids)),
    },
    {
      label: `${me.name} (${WORDS.person.you})`,
      onSelect: () => app.edit(ids, { assigneeId: me.id }, WORDS.said.assigned(ids, me.name)),
    },
    { kind: 'separator' },
    ...state.people
      .filter((person) => person.id !== me.id)
      .map((person) => ({
        label: person.name,
        onSelect: () =>
          app.edit(ids, { assigneeId: person.id }, WORDS.said.assigned(ids, person.name)),
      })),
  ]
  const single = ids.length === 1 ? ids[0] : undefined
  return [
    ...(withOpen === undefined
      ? []
      : [
          { label: WORDS.issueMenu.open, icon: 'forward', onSelect: withOpen } as const,
          { kind: 'separator' } as const,
        ]),
    {
      kind: 'submenu',
      label: WORDS.issueMenu.status,
      items: STATUSES.map((status) => ({
        label: STATUS_LABEL[status],
        onSelect: () => app.edit(ids, { status }, WORDS.said.status(ids, STATUS_LABEL[status])),
      })),
    },
    {
      kind: 'submenu',
      label: WORDS.issueMenu.priority,
      items: PRIORITIES.map((priority) => ({
        label: PRIORITY_LABEL[priority],
        onSelect: () =>
          app.edit(ids, { priority }, WORDS.said.priority(ids, PRIORITY_LABEL[priority])),
      })),
    },
    { kind: 'submenu', label: WORDS.issueMenu.assign, icon: 'user', items: people },
    {
      kind: 'submenu',
      label: WORDS.issueMenu.cycle,
      icon: 'time',
      items: [
        {
          label: WORDS.issueMenu.noCycle,
          onSelect: () => app.edit(ids, { cycleId: null }, WORDS.said.noCycle(ids)),
        },
        ...cycles.map((cycle) => ({
          label: `${cycle.name} (${WORDS.cycles.phase[phaseOf(cycle, data.today)]})`,
          onSelect: () => app.edit(ids, { cycleId: cycle.id }, WORDS.said.cycle(ids, cycle.name)),
        })),
      ],
    },
    { label: WORDS.issueMenu.addLabels, icon: 'tag', kbd: 'L', onSelect: () => ui.addLabels(ids) },
    { kind: 'separator' },
    ...(single === undefined
      ? []
      : [
          {
            label: WORDS.issueMenu.copyLink,
            icon: 'link',
            onSelect: () => copyIssueLink(single),
          } as const,
        ]),
    {
      label: WORDS.issueMenu.delete,
      icon: 'delete',
      tone: 'danger',
      onSelect: () => ui.confirmDelete(ids),
    },
  ]
}

/** A project's components as the tree a TreeSelect draws. */
export const componentTree = (components: Component[]): TreeItem[] =>
  components.map((component) =>
    component.children === undefined
      ? { id: component.id, label: component.name }
      : { id: component.id, label: component.name, children: componentTree(component.children) },
  )

/** Opens the issue list narrowed to the filters given, and to nothing else. */
export function showIssues(app: App, filters: Partial<Filters>): void {
  app.dispatch({ type: 'filters', filters: { ...NO_FILTERS, ...filters } })
  navigate(paths.issues)
}
