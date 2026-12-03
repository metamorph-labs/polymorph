import {
  Badge,
  Button,
  DataTable,
  DescriptionList,
  Heading,
  Inline,
  LineChart,
  List,
  MasterDetailPage,
  Progress,
  Stack,
  Text,
  type DataTableColumn,
} from '@polymorph/react-ui'

import type { Cycle, Issue } from '../data/types'
import { daySpan } from '../format'
import { burnUp, cycleIssues, daysLeft, phaseOf, progressOf } from '../logic/cycles'
import { isOpen } from '../logic/issues'
import { navigate, paths } from '../router'
import { IssueKeyLink, PersonLink, showIssues, StatusBadge } from '../shell/parts'
import { useApp, useLoaded } from '../state/store'
import { WORDS } from '../words'

export interface CyclesPageProps {
  cycleId: string | null
}

/** Every cycle beside the one that is open: its dates, its pace and its issues. */
export function CyclesPage({ cycleId }: CyclesPageProps) {
  const app = useApp()
  const { data, state } = app
  const words = WORDS.cycles
  const today = data.today
  const current = data.cycles.find((cycle) => phaseOf(cycle, today) === 'current')
  const chosen = app.cycle(cycleId)

  return (
    <MasterDetailPage
      title={words.title}
      description={words.description}
      listLabel={words.list}
      defaultRatio={0.4}
      backLabel={words.back}
      onBack={() => navigate(paths.cycles)}
      emptyState={
        cycleId !== null && chosen === undefined
          ? { icon: 'warning', title: words.notFound }
          : {
              icon: 'time',
              title: words.emptyTitle,
              description: words.emptyBody,
              action:
                current === undefined ? undefined : (
                  <Button
                    label={words.openCurrent(current.name)}
                    onClick={() => navigate(paths.cycle(current.id))}
                  />
                ),
            }
      }
      list={
        <List label={words.list}>
          {data.cycles.toReversed().map((cycle) => {
            const progress = progressOf(cycleIssues(state.issues, cycle.id))
            const phase = phaseOf(cycle, today)
            return (
              <List.Item
                key={cycle.id}
                title={cycle.name}
                description={`${daySpan(cycle.start, cycle.end, today)} · ${words.summary(progress.done, progress.total)}`}
                trailing={
                  phase === 'past' ? undefined : (
                    <Badge tone={phase === 'current' ? 'accent' : 'neutral'}>
                      {words.phase[phase]}
                    </Badge>
                  )
                }
                current={cycle.id === cycleId}
                href={paths.cycle(cycle.id)}
              />
            )
          })}
        </List>
      }
      detail={chosen === undefined ? undefined : <CycleDetail key={chosen.id} cycle={chosen} />}
    />
  )
}

function CycleDetail({ cycle }: { cycle: Cycle }) {
  const app = useApp()
  const { data, state } = app
  const words = WORDS.cycles
  const today = data.today
  const loaded = useLoaded(`cycle:${cycle.id}`)
  const scope = cycleIssues(state.issues, cycle.id)
  const progress = progressOf(scope)
  const phase = phaseOf(cycle, today)
  const unfinished = scope.filter(isOpen)
  const next = data.cycles.find((other) => other.number === cycle.number + 1)
  const following =
    phase === 'next'
      ? undefined
      : (data.cycles.find((other) => phaseOf(other, today) === 'next') ?? next)

  const columns: DataTableColumn<Issue>[] = [
    {
      key: 'issue',
      width: 'fill',
      header: words.columns.issue,
      cell: (issue) => <IssueKeyLink issue={issue} withTitle />,
    },
    {
      key: 'status',
      header: words.columns.status,
      cell: (issue) => <StatusBadge status={issue.status} />,
    },
    {
      key: 'assignee',
      hideOrder: 1,
      header: words.columns.assignee,
      cell: (issue) => <PersonLink personId={issue.assigneeId} />,
    },
    {
      key: 'points',
      hideOrder: 2,
      header: words.columns.points,
      numeric: true,
      cell: (issue) => (issue.estimate === null ? '' : String(issue.estimate)),
    },
  ]

  return (
    <Stack gap={6}>
      <Stack gap={3}>
        <Inline gap={3} align="center" wrap>
          <Heading level={2}>{cycle.name}</Heading>
          <Badge tone={phase === 'current' ? 'accent' : 'neutral'}>{words.phase[phase]}</Badge>
        </Inline>
        <Progress label={words.progress(cycle.name)} value={progress.percent} />
      </Stack>
      <DescriptionList
        orientation="horizontal"
        items={[
          { term: words.facts.dates, detail: daySpan(cycle.start, cycle.end, today) },
          {
            term: words.facts.scope,
            detail: words.facts.scopeValue(progress.total, progress.points),
          },
          {
            term: words.facts.done,
            detail: words.facts.doneValue(progress.done, progress.donePoints),
          },
          {
            term: words.facts.left,
            detail:
              phase === 'past'
                ? words.facts.ended
                : phase === 'next'
                  ? words.facts.starts
                  : words.facts.leftValue(daysLeft(cycle, today)),
          },
        ]}
      />
      {phase === 'next' || scope.length === 0 ? null : (
        <Stack gap={3} as="section">
          <Heading level={3}>{words.burn}</Heading>
          <LineChart
            label={words.burn}
            size="sm"
            loading={!loaded}
            data={burnUp(cycle, scope, today).map((point) => ({
              day: point.day,
              done: point.done,
              ideal: point.ideal,
            }))}
            series={[
              { key: 'done', label: words.burnDone },
              { key: 'ideal', label: words.burnIdeal },
            ]}
            x={{ key: 'day', scale: 'time', label: words.day }}
            y={{ label: words.burnAxis }}
          />
        </Stack>
      )}
      <Stack gap={3} as="section">
        <Inline gap={3} align="center" justify="between" wrap>
          <Heading level={3}>{words.issues}</Heading>
          <Inline gap={2} wrap>
            {following !== undefined && unfinished.length > 0 ? (
              <Button
                variant="soft"
                size="sm"
                icon="forward"
                label={words.moveOpen(following.name)}
                onClick={() =>
                  app.edit(
                    unfinished.map((issue) => issue.id),
                    { cycleId: following.id },
                    words.moved(unfinished.length, following.name),
                  )
                }
              />
            ) : null}
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              trailingIcon="forward"
              label={words.openInIssues}
              onClick={() => showIssues(app, { cycleId: cycle.id })}
            />
          </Inline>
        </Inline>
        <DataTable
          label={words.table(cycle.name)}
          columns={columns}
          data={scope.toSorted(
            (a, b) => a.status.localeCompare(b.status) || a.id.localeCompare(b.id),
          )}
          loading={!loaded}
          getRowId={(issue) => issue.id}
          getRowName={(issue) => `${issue.id} ${issue.title}`}
          emptyState={{
            icon: 'time',
            title: words.noIssuesTitle,
            description: words.noIssuesBody,
          }}
        />
      </Stack>
      {phase === 'current' ? null : (
        <Text size="sm" tone="secondary">
          {words.phase[phase]}
        </Text>
      )}
    </Stack>
  )
}
