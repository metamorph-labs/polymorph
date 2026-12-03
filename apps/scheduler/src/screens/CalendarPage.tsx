import { useState } from 'react'

import { parseDate } from '@internationalized/date'
import {
  Alert,
  Badge,
  Button,
  Calendar,
  Collapsible,
  DataTable,
  FilterBar,
  Inline,
  Link,
  List,
  ListPage,
  Popover,
  SegmentedControl,
  Select,
  Skeleton,
  Stack,
  Table,
  Text,
  Tooltip,
} from '@polymorph/react-ui'

import type { Appointment, AppointmentStatus } from '../data/types'
import { durationText } from '../format'
import { holdsTime, hoursOn, lateBy, publishedShifts, visitsOn } from '../logic/schedule'
import {
  addDays,
  addMonthsToDay,
  clockChangeIn,
  dayLength,
  monthOf,
  monthWeeks,
  weekDays,
  weekdayOf,
  weekdayOrder,
} from '../logic/time'
import { CALENDAR_VIEWS, navigate, paths, type CalendarView } from '../router'
import { useKeys } from '../shell/keys'
import { patientName, StatusBadge } from '../shell/parts'
import { useUi } from '../shell/ui'
import { useApp, useLoaded } from '../state/store'
import { WORDS } from '../words'

const STATUSES: readonly AppointmentStatus[] = ['booked', 'arrived', 'completed', 'no-show']

export interface CalendarPageProps {
  view: CalendarView
  /** The day shown, or `null` for today. */
  day: string | null
}

/**
 * The diary by day, week or month. The address holds the view and the day, so a link to a week is
 * that week. A week starts on the day the person's settings name.
 */
export function CalendarPage({ view, day: given }: CalendarPageProps) {
  const app = useApp()
  const ui = useUi()
  const { state, me, can, format, now, today } = app
  const words = WORDS.calendar
  const ready = useLoaded('calendar')
  const day = given ?? today
  const [clinicId, setClinicId] = useState<string | null>(app.clinicId)
  const [staffId, setStaffId] = useState<string | null>(me.role === 'practitioner' ? me.id : null)
  const [status, setStatus] = useState<AppointmentStatus | null>(null)
  const [picking, setPicking] = useState(false)

  const go = (nextView: CalendarView, nextDay: string) =>
    navigate(paths.calendar(nextView, nextDay))
  const step = (direction: 1 | -1) =>
    go(
      view,
      view === 'day'
        ? addDays(day, direction)
        : view === 'week'
          ? addDays(day, direction * 7)
          : addMonthsToDay(day, direction),
    )

  useKeys(state.prefs.shortcuts, (key) => {
    const lower = key.toLowerCase()
    if (key === 'ArrowLeft') step(-1)
    else if (key === 'ArrowRight') step(1)
    else if (lower === 't') go(view, today)
    else if (lower === 'd') go('day', day)
    else if (lower === 'w') go('week', day)
    else if (lower === 'm') go('month', day)
    else return false
    return true
  })

  const clinic = app.clinic(clinicId)
  const days =
    view === 'day'
      ? [day]
      : view === 'week'
        ? weekDays(day, format.firstDay)
        : monthWeeks(monthOf(day), format.firstDay).flat()
  const inScope = (entry: Appointment) =>
    (clinicId === null || entry.clinicId === clinicId) &&
    (staffId === null || entry.staffId === staffId)
  const scoped = state.appointments.filter(
    (entry) => entry.day >= (days[0] ?? day) && entry.day <= (days.at(-1) ?? day) && inScope(entry),
  )
  const held = scoped.filter(holdsTime)
  const practitioners = state.staff.filter(
    (person) =>
      person.role === 'practitioner' && (clinicId === null || person.clinicIds.includes(clinicId)),
  )

  const title =
    view === 'day'
      ? format.longDay(day)
      : view === 'week'
        ? words.weekTitle(format.day(days[0] ?? day), format.day(days[6] ?? day, ''))
        : format.month(monthOf(day))

  const change = clockChangeIn(
    view === 'month' ? days.filter((entry) => monthOf(entry) === monthOf(day)) : days,
  )

  const dayVisits = visitsOn(scoped, day, null)
  const dayHeld = dayVisits.filter(holdsTime)
  const dayShown = dayHeld.filter((entry) => status === null || entry.status === status)
  const dayCancelled = dayVisits.filter((entry) => !holdsTime(entry))
  const closed = clinic !== undefined && hoursOn(clinic, day) === null
  const filtered = status !== null || staffId !== (me.role === 'practitioner' ? me.id : null)

  const shifts = publishedShifts(state.shifts).filter(
    (shift) => days.includes(shift.day) && (clinicId === null || shift.clinicId === clinicId),
  )
  const weekPeople = practitioners.filter(
    (person) =>
      (staffId === null || person.id === staffId) &&
      (shifts.some((shift) => shift.staffId === person.id) ||
        held.some((entry) => entry.staffId === person.id)),
  )

  const empty =
    ready &&
    (view === 'day'
      ? dayShown.length === 0 && (dayCancelled.length === 0 || dayHeld.length > 0)
      : view === 'week'
        ? weekPeople.length === 0
        : false)

  const visitName = (visit: Appointment) => patientName(app.patient(visit.patientId))
  const visitRoom = (visit: Appointment) => app.roomName(visit.clinicId, visit.roomId)
  const dayTable = (
    <Stack gap={5}>
      {dayShown.length > 0 ? (
        <DataTable
          label={words.dayTable(format.longDay(day))}
          data={dayShown}
          getRowId={(visit) => visit.id}
          getRowName={visitName}
          onRowClick={(visit) => ui.openVisit(visit.id)}
          emptyState={{ icon: 'calendar', title: words.onlyCancelled }}
          columns={[
            {
              key: 'time',
              header: words.columns.time,
              width: 'sm',
              cell: (visit) => (
                <Tooltip content={words.openTip}>
                  <Button
                    size="sm"
                    variant="ghost"
                    tone="accent"
                    label={format.time(visit.start)}
                    aria-label={words.openVisit(format.time(visit.start), visitName(visit))}
                    onClick={() => ui.openVisit(visit.id)}
                  />
                </Tooltip>
              ),
            },
            {
              key: 'patient',
              header: words.columns.patient,
              width: 'md',
              cell: (visit) => visitName(visit),
            },
            {
              key: 'service',
              header: words.columns.service,
              width: 'fill',
              cell: (visit) => (
                <Stack gap={0}>
                  <Text>{app.service(visit.serviceId)?.name ?? WORDS.common.unknownService}</Text>
                  <Text size="sm" tone="secondary">
                    {durationText(visit.minutes)}
                  </Text>
                </Stack>
              ),
            },
            {
              key: 'staff',
              header: words.columns.staff,
              hideOrder: 2,
              cell: (visit) => app.person(visit.staffId)?.name ?? WORDS.common.unknownPerson,
            },
            {
              key: 'room',
              header: words.columns.room,
              hideOrder: 1,
              cell: (visit) =>
                clinicId === null
                  ? words.roomAt(
                      visitRoom(visit),
                      app.clinic(visit.clinicId)?.name ?? WORDS.common.clinic,
                    )
                  : visitRoom(visit),
            },
            {
              key: 'status',
              header: words.columns.status,
              cell: (visit) => <StatusBadge status={visit.status} late={lateBy(visit, now)} />,
            },
          ]}
        />
      ) : (
        <Text tone="secondary">{words.onlyCancelled}</Text>
      )}
      {dayCancelled.length === 0 ? null : (
        <Collapsible label={words.cancelled(dayCancelled.length)}>
          <List label={words.cancelledList}>
            {dayCancelled.map((visit) => (
              <List.Item
                key={visit.id}
                title={WORDS.today.visit(
                  format.time(visit.start),
                  patientName(app.patient(visit.patientId)),
                )}
                description={
                  visit.cancelReason === undefined
                    ? undefined
                    : WORDS.cancelReasons[visit.cancelReason]
                }
                meta={app.person(visit.staffId)?.name}
                onSelect={() => ui.openVisit(visit.id)}
              />
            ))}
          </List>
        </Collapsible>
      )}
    </Stack>
  )

  const weekTable = (
    <Table label={words.weekTable} caption={words.weekTable} grid>
      <Table.Head>
        <Table.Row>
          <Table.Header>{words.person}</Table.Header>
          {days.map((entry) => (
            <Table.Header key={entry}>
              <Link href={paths.calendar('day', entry)} variant="standalone">
                {words.dayHeader(format.weekday(weekdayOf(entry)), parseDate(entry).day)}
              </Link>
            </Table.Header>
          ))}
        </Table.Row>
      </Table.Head>
      <Table.Body>
        {weekPeople.map((person) => (
          <Table.Row key={person.id}>
            <Table.Cell>
              <Stack gap={0}>
                <Text>{person.name}</Text>
                <Text size="sm" tone="secondary">
                  {person.title}
                </Text>
              </Stack>
            </Table.Cell>
            {days.map((entry) => {
              const own = shifts.filter(
                (shift) => shift.staffId === person.id && shift.day === entry,
              )
              const count = held.filter(
                (visit) => visit.staffId === person.id && visit.day === entry,
              ).length
              const shift = own.find((candidate) => candidate.kind === 'shift')
              return (
                <Table.Cell key={entry}>
                  {own.some((candidate) => candidate.kind === 'leave') ? (
                    <Badge tone="warning">{words.leave}</Badge>
                  ) : shift === undefined ? (
                    <Text size="sm" tone="secondary">
                      {words.off}
                    </Text>
                  ) : (
                    <Stack gap={0}>
                      <Text>{words.cellVisits(count)}</Text>
                      <Text size="sm" tone="secondary">
                        {format.brief(shift.start, shift.end)}
                      </Text>
                    </Stack>
                  )}
                </Table.Cell>
              )
            })}
          </Table.Row>
        ))}
      </Table.Body>
      <Table.Foot>
        <Table.Row>
          <Table.Cell>{words.total}</Table.Cell>
          {days.map((entry) => (
            <Table.Cell key={entry}>
              {String(held.filter((visit) => visit.day === entry).length)}
            </Table.Cell>
          ))}
        </Table.Row>
      </Table.Foot>
    </Table>
  )

  const weeks = monthWeeks(monthOf(day), format.firstDay)
  const monthTable = (
    <Table
      label={words.monthTable(format.month(monthOf(day)))}
      caption={words.monthTable(format.month(monthOf(day)))}
      grid
    >
      <Table.Head>
        <Table.Row>
          {weekdayOrder(format.firstDay).map((weekday) => (
            <Table.Header key={weekday}>{format.weekday(weekday)}</Table.Header>
          ))}
        </Table.Row>
      </Table.Head>
      <Table.Body>
        {weeks.map((week) => (
          <Table.Row key={week[0]}>
            {week.map((entry) => {
              const count = held.filter((visit) => visit.day === entry).length
              const shut = clinic !== undefined && hoursOn(clinic, entry) === null
              const outside = monthOf(entry) !== monthOf(day)
              return (
                <Table.Cell key={entry}>
                  <Stack gap={1} align="start">
                    <Inline gap={2} align="center">
                      <Link href={paths.calendar('day', entry)} variant="standalone">
                        {outside
                          ? format.day(entry).split(' ').slice(1).join(' ')
                          : String(parseDate(entry).day)}
                      </Link>
                      {entry === today ? (
                        <Badge tone="accent" variant="solid">
                          {words.todayMark}
                        </Badge>
                      ) : null}
                    </Inline>
                    <Text size="sm" tone="secondary">
                      {shut && count === 0 ? words.closed : words.monthVisits(count)}
                    </Text>
                  </Stack>
                </Table.Cell>
              )
            })}
          </Table.Row>
        ))}
      </Table.Body>
    </Table>
  )

  return (
    <ListPage
      title={title}
      description={words.description(
        clinic?.name ?? WORDS.common.allClinics,
        view === 'day'
          ? dayHeld.length
          : held.filter((entry) => view !== 'month' || monthOf(entry.day) === monthOf(day)).length,
      )}
      body="bare"
      actions={
        <Inline gap={2} align="center" wrap>
          <Button
            variant="outline"
            tone="neutral"
            iconOnly
            icon="previous"
            label={words.previous[view]}
            onClick={() => step(-1)}
          />
          <Button
            variant="outline"
            tone="neutral"
            label={words.today}
            disabled={days.includes(today) && (view !== 'month' || monthOf(day) === monthOf(today))}
            onClick={() => go(view, today)}
          />
          <Button
            variant="outline"
            tone="neutral"
            iconOnly
            icon="next"
            label={words.next[view]}
            onClick={() => step(1)}
          />
          <Popover
            label={words.goToLabel}
            align="end"
            open={picking}
            onOpenChange={setPicking}
            trigger={<Button variant="outline" tone="neutral" icon="calendar" label={words.goTo} />}
          >
            <Calendar
              aria-label={words.goToLabel}
              value={parseDate(day)}
              locale={format.locale}
              firstDayOfWeek={format.firstDay}
              onChange={(value) => {
                if (value === null) return
                setPicking(false)
                go(view, value.toString())
              }}
            />
          </Popover>
          {can.desk && view === 'day' && day >= today ? (
            <Button
              icon="add"
              label={words.book}
              onClick={() =>
                ui.book({
                  clinicId: clinicId ?? app.clinicId,
                  day,
                  ...(staffId === null ? {} : { staffId }),
                })
              }
            />
          ) : null}
        </Inline>
      }
      filters={
        <FilterBar
          isFiltered={filtered}
          onClear={() => {
            setStatus(null)
            setStaffId(me.role === 'practitioner' ? me.id : null)
          }}
          {...(view === 'day'
            ? { resultCount: { shown: dayShown.length, total: dayHeld.length } }
            : {})}
          messages={{
            clear: words.clear,
            filters: words.filters,
            resultCount: ({ shown, total }) => words.results(shown, total ?? shown),
          }}
          search={
            <SegmentedControl
              size="sm"
              label={words.view}
              options={CALENDAR_VIEWS.map((value) => ({ value, label: words.views[value] }))}
              value={view}
              onChange={(value) => go(value as CalendarView, day)}
            />
          }
        >
          <Select
            aria-label={words.clinic}
            emptyOption={WORDS.common.allClinics}
            options={state.clinics.map((entry) => ({ value: entry.id, label: entry.name }))}
            value={clinicId}
            onChange={(value) => {
              setClinicId(value)
              if (
                staffId !== null &&
                value !== null &&
                app.person(staffId)?.clinicIds.includes(value) !== true
              ) {
                setStaffId(null)
              }
            }}
          />
          <Select
            aria-label={words.staff}
            emptyOption={words.everyone}
            options={practitioners.map((person) => ({ value: person.id, label: person.name }))}
            value={staffId}
            onChange={setStaffId}
          />
          {view === 'day' ? (
            <Select
              aria-label={words.status}
              emptyOption={words.anyStatus}
              options={STATUSES.map((value) => ({ value, label: WORDS.status[value] }))}
              value={status}
              onChange={(value) => setStatus(value as AppointmentStatus | null)}
            />
          ) : null}
        </FilterBar>
      }
      empty={empty}
      emptyState={
        view === 'week'
          ? {
              icon: 'calendar',
              title: words.emptyWeekTitle,
              description: words.emptyWeekBody,
              action: (
                <Link href={paths.rota(monthOf(day))} variant="button" buttonVariant="soft">
                  {words.rotaLink}
                </Link>
              ),
            }
          : closed
            ? {
                icon: 'calendar',
                title: words.closedTitle(clinic.name),
                description: words.closedBody,
              }
            : dayHeld.length > 0
              ? {
                  icon: 'filter',
                  title: words.emptyFilterTitle,
                  description: words.emptyFilterBody,
                }
              : { icon: 'calendar', title: words.emptyDayTitle, description: words.emptyDayBody }
      }
    >
      <Stack gap={5}>
        {change === null ? null : (
          <Alert tone="info" title={words.clockTitle(change.kind, format.longDay(change.day))}>
            {words.clockBody(
              change.kind,
              format.time(change.at),
              durationText(dayLength(change.day)),
            )}
          </Alert>
        )}
        {!ready ? (
          <Stack gap={3}>
            <Skeleton shape="rect" size={8} />
            <Skeleton shape="rect" size={8} />
            <Skeleton shape="rect" size={8} />
            <Skeleton shape="rect" size={8} />
          </Stack>
        ) : view === 'day' ? (
          dayTable
        ) : view === 'week' ? (
          weekTable
        ) : (
          monthTable
        )}
      </Stack>
    </ListPage>
  )
}
