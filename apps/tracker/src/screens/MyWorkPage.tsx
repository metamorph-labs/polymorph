import {
  Button,
  Dashboard,
  DataTable,
  Inline,
  Link,
  List,
  Progress,
  Stack,
  Text,
  Timeline,
  type DataTableColumn,
  type StatProps,
  type TimelineEvent,
} from '@polymorph/react-ui'

import { addDays } from '../data/dates'
import { FIELD_LABEL } from '../data/labels'
import { PRIORITIES, type Issue } from '../data/types'
import { firstName, momentText } from '../format'
import { cycleIssues, daysLeft, phaseOf, progressOf } from '../logic/cycles'
import { isOpen, isOverdue } from '../logic/issues'
import { paths } from '../router'
import { DueBadge, IssueKeyLink, PriorityBadge, showIssues, StatusBadge } from '../shell/parts'
import { useUi } from '../shell/ui'
import { useApp, useLoaded } from '../state/store'
import { WORDS } from '../words'

const SHOWN = 8

/** The signed-in person's own work: what they carry, what is due, and what moved lately. */
export function MyWorkPage() {
  const app = useApp()
  const ui = useUi()
  const { data, state, me, person } = app
  const words = WORDS.myWork
  const loaded = useLoaded('my-work')
  const today = data.today

  const mine = state.issues.filter((issue) => issue.assigneeId === me.id)
  const open = mine
    .filter(isOpen)
    .toSorted(
      (a, b) =>
        PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) ||
        (a.due ?? '9').localeCompare(b.due ?? '9'),
    )
  const week = addDays(today, 7)
  const dueSoon = open.filter((issue) => issue.due !== null && issue.due <= week)
  const overdue = open.filter((issue) => isOverdue(issue, today))
  const review = open.filter((issue) => issue.status === 'in-review')
  const current = data.cycles.find((cycle) => phaseOf(cycle, today) === 'current')
  const scope = current === undefined ? [] : cycleIssues(state.issues, current.id)
  const progress = progressOf(scope)
  const myDone = scope.filter((issue) => issue.assigneeId === me.id && issue.status === 'done')
  const points = (list: Issue[]) => list.reduce((total, issue) => total + (issue.estimate ?? 0), 0)
  const reported = state.issues
    .filter((issue) => issue.reporterId === me.id && issue.assigneeId !== me.id && isOpen(issue))
    .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  const recent: TimelineEvent[] = state.issues
    .filter((issue) => issue.assigneeId === me.id || issue.reporterId === me.id)
    .flatMap((issue) => issue.activity.map((entry) => ({ issue, entry })))
    .filter(({ entry }) => entry.actorId !== me.id)
    .toSorted((a, b) => b.entry.at.localeCompare(a.entry.at))
    .slice(0, 6)
    .map(({ issue, entry }) => {
      const name = person(entry.actorId)?.name ?? WORDS.issue.activity.someone
      const what =
        entry.kind === 'created'
          ? WORDS.issue.activity.created(name)
          : entry.kind === 'commented'
            ? WORDS.issue.activity.commented(name)
            : WORDS.issue.activity.changed(name, FIELD_LABEL[entry.field].toLowerCase())
      return {
        title: words.activityLine(issue.id, what),
        time: momentText(entry.at, today),
        detail: issue.title,
        href: paths.issue(issue.id),
        ...(entry.kind === 'commented' ? { icon: 'comment' as const } : {}),
      }
    })

  const columns: DataTableColumn<Issue>[] = [
    {
      key: 'issue',
      header: words.columns.issue,
      cell: (issue) => <IssueKeyLink issue={issue} withTitle />,
    },
    {
      key: 'status',
      header: words.columns.status,
      cell: (issue) => <StatusBadge status={issue.status} />,
    },
    {
      key: 'priority',
      header: words.columns.priority,
      cell: (issue) => <PriorityBadge priority={issue.priority} />,
    },
    { key: 'due', header: words.columns.due, cell: (issue) => <DueBadge issue={issue} /> },
  ]

  return (
    <Dashboard
      title={words.title(firstName(me.name))}
      description={
        current === undefined
          ? words.noCycle
          : words.description(current.name, daysLeft(current, today))
      }
      actions={<Button icon="add" label={words.newIssue} onClick={() => ui.create('blank')} />}
      stats={(
        [
          {
            label: words.stats.open,
            value: String(open.length),
            numeric: true,
            icon: 'user',
            description: words.stats.openDetail(points(open)),
          },
          {
            label: words.stats.due,
            value: String(dueSoon.length),
            numeric: true,
            icon: 'calendar',
            description: words.stats.overdue(overdue.length),
          },
          {
            label: words.stats.review,
            value: String(review.length),
            numeric: true,
            icon: 'comment',
            description: words.stats.reviewDetail,
          },
          {
            label: words.stats.done,
            value: String(myDone.length),
            numeric: true,
            icon: 'confirm',
            description: words.stats.doneDetail(points(myDone)),
          },
        ] satisfies StatProps[]
      ).map((stat) => ({ ...stat, loading: !loaded, loadingLabel: words.stats.loading }))}
      primary={
        <>
          <Dashboard.Panel title={words.mine}>
            <Stack gap={4}>
              <DataTable
                label={words.mineTable}
                columns={columns}
                data={open.slice(0, SHOWN)}
                loading={!loaded}
                getRowId={(issue) => issue.id}
                getRowName={(issue) => `${issue.id} ${issue.title}`}
                emptyState={{
                  icon: 'inbox',
                  title: words.mineEmptyTitle,
                  description: words.mineEmptyBody,
                  action: (
                    <Button
                      variant="soft"
                      label={words.mineEmptyAction}
                      onClick={() =>
                        showIssues(app, { status: 'backlog', assigneeId: 'unassigned' })
                      }
                    />
                  ),
                }}
              />
              {open.length === 0 ? null : (
                <Inline gap={3} justify="between" align="center" wrap>
                  <Text size="sm" tone="secondary">
                    {open.length > SHOWN ? words.more(open.length - SHOWN) : ''}
                  </Text>
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    trailingIcon="forward"
                    label={words.seeAll}
                    onClick={() => showIssues(app, { status: 'open', assigneeId: 'me' })}
                  />
                </Inline>
              )}
            </Stack>
          </Dashboard.Panel>
          <Dashboard.Panel title={words.activity}>
            {recent.length === 0 ? (
              <Text tone="secondary">{words.activityEmpty}</Text>
            ) : (
              <Timeline label={words.activity} events={recent} />
            )}
          </Dashboard.Panel>
        </>
      }
      secondary={
        <>
          {current === undefined ? null : (
            <Dashboard.Panel title={words.cycle}>
              <Stack gap={3}>
                <Text>{current.name}</Text>
                <Progress label={WORDS.cycles.progress(current.name)} value={progress.percent} />
                <Text size="sm" tone="secondary">
                  {words.cycleProgress(progress.done, progress.total)}
                </Text>
                <Link href={paths.cycle(current.id)} variant="standalone">
                  {words.cycleLink}
                </Link>
              </Stack>
            </Dashboard.Panel>
          )}
          <Dashboard.Panel title={words.reported}>
            {reported.length === 0 ? (
              <Text tone="secondary">{words.reportedEmpty}</Text>
            ) : (
              <List label={words.reported}>
                {reported.slice(0, 5).map((issue) => (
                  <List.Item
                    key={issue.id}
                    title={issue.title}
                    description={`${issue.id} · ${person(issue.assigneeId)?.name ?? WORDS.person.unassigned}`}
                    href={paths.issue(issue.id)}
                    trailing={<StatusBadge status={issue.status} />}
                  />
                ))}
              </List>
            )}
          </Dashboard.Panel>
        </>
      }
    />
  )
}
