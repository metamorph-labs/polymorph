import {
  Avatar,
  BarChart,
  Button,
  Dashboard,
  DescriptionList,
  DonutChart,
  EmptyState,
  Link,
  Text,
  Timeline,
  type StatProps,
} from '@polymorph/react-ui'

import { FIELD_LABEL, STATUS_LABEL } from '../data/labels'
import type { Component, Issue } from '../data/types'
import { longDay, momentText, shortDay } from '../format'
import { isOpen, isOverdue } from '../logic/issues'
import { completedIn, medianLeadDays, statusShares, weeklyFlow, workload } from '../logic/stats'
import { paths } from '../router'
import { PersonLink, showIssues } from '../shell/parts'
import { useUi } from '../shell/ui'
import { useApp, useLoaded } from '../state/store'
import { WORDS } from '../words'
import { NotFound } from './NotFound'

const under = (component: Component): string[] => [
  component.id,
  ...(component.children ?? []).flatMap(under),
]

export interface ProjectPageProps {
  projectId: string
}

/** One project's numbers: what is open, how fast work finishes, and who is carrying it. */
export function ProjectPage({ projectId }: ProjectPageProps) {
  const app = useApp()
  const ui = useUi()
  const { data, state, person } = app
  const words = WORDS.project
  const project = app.project(projectId)
  const loaded = useLoaded(`project:${projectId}`)
  const today = data.today

  if (project === undefined) {
    return (
      <NotFound
        title={words.notFoundTitle}
        body={words.notFoundBody}
        action={{ href: paths.projects, label: words.notFoundAction }}
      />
    )
  }

  const issues = state.issues.filter((issue) => issue.projectId === project.id)
  const open = issues.filter(isOpen)
  const points = open.reduce((total, issue) => total + (issue.estimate ?? 0), 0)
  const [doneNow, doneBefore] = completedIn(issues, today, 30)
  const lead = medianLeadDays(issues, today, 90)
  const overdue = open.filter((issue) => isOverdue(issue, today)).length
  const shares = statusShares(open)
  const members = state.people.filter((entry) => project.memberIds.includes(entry.id))
  const load = workload(issues, members, today).filter((entry) => entry.open > 0)
  const byComponent = [
    ...project.components.map((component) => {
      const ids = under(component)
      return {
        component: component.name,
        open: open.filter((issue) => issue.componentId !== null && ids.includes(issue.componentId))
          .length,
      }
    }),
    {
      component: words.noComponent,
      open: open.filter((issue) => issue.componentId === null).length,
    },
  ].filter((row) => row.open > 0)

  const recent = issues
    .flatMap((issue: Issue) => issue.activity.map((entry) => ({ issue, entry })))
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
        title: WORDS.myWork.activityLine(issue.id, what),
        time: momentText(entry.at, today),
        detail: issue.title,
        href: paths.issue(issue.id),
      }
    })

  const about = (
    <Dashboard.Panel title={words.about}>
      <DescriptionList
        items={[
          { term: words.key, detail: project.key },
          { term: words.leadTerm, detail: <PersonLink personId={project.leadId} /> },
          { term: words.started, detail: longDay(project.startedOn) },
          {
            term: words.people,
            detail: (
              <Avatar.Group label={WORDS.projects.members(project.name)} max={6}>
                {members.map((entry) => (
                  <Avatar key={entry.id} name={entry.name} size="sm" />
                ))}
              </Avatar.Group>
            ),
          },
        ]}
      />
    </Dashboard.Panel>
  )

  if (issues.length === 0) {
    return (
      <Dashboard
        title={project.name}
        description={project.summary}
        primary={
          <Dashboard.Panel>
            <EmptyState
              icon="folder"
              title={words.emptyTitle}
              description={words.emptyBody}
              action={
                <Button
                  label={words.emptyAction}
                  onClick={() => ui.create('blank', { projectId: project.id })}
                />
              }
            />
          </Dashboard.Panel>
        }
        secondary={about}
      />
    )
  }

  return (
    <Dashboard
      title={project.name}
      description={project.summary}
      actions={
        <>
          <Link href={paths.board(project.id)} variant="button" buttonVariant="outline">
            {words.board}
          </Link>
          <Button
            variant="soft"
            trailingIcon="forward"
            label={words.issues}
            onClick={() => showIssues(app, { projectId: project.id })}
          />
        </>
      }
      stats={(
        [
          {
            label: words.stats.open,
            value: String(open.length),
            numeric: true,
            icon: 'inbox',
            description: words.stats.openDetail(points),
          },
          {
            label: words.stats.done,
            value: String(doneNow),
            numeric: true,
            icon: 'confirm',
            description: words.stats.doneDelta(doneBefore),
          },
          {
            label: words.stats.lead,
            value: lead === null ? words.stats.leadNone : words.stats.leadValue(lead),
            icon: 'time',
            description: words.stats.leadDetail,
          },
          {
            label: words.stats.overdue,
            value: String(overdue),
            numeric: true,
            icon: 'warning',
            description: words.stats.overdueDetail,
          },
        ] satisfies StatProps[]
      ).map((stat) => ({ ...stat, loading: !loaded, loadingLabel: words.stats.loading }))}
      primary={
        <>
          <Dashboard.Panel title={words.flow}>
            <BarChart
              label={words.flow}
              loading={!loaded}
              data={weeklyFlow(issues, today, 12).map((week) => ({
                week: shortDay(week.week, today),
                created: week.created,
                completed: week.completed,
              }))}
              series={[
                { key: 'created', label: words.flowCreated },
                { key: 'completed', label: words.flowCompleted },
              ]}
              x={{ key: 'week', label: words.week }}
              y={{ label: words.flowAxis }}
            />
          </Dashboard.Panel>
          {byComponent.length === 0 ? null : (
            <Dashboard.Panel title={words.components}>
              <BarChart
                label={words.components}
                orientation="horizontal"
                size="sm"
                loading={!loaded}
                data={byComponent}
                series={[{ key: 'open', label: words.componentsSeries }]}
                x={{ key: 'component', label: words.component }}
                y={{ label: words.componentsSeries }}
              />
            </Dashboard.Panel>
          )}
          <Dashboard.Panel title={words.recent}>
            {recent.length === 0 ? (
              <Text tone="secondary">{words.recentEmpty}</Text>
            ) : (
              <Timeline label={words.recentLabel(project.name)} events={recent} />
            )}
          </Dashboard.Panel>
        </>
      }
      secondary={
        <>
          {shares.length === 0 ? null : (
            <Dashboard.Panel title={words.status}>
              <DonutChart
                label={words.status}
                size="sm"
                loading={!loaded}
                segments={shares.map((share) => ({
                  key: share.status,
                  label: STATUS_LABEL[share.status],
                  value: share.count,
                }))}
                center={{ value: String(open.length), label: words.statusCentre }}
              />
            </Dashboard.Panel>
          )}
          {load.length === 0 ? null : (
            <Dashboard.Panel title={words.load}>
              <BarChart
                label={words.load}
                orientation="horizontal"
                size="sm"
                loading={!loaded}
                data={load.map((entry) => ({ person: entry.person.name, points: entry.points }))}
                series={[{ key: 'points', label: words.loadSeries }]}
                x={{ key: 'person', label: words.person }}
                y={{ label: words.loadSeries }}
              />
            </Dashboard.Panel>
          )}
          {about}
        </>
      }
    />
  )
}
