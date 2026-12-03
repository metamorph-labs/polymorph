import { useState } from 'react'

import {
  Button,
  DatePicker,
  Dialog,
  FormField,
  Grid,
  List,
  Select,
  Stack,
  Text,
  TimeInput,
} from '@polymorph/react-ui'

import type { Appointment } from '../data/types'
import { durationText, fromDate, fromTime, toDate, toTime } from '../format'
import { checkSlot, freeSlots, hoursOn, offering, roomFor, slotKey } from '../logic/schedule'
import { useApp } from '../state/store'
import { WORDS } from '../words'
import { patientName } from './parts'
import { refusalText } from './refusal'

export interface MoveDialogProps {
  visit: Appointment
  onClose: () => void
}

const DAY_PROBLEMS = new Set(['closed', 'leave', 'elsewhere', 'off-rota'])

/**
 * Moves a visit to another day, time or practitioner. The new time is held to the same rules as a
 * new booking, and the refusal names what is in the way.
 */
export function MoveDialog({ visit, onClose }: MoveDialogProps) {
  const app = useApp()
  const { world, format, now, today, run } = app
  const words = WORDS.move
  const [day, setDay] = useState<string | null>(visit.day < today ? today : visit.day)
  const [start, setStart] = useState<number | null>(visit.start)
  const [staffId, setStaffId] = useState(visit.staffId)
  const [tried, setTried] = useState(false)
  const service = app.service(visit.serviceId)
  const clinic = app.clinic(visit.clinicId)
  const name = patientName(app.patient(visit.patientId))
  const people = service === undefined ? [] : offering(world, service, visit.clinicId)

  const ask =
    day === null || start === null
      ? null
      : {
          clinicId: visit.clinicId,
          staffId,
          day,
          start,
          minutes: visit.minutes,
          patientId: visit.patientId,
          ignoreId: visit.id,
        }
  const same = day === visit.day && start === visit.start && staffId === visit.staffId
  const problem = ask === null ? null : checkSlot(world, ask, now)
  const refusal = ask === null || problem === null ? null : refusalText(problem, app, ask)
  const onDay = problem !== null && DAY_PROBLEMS.has(problem.kind)
  const dayError = !tried
    ? undefined
    : day === null
      ? words.dayRequired
      : onDay
        ? (refusal ?? undefined)
        : undefined
  const timeError = !tried
    ? undefined
    : start === null
      ? words.timeRequired
      : same
        ? words.same
        : onDay
          ? undefined
          : (refusal ?? undefined)

  const suggestions =
    service === undefined
      ? []
      : freeSlots(
          world,
          {
            clinicId: visit.clinicId,
            service: { ...service, minutes: visit.minutes },
            staffId,
            from: day ?? today,
            patientId: visit.patientId,
            ignoreId: visit.id,
            limit: 4,
          },
          now,
        ).filter((slot) => !(slot.day === visit.day && slot.start === visit.start))

  const hours = clinic === undefined || day === null ? null : hoursOn(clinic, day)

  const confirm = () => {
    if (ask === null || same || problem !== null) {
      setTried(true)
      return
    }
    const roomId = roomFor(world, ask) ?? visit.roomId
    run({
      type: 'move',
      id: visit.id,
      to: {
        day: ask.day,
        start: ask.start,
        minutes: visit.minutes,
        staffId,
        clinicId: visit.clinicId,
        roomId,
      },
      event: app.event(
        'moved',
        words.detail(format.day(visit.day, today), format.time(visit.start)),
      ),
      label: words.said(name, format.day(ask.day, today), format.time(ask.start)),
    })
    onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(next) => (next ? undefined : onClose())}
      title={words.title}
      description={words.description(
        name,
        service?.name ?? WORDS.common.unknownService,
        durationText(visit.minutes),
      )}
      closeLabel={WORDS.common.close}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={words.keep} onClick={onClose} />
          <Button label={words.confirm} onClick={confirm} />
        </>
      }
    >
      <Stack gap={5}>
        <Grid columns={2} gap={5}>
          <FormField label={words.day} required error={dayError}>
            <DatePicker
              value={toDate(day)}
              minValue={toDate(today) ?? undefined}
              locale={format.locale}
              firstDayOfWeek={format.firstDay}
              isDateUnavailable={(date) =>
                clinic !== undefined && hoursOn(clinic, date.toString()) === null
              }
              onChange={(value) => setDay(fromDate(value))}
            />
          </FormField>
          <FormField label={words.time} required error={timeError}>
            <TimeInput
              value={toTime(start)}
              hourCycle={format.hourCycle}
              locale={format.locale}
              onChange={(value) => setStart(fromTime(value))}
            />
          </FormField>
        </Grid>
        {clinic === undefined || day === null ? null : (
          <Text size="sm" tone="secondary">
            {hours === null
              ? words.timeClosed(clinic.name)
              : words.timeHelp(clinic.name, format.span(hours.open, hours.close - hours.open))}
          </Text>
        )}
        {people.length > 1 ? (
          <FormField label={words.staff}>
            <Select
              options={people.map((person) => ({
                value: person.id,
                label: person.name,
                description: person.title,
              }))}
              value={staffId}
              onChange={(value) => (value === null ? undefined : setStaffId(value))}
            />
          </FormField>
        ) : null}
        <Stack gap={2}>
          <Text size="sm" tone="secondary">
            {suggestions.length === 0 ? words.freeNone : words.free}
          </Text>
          {suggestions.length === 0 ? null : (
            <List label={words.freeList}>
              {suggestions.map((slot) => (
                <List.Item
                  key={slotKey(slot)}
                  title={words.freePick(
                    format.day(slot.day, today),
                    format.time(slot.start),
                    app.person(slot.staffId)?.name ?? WORDS.common.unknownPerson,
                  )}
                  current={slot.day === day && slot.start === start && slot.staffId === staffId}
                  onSelect={() => {
                    setDay(slot.day)
                    setStart(slot.start)
                    setStaffId(slot.staffId)
                  }}
                />
              ))}
            </List>
          )}
        </Stack>
      </Stack>
    </Dialog>
  )
}
