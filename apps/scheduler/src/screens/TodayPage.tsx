import { useState } from 'react'

import {
  Alert,
  Avatar,
  Button,
  Card,
  Dashboard,
  EmptyState,
  Grid,
  Inline,
  Link,
  List,
  Progress,
  SegmentedControl,
  Select,
  Skeleton,
  Stack,
  Text,
  Tour,
  type StatProps,
  type TourStep,
} from '@polymorph/react-ui'

import type { Appointment } from '../data/types'
import { durationText, firstName } from '../format'
import {
  byTime,
  dayByRoom,
  dayByStaff,
  holdsTime,
  hoursOn,
  lateBy,
  publishedShifts,
  visitsOn,
  type DayColumn,
} from '../logic/schedule'
import { clockChangeOn, daysBetween } from '../logic/time'
import { paths } from '../router'
import { patientName, StatusBadge } from '../shell/parts'
import { useUi } from '../shell/ui'
import { useApp, useLoaded } from '../state/store'
import { WORDS } from '../words'

type GroupBy = 'staff' | 'room'

/** One practitioner's or one room's day: who is on, how far through they are, and each visit. */
function ColumnCard({ column, clinicId }: { column: DayColumn; clinicId: string }) {
  const app = useApp()
  const ui = useUi()
  const { format, now, today, can } = app
  const words = WORDS.today
  const room = app.roomName(clinicId, column.roomId)
  const byRoom = column.shift === null
  const title = byRoom ? room : (column.staff?.name ?? WORDS.common.unknownPerson)
  const detail = byRoom
    ? (column.staff?.name ?? words.roomEmpty)
    : [
        column.staff?.title,
        column.roomId === null ? null : room,
        column.shift === null
          ? null
          : words.shift(format.span(column.shift.start, column.shift.end - column.shift.start)),
      ]
        .filter(Boolean)
        .join(' · ')

  return (
    <Card as="section" title={title} headingLevel={3}>
      <Stack gap={4}>
        <Inline gap={3} align="center" wrap={false}>
          {column.staff === null ? null : (
            <Avatar name={column.staff.name.replace('Dr ', '')} size="md" />
          )}
          <Text size="sm" tone="secondary">
            {detail}
          </Text>
        </Inline>
        {column.held === 0 ? null : (
          <Stack gap={2}>
            <Progress
              size="sm"
              value={Math.round((column.done / column.held) * 100)}
              label={words.columnProgress(title)}
            />
            <Text size="sm" tone="secondary">
              {words.column(column.done, column.held)}
            </Text>
          </Stack>
        )}
        <List label={byRoom ? words.roomList(title) : words.visitList(title)}>
          {column.items.map((item) => {
            if (item.kind === 'gap') {
              const bookable =
                can.desk && column.staff !== null && !byRoom && item.end > now.minute + 5
              const start = Math.max(item.start, Math.ceil(now.minute / 5) * 5)
              return (
                <List.Item
                  key={`gap-${item.start}`}
                  title={words.free}
                  description={words.freeDetail(
                    format.span(item.start, item.end - item.start),
                    durationText(item.end - item.start),
                  )}
                  trailing={
                    bookable && column.staff !== null ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        tone="accent"
                        label={words.bookGap}
                        onClick={() =>
                          ui.book({
                            clinicId,
                            staffId: column.staff?.id ?? 'any',
                            day: today,
                            own: true,
                            ownStart: start,
                          })
                        }
                      />
                    ) : undefined
                  }
                />
              )
            }
            const visit = item.appointment
            return (
              <List.Item
                key={visit.id}
                title={words.visit(
                  format.time(visit.start),
                  patientName(app.patient(visit.patientId)),
                )}
                description={words.visitDetail(
                  app.service(visit.serviceId)?.name ?? WORDS.common.unknownService,
                  durationText(visit.minutes),
                )}
                trailing={<StatusBadge status={visit.status} late={lateBy(visit, now)} />}
                onSelect={() => ui.openVisit(visit.id)}
              />
            )
          })}
        </List>
      </Stack>
    </Card>
  )
}

function ColumnSkeleton() {
  return (
    <Card>
      <Stack gap={4}>
        <Skeleton width="half" textStep="lg" />
        <Skeleton width="threeQuarters" />
        <Skeleton shape="rect" size={9} />
        <Skeleton shape="rect" size={9} />
      </Stack>
    </Card>
  )
}

/**
 * The day at one clinic: its numbers, each practitioner's or room's visits with the free time
 * between them, who is due next, and who is waiting for a time. A practitioner sees their own day.
 */
export function TodayPage() {
  const app = useApp()
  const ui = useUi()
  const { state, dispatch, me, can, format, now, today, world, run } = app
  const words = WORDS.today
  const ready = useLoaded('today')
  const [groupBy, setGroupBy] = useState<GroupBy>('staff')
  const practitioner = me.role === 'practitioner'
  const clinic = app.clinic(app.clinicId)
  const clinicId = app.clinicId
  const open = clinic !== undefined && hoursOn(clinic, today) !== null

  // A practitioner's day is their own shifts, at whichever clinics they are.
  const ownClinics = publishedShifts(state.shifts)
    .filter((shift) => shift.staffId === me.id && shift.day === today && shift.kind === 'shift')
    .map((shift) => shift.clinicId)
  const columns: { clinicId: string; column: DayColumn }[] = practitioner
    ? ownClinics.flatMap((id) =>
        dayByStaff(world, id, today)
          .filter((column) => column.key === me.id)
          .map((column) => ({ clinicId: id, column })),
      )
    : (groupBy === 'staff'
        ? dayByStaff(world, clinicId, today)
        : dayByRoom(world, clinicId, today)
      ).map((column) => ({ clinicId, column }))

  const visits: Appointment[] = practitioner
    ? state.appointments
        .filter((entry) => entry.day === today && entry.staffId === me.id)
        .sort(byTime)
    : visitsOn(state.appointments, today, clinicId)
  const held = visits.filter(holdsTime)
  const count = (status: Appointment['status']) =>
    held.filter((entry) => entry.status === status).length
  const lateNow = held.filter((entry) => lateBy(entry, now) >= 5).length
  const staffColumns = practitioner
    ? columns.map((entry) => entry.column)
    : dayByStaff(world, clinicId, today)
  const freeMinutes = staffColumns
    .flatMap((column) => column.items)
    .reduce(
      (sum, item) =>
        item.kind === 'gap' ? sum + Math.max(0, item.end - Math.max(item.start, now.minute)) : sum,
      0,
    )
  const done = count('completed') + count('no-show')

  const stats: StatProps[] = [
    {
      label: words.stats.booked,
      value: String(held.length),
      numeric: true,
      icon: 'calendar',
      description: words.stats.bookedHelp(count('booked')),
    },
    {
      label: words.stats.waiting,
      value: String(count('arrived')),
      numeric: true,
      icon: 'user',
      description: words.stats.waitingHelp,
    },
    {
      label: words.stats.missed,
      value: String(count('no-show')),
      numeric: true,
      icon: 'denied',
      description: words.stats.missedHelp(lateNow),
    },
    {
      label: words.stats.free,
      value: durationText(freeMinutes),
      icon: 'time',
      description: words.stats.freeHelp,
    },
  ].map((stat) => ({ ...stat, loading: !ready, loadingLabel: words.stats.loading }) as StatProps)

  const due = held
    .filter((entry) => entry.status === 'booked' && entry.start >= now.minute - 45)
    .slice(0, 6)
  const next = held.find((entry) => entry.status === 'arrived') ?? due[0]
  const change = clockChangeOn(today)
  const part = now.minute < 720 ? 'morning' : now.minute < 1020 ? 'afternoon' : 'evening'

  const toured = state.prefs.toured.includes(me.id)
  const steps: TourStep[] = [
    { id: 'welcome', ...WORDS.tour.steps.welcome },
    { id: 'day', target: 'day', side: 'top' as const, ...WORDS.tour.steps.day },
    ...(can.desk
      ? [
          {
            id: 'arrivals',
            target: 'arrivals',
            side: 'left' as const,
            ...WORDS.tour.steps.arrivals,
          },
          { id: 'book', target: 'book', ...WORDS.tour.steps.book },
        ]
      : []),
    { id: 'help', target: 'help', ...WORDS.tour.steps.help },
  ]

  const checkIn = (visit: Appointment) =>
    run({
      type: 'status',
      id: visit.id,
      status: 'arrived',
      event: app.event('arrived'),
      label: WORDS.visit.said.arrived(patientName(app.patient(visit.patientId))),
    })

  return (
    <>
      <Dashboard
        title={words.greeting(part, firstName(me.name))}
        description={
          practitioner
            ? words.yourDescription(format.longDay(today))
            : words.description(format.longDay(today), clinic?.name ?? WORDS.common.clinic)
        }
        actions={
          practitioner ? undefined : (
            <Select
              aria-label={words.clinic}
              options={state.clinics.map((entry) => ({ value: entry.id, label: entry.name }))}
              value={clinicId}
              onChange={(value) =>
                value === null ? undefined : dispatch({ type: 'pref', prefs: { clinicId: value } })
              }
            />
          )
        }
        stats={stats}
        primary={
          <Tour.Target name="day">
            <Dashboard.Panel title={practitioner ? words.yourDay : words.dayTitle}>
              <Stack gap={5}>
                {change === null ? null : (
                  <Alert tone="info" title={words.clockTitle(change.kind)}>
                    {words.clockBody(change.kind, format.time(change.at), durationText(change.by))}
                  </Alert>
                )}
                {practitioner ? null : (
                  <Inline>
                    <SegmentedControl
                      size="sm"
                      label={words.groupBy}
                      options={[
                        { value: 'staff', label: words.byStaff },
                        { value: 'room', label: words.byRoom },
                      ]}
                      value={groupBy}
                      onChange={(value) => setGroupBy(value as GroupBy)}
                    />
                  </Inline>
                )}
                {!ready ? (
                  <Grid columns={2} gap={5}>
                    <ColumnSkeleton />
                    <ColumnSkeleton />
                  </Grid>
                ) : practitioner && columns.length === 0 ? (
                  <EmptyState
                    icon="calendar"
                    title={words.noVisitsTitle}
                    description={words.noVisitsBody}
                    action={
                      <Link href={paths.rota()} variant="button" buttonVariant="soft">
                        {words.noVisitsAction}
                      </Link>
                    }
                  />
                ) : !practitioner && !open ? (
                  <EmptyState
                    icon="calendar"
                    title={words.closedTitle(clinic?.name ?? WORDS.common.clinic)}
                    description={words.closedBody}
                    action={
                      <Link href={paths.calendar('week')} variant="button" buttonVariant="soft">
                        {words.closedAction}
                      </Link>
                    }
                  />
                ) : columns.length === 0 ? (
                  <EmptyState
                    icon="team"
                    title={words.noStaffTitle}
                    description={words.noStaffBody}
                  />
                ) : (
                  <Grid columns={practitioner ? 1 : 2} gap={5} align="start">
                    {columns.map((entry) => (
                      <ColumnCard
                        key={`${entry.clinicId}:${entry.column.key}`}
                        column={entry.column}
                        clinicId={entry.clinicId}
                      />
                    ))}
                  </Grid>
                )}
              </Stack>
            </Dashboard.Panel>
          </Tour.Target>
        }
        secondary={
          <>
            <Dashboard.Panel title={words.progress}>
              <Card>
                <Stack gap={3}>
                  <Progress
                    value={held.length === 0 ? 0 : Math.round((done / held.length) * 100)}
                    label={words.progress}
                  />
                  <Text size="sm" tone="secondary">
                    {words.progressLabel(done, held.length)}
                  </Text>
                </Stack>
              </Card>
            </Dashboard.Panel>
            {practitioner ? (
              <Dashboard.Panel title={words.next}>
                <Card>
                  {!ready ? (
                    <Skeleton width="threeQuarters" />
                  ) : next === undefined ? (
                    <Text tone="secondary">{words.nextEmpty}</Text>
                  ) : (
                    <List label={words.next}>
                      <List.Item
                        title={words.visit(
                          format.time(next.start),
                          patientName(app.patient(next.patientId)),
                        )}
                        description={
                          next.note === ''
                            ? words.visitDetail(
                                app.service(next.serviceId)?.name ?? WORDS.common.unknownService,
                                durationText(next.minutes),
                              )
                            : next.note
                        }
                        trailing={<StatusBadge status={next.status} late={lateBy(next, now)} />}
                        onSelect={() => ui.openVisit(next.id)}
                      />
                    </List>
                  )}
                </Card>
              </Dashboard.Panel>
            ) : (
              <Tour.Target name="arrivals">
                <Dashboard.Panel title={words.arrivals}>
                  <Card>
                    {!ready ? (
                      <Stack gap={3}>
                        <Skeleton width="threeQuarters" />
                        <Skeleton width="half" />
                        <Skeleton width="twoThirds" />
                      </Stack>
                    ) : due.length === 0 ? (
                      <Text tone="secondary">{words.arrivalsEmpty}</Text>
                    ) : (
                      <List label={words.arrivalsList}>
                        {due.map((visit) => (
                          <List.Item
                            key={visit.id}
                            title={words.visit(
                              format.time(visit.start),
                              patientName(app.patient(visit.patientId)),
                            )}
                            description={words.arrivalDetail(
                              app.person(visit.staffId)?.name ?? WORDS.common.unknownPerson,
                              app.roomName(visit.clinicId, visit.roomId),
                            )}
                            onSelect={() => ui.openVisit(visit.id)}
                            trailing={
                              <Button
                                size="sm"
                                variant="soft"
                                label={words.checkIn}
                                onClick={() => checkIn(visit)}
                              />
                            }
                          />
                        ))}
                      </List>
                    )}
                  </Card>
                </Dashboard.Panel>
              </Tour.Target>
            )}
            {can.desk ? (
              <Dashboard.Panel title={words.waitlist}>
                <Card>
                  <Stack gap={3}>
                    {state.waitlist.length === 0 ? (
                      <Text tone="secondary">{words.waitlistEmpty}</Text>
                    ) : (
                      <List label={words.waitlistList}>
                        {state.waitlist
                          .filter((entry) => entry.clinicId === clinicId)
                          .slice(0, 4)
                          .map((entry) => (
                            <List.Item
                              key={entry.id}
                              title={patientName(app.patient(entry.patientId))}
                              description={words.waiting(
                                app.service(entry.serviceId)?.name ?? WORDS.common.unknownService,
                                daysBetween(entry.added, today),
                              )}
                              href={paths.waiting(entry.id)}
                            />
                          ))}
                      </List>
                    )}
                    <Link href={paths.waitlist} variant="standalone">
                      {words.waitlistAll}
                    </Link>
                  </Stack>
                </Card>
              </Dashboard.Panel>
            ) : null}
          </>
        }
      />
      {ready ? (
        <Tour
          open={!toured}
          steps={steps}
          messages={{
            next: WORDS.tour.next,
            previous: WORDS.tour.previous,
            done: WORDS.tour.done,
            close: WORDS.tour.close,
            position: WORDS.tour.position,
          }}
          onEnd={() => dispatch({ type: 'toured', accountId: me.id, seen: true })}
        />
      ) : null}
    </>
  )
}
