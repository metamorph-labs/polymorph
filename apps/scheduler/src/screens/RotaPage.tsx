import { useState } from 'react'

import { parseDate } from '@internationalized/date'
import {
  Accordion,
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DatePicker,
  Dialog,
  FormField,
  Heading,
  Grid,
  Inline,
  ListPage,
  Menu,
  Meter,
  MonthInput,
  RadioGroup,
  SegmentedControl,
  Select,
  Skeleton,
  Stack,
  Table,
  Text,
  TimeInput,
  toast,
} from '@polymorph/react-ui'

import type { Shift, ShiftKind, Staff } from '../data/types'
import { fromDate, fromTime, toDate, toTime } from '../format'
import { copyMonth, hoursOver, monthStatus, shiftProblem, visitsUncovered } from '../logic/rota'
import { hoursOn, publishedShifts } from '../logic/schedule'
import { addMonths, monthDays, monthOf, monthWeeks, weekdayOf } from '../logic/time'
import { isMonth, navigate, paths } from '../router'
import { useApp, useLoaded } from '../state/store'
import { WORDS } from '../words'

const STATE_TONE = {
  empty: 'neutral',
  draft: 'warning',
  published: 'success',
  changed: 'warning',
} as const

interface Editing {
  shift: Shift
  /** The shift is not on the rota yet. */
  fresh: boolean
}

/**
 * A month of shifts and leave, a week to a section. The manager edits a draft beside the published
 * rota and publishes the month as one step. Everyone else reads what is published.
 */
export function RotaPage({ month: given }: { month: string | null }) {
  const app = useApp()
  const { state, can, format, today, me, run, dispatch } = app
  const words = WORDS.rota
  const ready = useLoaded('rota')
  const month = given ?? monthOf(today)
  const [chosenClinic, setChosenClinic] = useState<string | null>(null)
  const clinicId = chosenClinic ?? app.clinicId
  const clinic = app.clinic(clinicId)
  const [whose, setWhose] = useState<'mine' | 'everyone'>(
    me.role === 'practitioner' ? 'mine' : 'everyone',
  )
  const [editing, setEditing] = useState<Editing | null>(null)
  const [discarding, setDiscarding] = useState(false)

  const manage = can.manage
  const mine = !manage && whose === 'mine'
  const status = monthStatus(manage ? state.shifts : publishedShifts(state.shifts), month, clinicId)
  const visible = (manage ? state.shifts : publishedShifts(state.shifts)).filter(
    (shift) => monthOf(shift.day) === month,
  )
  const people = mine
    ? [me]
    : state.staff.filter(
        (person) =>
          person.clinicIds.includes(clinicId) ||
          visible.some((shift) => shift.staffId === person.id && shift.clinicId === clinicId),
      )
  const monthName = format.month(month)
  const previous = addMonths(month, -1)
  const weeks = monthWeeks(month, format.firstDay)
  const currentWeek = weeks.findIndex((week) => week.includes(today))
  const dayName = (day: string) => format.day(day, today)

  const copy = () => {
    const drafts = copyMonth(state.shifts, previous, month, clinicId)
    if (drafts.length === 0) {
      toast({ title: words.nothingToCopy(format.month(previous)), tone: 'warning' })
      return
    }
    dispatch({ type: 'copyMonth', shifts: drafts })
    toast({ title: words.copied(drafts.length, format.month(previous)), tone: 'success' })
  }

  const cell = (person: Staff, day: string) => {
    if (monthOf(day) !== month) return null
    const own = visible.filter((shift) => shift.staffId === person.id && shift.day === day)
    const open = clinic !== undefined && hoursOn(clinic, day) !== null
    if (own.length === 0) {
      if (!manage) {
        return (
          <Text size="sm" tone="secondary">
            {open ? words.off : words.closed}
          </Text>
        )
      }
      if (!open) {
        return (
          <Text size="sm" tone="secondary">
            {words.closed}
          </Text>
        )
      }
      return (
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          iconOnly
          icon="add"
          label={words.add(person.name, dayName(day))}
          onClick={() =>
            setEditing({
              fresh: true,
              shift: {
                id: `s-n${app.clock().toString(36)}`,
                staffId: person.id,
                clinicId,
                day,
                start: hoursOn(clinic, day)?.open ?? 540,
                end: hoursOn(clinic, day)?.close ?? 1020,
                kind: 'shift',
                state: 'draft',
              },
            })
          }
        />
      )
    }
    return (
      <Stack gap={1}>
        {own.map((shift) => {
          const what =
            shift.kind === 'leave' ? words.leave : format.span(shift.start, shift.end - shift.start)
          const short = shift.kind === 'leave' ? words.leave : format.brief(shift.start, shift.end)
          const elsewhere =
            shift.kind === 'shift' && shift.clinicId !== clinicId
              ? words.at(app.clinic(shift.clinicId)?.name ?? WORDS.common.clinic)
              : null
          return (
            <Stack key={shift.id} gap={0}>
              {manage && shift.removed !== true ? (
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  label={short}
                  aria-label={words.edit(person.name, dayName(day), what)}
                  onClick={() => setEditing({ fresh: false, shift })}
                />
              ) : shift.kind === 'leave' ? (
                <Inline>
                  <Badge tone="warning">{words.leave}</Badge>
                </Inline>
              ) : (
                <Text size="sm">{short}</Text>
              )}
              {elsewhere === null ? null : (
                <Text size="sm" tone="secondary">
                  {elsewhere}
                </Text>
              )}
              {shift.removed === true ? (
                <Inline>
                  <Badge tone="danger" variant="outline">
                    {words.going}
                  </Badge>
                </Inline>
              ) : shift.state === 'draft' ? (
                <Inline>
                  <Badge tone="warning" variant="outline">
                    {words.draft}
                  </Badge>
                </Inline>
              ) : null}
            </Stack>
          )
        })}
      </Stack>
    )
  }

  // A weekday the clinic never opens takes no column, unless somebody has a shift on it.
  const shown = (day: string) =>
    (clinic !== undefined && hoursOn(clinic, day) !== null) ||
    visible.some(
      (shift) => shift.day === day && people.some((person) => person.id === shift.staffId),
    )
  const weekTable = (all: string[], label: string) => {
    const week = all.filter((day) => monthOf(day) === month && shown(day))
    return weekTableOf(week, label)
  }
  const weekTableOf = (week: string[], label: string) => (
    <Table label={words.weekTable(label)} caption={words.weekTable(label)} grid>
      <Table.Head>
        <Table.Row>
          <Table.Header>{words.person}</Table.Header>
          {week.map((day) => (
            <Table.Header key={day}>
              {monthOf(day) === month
                ? words.dayHeader(format.weekday(weekdayOf(day)), parseDate(day).day)
                : ''}
            </Table.Header>
          ))}
        </Table.Row>
      </Table.Head>
      <Table.Body>
        {people.map((person) => (
          <Table.Row key={person.id}>
            <Table.Cell>
              <Stack gap={0}>
                <Text>{person.name}</Text>
                <Text size="sm" tone="secondary">
                  {person.title}
                </Text>
              </Stack>
            </Table.Cell>
            {week.map((day) => (
              <Table.Cell key={day}>{cell(person, day)}</Table.Cell>
            ))}
          </Table.Row>
        ))}
      </Table.Body>
    </Table>
  )

  const days = monthDays(month)
  const hours = (
    <Card title={words.hoursTitle(monthName)} headingLevel={2}>
      <Stack gap={4}>
        <Text size="sm" tone="secondary">
          {words.hoursHelp}
        </Text>
        <Grid columns={3} gap={5}>
          {people
            .filter((person) => person.hours > 0)
            .map((person) => {
              const contract = Math.round((person.hours * days.length) / 7)
              const planned = hoursOver(state.shifts, person.id, days)
              return (
                <Meter
                  key={person.id}
                  label={words.hoursLabel(person.name)}
                  value={planned}
                  max={Math.round(contract * 1.25)}
                  warning={Math.round(contract * 1.05)}
                  danger={Math.round(contract * 1.15)}
                  valueText={words.hoursText(person.name, planned, contract)}
                  messages={{ warning: words.hoursOver, danger: words.hoursFar }}
                />
              )
            })}
        </Grid>
      </Stack>
    </Card>
  )

  const empty = ready && status.state === 'empty' && !mine
  return (
    <>
      <ListPage
        title={words.title}
        description={
          mine
            ? words.ownDescription(monthName)
            : words.description(monthName, clinic?.name ?? WORDS.common.clinic)
        }
        body="bare"
        actions={
          manage ? (
            <>
              {status.changes > 0 ? (
                <Menu
                  align="end"
                  trigger={
                    <Button
                      variant="ghost"
                      tone="neutral"
                      iconOnly
                      icon="overflow"
                      label={words.more}
                    />
                  }
                  items={[
                    {
                      label: words.discard,
                      icon: 'delete',
                      tone: 'danger',
                      onSelect: () => setDiscarding(true),
                    },
                  ]}
                />
              ) : null}
              <Button
                icon="confirm"
                label={words.publish}
                disabled={status.changes === 0}
                onClick={() =>
                  run({ type: 'publishMonth', month, label: words.published(monthName) })
                }
              />
            </>
          ) : undefined
        }
        filters={
          <Stack gap={3}>
            <Inline gap={3} align="end" wrap>
              <Button
                variant="outline"
                tone="neutral"
                iconOnly
                icon="previous"
                label={words.previous}
                onClick={() => navigate(paths.rota(previous))}
              />
              <FormField label={words.month}>
                <MonthInput
                  locale={format.locale}
                  value={month}
                  onChange={(value) =>
                    value !== null && isMonth(value) ? navigate(paths.rota(value)) : undefined
                  }
                />
              </FormField>
              <Button
                variant="outline"
                tone="neutral"
                iconOnly
                icon="next"
                label={words.next}
                onClick={() => navigate(paths.rota(addMonths(month, 1)))}
              />
              {month === monthOf(today) ? null : (
                <Button
                  variant="ghost"
                  tone="neutral"
                  label={words.thisMonth}
                  onClick={() => navigate(paths.rota())}
                />
              )}
              {mine ? null : (
                <FormField label={words.clinic}>
                  <Select
                    options={state.clinics.map((entry) => ({ value: entry.id, label: entry.name }))}
                    value={clinicId}
                    onChange={(value) => (value === null ? undefined : setChosenClinic(value))}
                  />
                </FormField>
              )}
              {me.role === 'practitioner' ? (
                <SegmentedControl
                  label={words.who}
                  options={[
                    { value: 'mine', label: words.whose.mine },
                    { value: 'everyone', label: words.whose.everyone },
                  ]}
                  value={whose}
                  onChange={(value) => setWhose(value as 'mine' | 'everyone')}
                />
              ) : null}
            </Inline>
            {mine ? null : (
              <Inline gap={3} align="center" wrap>
                <Badge tone={STATE_TONE[status.state]}>{words.states[status.state]}</Badge>
                <Text size="sm" tone="secondary">
                  {status.state === 'changed'
                    ? words.stateHelp.changed(status.changes)
                    : words.stateHelp[status.state]}
                </Text>
              </Inline>
            )}
          </Stack>
        }
        empty={empty}
        emptyState={{
          icon: 'calendar',
          title: words.emptyTitle(monthName),
          description: manage ? words.emptyBody : words.emptyBodyStaff,
          ...(manage
            ? {
                action: (
                  <Button
                    variant="soft"
                    label={words.copy(format.month(previous))}
                    onClick={copy}
                  />
                ),
              }
            : {}),
        }}
      >
        {!ready ? (
          <Stack gap={3}>
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} shape="rect" size={8} />
            ))}
          </Stack>
        ) : (
          <Stack gap={5}>
            <Heading level={2}>{words.weeksTitle(monthName)}</Heading>
            <Accordion
              key={month}
              type="multiple"
              headingLevel={3}
              defaultValue={[String(Math.max(0, currentWeek))]}
              items={weeks.map((week, index) => {
                const inMonth = week.filter((day) => monthOf(day) === month)
                const label = words.week(dayName(inMonth[0] ?? ''), dayName(inMonth.at(-1) ?? ''))
                return { value: String(index), label, content: weekTable(week, label) }
              })}
            />
            {manage ? hours : null}
          </Stack>
        )}
      </ListPage>
      {editing === null ? null : (
        <ShiftDialog key={editing.shift.id} editing={editing} onClose={() => setEditing(null)} />
      )}
      <ConfirmDialog
        open={discarding}
        onOpenChange={setDiscarding}
        title={words.discardTitle(monthName)}
        description={words.discardBody(status.changes)}
        confirmLabel={words.discardConfirm}
        cancelLabel={words.discardCancel}
        tone="danger"
        onConfirm={() => run({ type: 'discardMonth', month, label: words.discarded(monthName) })}
      />
    </>
  )
}

function ShiftDialog({ editing, onClose }: { editing: Editing; onClose: () => void }) {
  const app = useApp()
  const { state, world, format, dispatch } = app
  const words = WORDS.rota.dialog
  const person = app.person(editing.shift.staffId)
  const [day, setDay] = useState<string | null>(editing.shift.day)
  const [kind, setKind] = useState<ShiftKind>(editing.shift.kind)
  const [clinicId, setClinicId] = useState(editing.shift.clinicId)
  const [start, setStart] = useState<number | null>(editing.shift.start)
  const [end, setEnd] = useState<number | null>(editing.shift.end)
  const [tried, setTried] = useState(false)
  const clinic = app.clinic(clinicId)
  const clinicName = clinic?.name ?? WORDS.common.clinic

  const next: Shift | null =
    day === null || (kind === 'shift' && (start === null || end === null))
      ? null
      : {
          ...editing.shift,
          day,
          kind,
          clinicId,
          start: kind === 'leave' ? 0 : (start ?? 0),
          end: kind === 'leave' ? 0 : (end ?? 0),
        }
  const problem = next === null ? null : shiftProblem(world, next)
  const uncovered =
    next === null
      ? []
      : visitsUncovered(
          state.appointments,
          next.staffId,
          next.day,
          next.kind === 'leave' ? null : { start: next.start, end: next.end, clinicId },
        )
  const timeError =
    kind === 'leave'
      ? undefined
      : start === null || end === null
        ? words.timeRequired
        : problem?.kind === 'order'
          ? words.order
          : problem?.kind === 'outside-hours'
            ? words.outside(clinicName, format.time(problem.open), format.time(problem.close))
            : undefined
  const dayError =
    day === null
      ? words.dayRequired
      : problem?.kind === 'closed'
        ? words.closed(clinicName)
        : problem?.kind === 'overlap'
          ? words.overlap(
              problem.with.kind === 'leave'
                ? words.overlapLeave
                : words.overlapShift(
                    format.span(problem.with.start, problem.with.end - problem.with.start),
                  ),
            )
          : undefined

  const save = () => {
    if (next === null || problem !== null) {
      setTried(true)
      return
    }
    dispatch({ type: 'saveShift', shift: next })
    toast({ title: words.saved, tone: 'success' })
    onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      title={(editing.fresh ? words.addTitle : words.editTitle)(
        person?.name ?? WORDS.common.unknownPerson,
      )}
      closeLabel={WORDS.common.close}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={words.cancel} onClick={onClose} />
          <Button label={words.save} onClick={save} />
        </>
      }
    >
      <Stack gap={5}>
        <FormField label={words.kind}>
          <RadioGroup
            orientation="horizontal"
            options={[
              { value: 'shift', label: words.kinds.shift },
              { value: 'leave', label: words.kinds.leave },
            ]}
            value={kind}
            onChange={(value) => setKind(value as ShiftKind)}
          />
        </FormField>
        <FormField label={words.day} required error={tried ? dayError : undefined}>
          <DatePicker value={toDate(day)} onChange={(value) => setDay(fromDate(value))} />
        </FormField>
        {kind === 'leave' ? null : (
          <>
            {person !== undefined && person.clinicIds.length > 1 ? (
              <FormField label={words.clinic}>
                <Select
                  options={state.clinics
                    .filter((entry) => person.clinicIds.includes(entry.id))
                    .map((entry) => ({ value: entry.id, label: entry.name }))}
                  value={clinicId}
                  onChange={(value) => (value === null ? undefined : setClinicId(value))}
                />
              </FormField>
            ) : null}
            <Grid columns={2} gap={5}>
              <FormField label={words.start} required error={tried ? timeError : undefined}>
                <TimeInput
                  value={toTime(start)}
                  hourCycle={format.hourCycle}
                  locale={format.locale}
                  onChange={(value) => setStart(fromTime(value))}
                />
              </FormField>
              <FormField label={words.end} required>
                <TimeInput
                  value={toTime(end)}
                  hourCycle={format.hourCycle}
                  locale={format.locale}
                  onChange={(value) => setEnd(fromTime(value))}
                />
              </FormField>
            </Grid>
          </>
        )}
        {uncovered.length > 0 ? (
          <Alert tone="warning">{words.uncovered(uncovered.length)}</Alert>
        ) : null}
        {editing.fresh ? null : (
          <Inline>
            <Button
              variant="outline"
              tone="danger"
              size="sm"
              icon="delete"
              label={words.remove}
              onClick={() => {
                dispatch({ type: 'removeShift', id: editing.shift.id })
                toast({ title: words.removed, tone: 'success' })
                onClose()
              }}
            />
          </Inline>
        )}
      </Stack>
    </Dialog>
  )
}
