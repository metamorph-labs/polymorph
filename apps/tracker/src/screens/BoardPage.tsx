import { useState } from 'react'

import {
  Avatar,
  Badge,
  Board,
  Button,
  Card,
  ContextMenu,
  Grid,
  Heading,
  Inline,
  Link,
  ListPage,
  Menu,
  Select,
  Skeleton,
  Stack,
  Switch,
  Text,
  type BoardColumn,
  type BoardItem,
  type BoardMove,
} from '@polymorph/react-ui'

import { PRIORITY_LABEL, STATUS_LABEL } from '../data/labels'
import { OPEN_STATUSES, PRIORITIES, type Issue, type Status } from '../data/types'
import { dueText } from '../format'
import { isOpen } from '../logic/issues'
import { navigate, paths } from '../router'
import { DueBadge, issueEntries, PriorityBadge, showIssues } from '../shell/parts'
import { useUi } from '../shell/ui'
import { useApp, useLoaded } from '../state/store'
import { WORDS } from '../words'
import { NotFound } from './NotFound'

/** How many cards a column draws before it points at the list. */
const COLUMN_LIMIT = 10

export interface BoardPageProps {
  projectId: string | null
}

/**
 * One project's open work in a column for each status. A card moves to another column by a drag
 * of its handle, by the keys on its handle, from its menu, or with the status shortcut while focus
 * is in it. A column keeps its cards in order of priority until a person puts them in another
 * order, which lasts while the page is open.
 */
export function BoardPage({ projectId }: BoardPageProps) {
  const app = useApp()
  const ui = useUi()
  const { data, state, me, person } = app
  const words = WORDS.board
  const loaded = useLoaded('board')
  const [showDone, setShowDone] = useState(false)
  // The order a person gave each column's cards by moving them; the issues hold no order.
  const [ranked, setRanked] = useState<Readonly<Record<string, readonly string[]>>>({})
  const fallback =
    data.projects.find((project) => project.memberIds.includes(me.id)) ?? data.projects[0]
  const project = projectId === null ? fallback : app.project(projectId)

  if (project === undefined) {
    return (
      <NotFound
        title={words.notFoundTitle}
        body={words.notFoundBody}
        action={{ href: paths.board(), label: WORDS.nav.board }}
      />
    )
  }

  const issues = state.issues.filter((issue) => issue.projectId === project.id)
  const inStatus = (status: Status) =>
    issues
      .filter((issue) => issue.status === status)
      .toSorted(
        (a, b) =>
          PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) ||
          b.updatedAt.localeCompare(a.updatedAt),
      )
  const done = issues
    .filter((issue) => issue.status === 'done')
    .toSorted((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))

  const card = (issue: Issue) => {
    const assignee = person(issue.assigneeId)
    return (
      <ContextMenu key={issue.id} entries={issueEntries(app, ui, [issue.id])}>
        <Card as="article" size="sm">
          <Stack gap={3}>
            <Inline gap={2} align="center" justify="between">
              <Text size="sm" tone="secondary">
                {issue.id}
              </Text>
              <Menu
                align="end"
                trigger={
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    iconOnly
                    icon="overflow"
                    label={words.actionsFor(issue.id)}
                  />
                }
                items={issueEntries(app, ui, [issue.id], () => navigate(paths.issue(issue.id)))}
              />
            </Inline>
            <Link href={paths.issue(issue.id)} variant="standalone">
              {issue.title}
            </Link>
            <Inline gap={2} align="center" justify="between" wrap>
              <Inline gap={2} align="center" wrap>
                <PriorityBadge priority={issue.priority} />
                <DueBadge issue={issue} />
              </Inline>
              {assignee === undefined ? null : <Avatar name={assignee.name} size="sm" />}
            </Inline>
          </Stack>
        </Card>
      </ContextMenu>
    )
  }

  /** A card on the board: the facts a person reads at a glance, and the issue's menu. */
  const boardItem = (issue: Issue): BoardItem => {
    const assignee = person(issue.assigneeId)
    return {
      id: issue.id,
      title: issue.title,
      description: words.facts(
        PRIORITY_LABEL[issue.priority],
        issue.due === null ? null : dueText(issue.due, data.today, isOpen(issue)),
      ),
      meta: issue.id,
      ...(assignee === undefined ? {} : { leading: <Avatar name={assignee.name} size="sm" /> }),
      trailing: (
        <Menu
          align="end"
          trigger={
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              iconOnly
              icon="overflow"
              label={words.actionsFor(issue.id)}
            />
          }
          items={issueEntries(app, ui, [issue.id], () => navigate(paths.issue(issue.id)))}
        />
      ),
    }
  }

  // Each column's cards: the ones a person ordered first, in that order, then the rest by
  // priority.
  const shown = (status: Status) => inStatus(status).slice(0, COLUMN_LIMIT)
  const columns: BoardColumn[] = OPEN_STATUSES.map((status) => ({
    id: status,
    title: STATUS_LABEL[status],
    items: shown(status).map(boardItem),
    trailing: (
      <Button
        variant="ghost"
        tone="neutral"
        size="sm"
        iconOnly
        icon="add"
        label={words.addTo(STATUS_LABEL[status])}
        onClick={() => ui.create('blank', { projectId: project.id, status })}
      />
    ),
  }))
  const value = Object.fromEntries(
    OPEN_STATUSES.map((status) => {
      const ids = shown(status).map((issue) => issue.id)
      const kept = (ranked[status] ?? []).filter((id) => ids.includes(id))
      return [status, [...kept, ...ids.filter((id) => !kept.includes(id))]]
    }),
  )
  const moved = (next: Record<string, string[]>, move: BoardMove) => {
    setRanked(next)
    const status = OPEN_STATUSES.find((entry) => entry === move.to.column)
    if (status === undefined || move.from.column === move.to.column) return
    app.edit([move.id], { status }, WORDS.said.status([move.id], STATUS_LABEL[status]))
  }
  const overflowing = OPEN_STATUSES.filter((status) => inStatus(status).length > COLUMN_LIMIT)

  return (
    <ListPage
      title={`${project.name}: ${words.title}`}
      description={words.description}
      body="bare"
      empty={issues.length === 0}
      emptyState={{
        icon: 'table',
        title: words.emptyTitle,
        description: words.emptyBody,
        action: (
          <Button
            label={words.emptyAction}
            onClick={() => ui.create('blank', { projectId: project.id })}
          />
        ),
      }}
      filters={
        <Inline gap={5} align="center" wrap>
          <Select
            size="sm"
            aria-label={words.project}
            options={data.projects.map((entry) => ({ value: entry.id, label: entry.name }))}
            value={project.id}
            onChange={(next) => (next === null ? undefined : navigate(paths.board(next)))}
          />
          <Switch label={words.showDone} checked={showDone} onCheckedChange={setShowDone} />
        </Inline>
      }
    >
      {loaded ? (
        <Stack gap={7}>
          <Stack gap={3}>
            <Board
              label={words.label(project.name)}
              columns={columns}
              value={value}
              onChange={moved}
            />
            {overflowing.length === 0 ? null : (
              <Inline gap={2} wrap>
                {overflowing.map((status) => (
                  <Button
                    key={status}
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    trailingIcon="forward"
                    label={words.more(STATUS_LABEL[status], inStatus(status).length - COLUMN_LIMIT)}
                    onClick={() => showIssues(app, { projectId: project.id, status })}
                  />
                ))}
              </Inline>
            )}
          </Stack>
          {showDone ? (
            <Stack gap={3} as="section">
              <Inline gap={2} align="center">
                <Heading level={2} size="md">
                  {words.finished}
                </Heading>
                <Badge variant="outline">{String(done.length)}</Badge>
              </Inline>
              <Grid columns={4} gap={5} align="start">
                {done.slice(0, 8).map(card)}
              </Grid>
              {done.length > 8 ? (
                <Inline>
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    trailingIcon="forward"
                    label={words.moreDone(done.length - 8)}
                    onClick={() => showIssues(app, { projectId: project.id, status: 'done' })}
                  />
                </Inline>
              ) : null}
            </Stack>
          ) : null}
        </Stack>
      ) : (
        <BoardSkeleton />
      )}
    </ListPage>
  )
}

function BoardSkeleton() {
  return (
    <Grid columns={4} gap={5} align="start">
      {OPEN_STATUSES.map((status) => (
        <Stack key={status} gap={3}>
          <Heading level={2} size="md">
            {STATUS_LABEL[status]}
          </Heading>
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </Stack>
      ))}
    </Grid>
  )
}

function CardSkeleton() {
  return (
    <Card size="sm">
      <Stack gap={3}>
        <SkeletonLine width="quarter" />
        <SkeletonLine width="full" />
        <SkeletonLine width="half" />
      </Stack>
    </Card>
  )
}

function SkeletonLine({ width }: { width: 'quarter' | 'half' | 'full' }) {
  return <Skeleton shape="text" width={width} />
}
