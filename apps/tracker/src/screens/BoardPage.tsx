import { useState } from 'react'

import {
  Avatar,
  Badge,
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
} from '@polymorph/react-ui'

import { STATUS_LABEL } from '../data/labels'
import { OPEN_STATUSES, PRIORITIES, type Issue, type Status } from '../data/types'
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
 * One project's open work in a column for each status. A card moves from its menu, from the
 * context menu, or with the status shortcut while focus is on it.
 */
export function BoardPage({ projectId }: BoardPageProps) {
  const app = useApp()
  const ui = useUi()
  const { data, state, me, person } = app
  const words = WORDS.board
  const loaded = useLoaded('board')
  const [showDone, setShowDone] = useState(false)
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

  const column = (status: Status, list: Issue[]) => (
    <Stack key={status} gap={3} as="section">
      <Inline gap={2} align="center" justify="between">
        <Inline gap={2} align="center">
          <Heading level={2} size="md">
            {STATUS_LABEL[status]}
          </Heading>
          <Badge variant="outline">{String(list.length)}</Badge>
        </Inline>
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          iconOnly
          icon="add"
          label={words.addTo(STATUS_LABEL[status])}
          onClick={() => ui.create('blank', { projectId: project.id, status })}
        />
      </Inline>
      {list.length === 0 ? (
        <Text size="sm" tone="secondary">
          {words.empty}
        </Text>
      ) : (
        list.slice(0, COLUMN_LIMIT).map(card)
      )}
      {list.length > COLUMN_LIMIT ? (
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          trailingIcon="forward"
          label={words.more(list.length - COLUMN_LIMIT)}
          onClick={() => showIssues(app, { projectId: project.id, status })}
        />
      ) : null}
    </Stack>
  )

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
          <Grid columns={4} gap={5} align="start">
            {OPEN_STATUSES.map((status) => column(status, inStatus(status)))}
          </Grid>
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
