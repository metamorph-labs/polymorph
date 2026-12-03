import { useState } from 'react'

import {
  Alert,
  Button,
  DescriptionList,
  Drawer,
  FormField,
  Inline,
  Link,
  Menu,
  Stack,
  Text,
  Textarea,
  Timeline,
  toast,
} from '@polymorph/react-ui'

import type { Appointment } from '../data/types'
import { durationText, fullName, phoneText } from '../format'
import { checkSlot, lateBy } from '../logic/schedule'
import { ageOn } from '../logic/time'
import { paths } from '../router'
import { useApp } from '../state/store'
import { WORDS } from '../words'
import { patientName, StaffLine, StatusBadge } from './parts'
import { useUi } from './ui'

export interface VisitDrawerProps {
  /** The visit shown. It stays drawn while the drawer closes. */
  visitId: string | null
  open: boolean
  onClose: () => void
}

/** A visit's note. It is written to the visit when focus leaves the field. */
function VisitNote({ visit }: { visit: Appointment }) {
  const { dispatch } = useApp()
  const words = WORDS.visit
  const [text, setText] = useState(visit.note)
  return (
    <FormField label={words.note}>
      <Textarea
        rows={2}
        autosize
        placeholder={words.notePlaceholder}
        value={text}
        onChange={setText}
        onBlur={() => {
          if (text.trim() === visit.note) return
          dispatch({ type: 'visitNote', id: visit.id, note: text.trim() })
          toast.success(words.noteSaved)
        }}
      />
    </FormField>
  )
}

/**
 * One visit, opened from any list: who, when and where, its history, and what can be done with it
 * now. What can be done depends on the visit's status and on the signed-in role.
 */
export function VisitDrawer({ visitId, open, onClose }: VisitDrawerProps) {
  const app = useApp()
  const ui = useUi()
  const { state, format, now, today, me, can, run, world } = app
  const words = WORDS.visit
  const visit = state.appointments.find((entry) => entry.id === visitId)
  const patient = app.patient(visit?.patientId ?? null)
  const staff = app.person(visit?.staffId ?? null)
  const service = app.service(visit?.serviceId ?? null)
  const name = patientName(patient)

  if (visit === undefined) {
    return (
      <Drawer
        open={open}
        onOpenChange={(next) => (next ? undefined : onClose())}
        title={WORDS.status.booked}
        closeLabel={words.close}
      >
        <Text tone="secondary">{words.missing}</Text>
      </Drawer>
    )
  }

  const late = lateBy(visit, now)
  const own = visit.staffId === me.id
  const acts = can.desk || own
  const setStatus = (status: 'booked' | 'arrived' | 'completed' | 'no-show') =>
    run({
      type: 'status',
      id: visit.id,
      status,
      event: app.event(status === 'booked' ? 'restored' : status),
      label: words.said[status](name),
    })
  const restoreProblem =
    visit.status === 'cancelled'
      ? checkSlot(
          world,
          {
            clinicId: visit.clinicId,
            staffId: visit.staffId,
            day: visit.day,
            start: visit.start,
            minutes: visit.minutes,
            patientId: visit.patientId,
          },
          now,
        )
      : null

  const rebook = () => {
    onClose()
    ui.book({
      patientId: visit.patientId,
      clinicId: visit.clinicId,
      serviceId: service?.id ?? null,
      staffId: visit.staffId,
      step: 3,
    })
  }

  // Nobody arrives for, or misses, a visit on a day that has not come.
  const dayCome = visit.day <= today
  const footer = !acts ? undefined : visit.status === 'booked' ? (
    !dayCome && !can.desk ? undefined : (
      <Inline gap={3} justify="end">
        <Menu
          align="end"
          trigger={<Button variant="outline" tone="neutral" icon="overflow" label={words.more} />}
          items={[
            ...(dayCome
              ? [
                  {
                    label: words.noShow,
                    icon: 'denied' as const,
                    onSelect: () => setStatus('no-show'),
                  },
                ]
              : []),
            ...(can.desk && dayCome ? [{ kind: 'separator' as const }] : []),
            ...(can.desk
              ? [
                  {
                    label: words.cancel,
                    icon: 'delete' as const,
                    tone: 'danger' as const,
                    onSelect: () => ui.cancelVisit(visit.id),
                  },
                ]
              : []),
          ]}
        />
        {can.desk ? (
          <Button
            variant="outline"
            tone="neutral"
            icon="calendar"
            label={words.move}
            onClick={() => ui.moveVisit(visit.id)}
          />
        ) : null}
        {dayCome ? (
          <Button icon="confirm" label={words.checkIn} onClick={() => setStatus('arrived')} />
        ) : null}
      </Inline>
    )
  ) : visit.status === 'arrived' ? (
    <Inline gap={3} justify="end">
      <Button
        variant="outline"
        tone="neutral"
        label={words.undoCheckIn}
        onClick={() => setStatus('booked')}
      />
      <Button icon="confirm" label={words.complete} onClick={() => setStatus('completed')} />
    </Inline>
  ) : visit.status === 'completed' ? (
    <Inline gap={3} justify="end">
      <Button
        variant="outline"
        tone="neutral"
        label={words.reopen}
        onClick={() => setStatus('arrived')}
      />
    </Inline>
  ) : visit.status === 'no-show' ? (
    <Inline gap={3} justify="end">
      <Button
        variant="outline"
        tone="neutral"
        label={words.undoNoShow}
        onClick={() => setStatus('arrived')}
      />
    </Inline>
  ) : can.desk ? (
    <Inline gap={3} justify="end">
      <Button variant="outline" tone="neutral" label={words.bookAgain} onClick={rebook} />
      <Button
        icon="undo"
        label={words.restore}
        disabled={restoreProblem !== null}
        onClick={() => setStatus('booked')}
      />
    </Inline>
  ) : undefined

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => (next ? undefined : onClose())}
      title={name}
      description={words.description(
        service?.name ?? WORDS.common.unknownService,
        format.day(visit.day, today),
        format.span(visit.start, visit.minutes),
      )}
      closeLabel={words.close}
      footer={footer}
    >
      <Stack gap={5}>
        <Inline gap={2} align="center">
          <StatusBadge status={visit.status} late={late} />
        </Inline>
        {late >= 5 && patient !== undefined ? (
          <Alert tone="warning">{words.lateAlert(late, patient.phone)}</Alert>
        ) : null}
        {visit.status === 'cancelled' && restoreProblem !== null && can.desk ? (
          <Alert tone="info">{words.restoreRefused}</Alert>
        ) : null}
        <StaffLine
          staff={staff}
          detail={words.whereDetail(
            app.clinic(visit.clinicId)?.name ?? WORDS.common.clinic,
            app.roomName(visit.clinicId, visit.roomId),
          )}
        />
        <DescriptionList
          items={[
            {
              term: words.when,
              detail: words.whenDetail(
                format.longDay(visit.day),
                format.span(visit.start, visit.minutes),
                durationText(visit.minutes),
              ),
            },
            {
              term: words.service,
              detail:
                service === undefined
                  ? WORDS.common.unknownService
                  : words.serviceDetail(service.name, format.money(service.price)),
            },
            ...(patient === undefined
              ? []
              : [
                  {
                    term: words.patient,
                    detail: words.patientDetail(
                      WORDS.common.years(ageOn(patient.dob, today)),
                      phoneText(patient.phone),
                    ),
                  },
                ]),
            { term: words.reminder, detail: visit.reminder ? words.reminderOn : words.reminderOff },
            ...(visit.status === 'cancelled' && visit.cancelReason !== undefined
              ? [
                  {
                    term: words.cancelled,
                    detail:
                      visit.cancelNote === undefined || visit.cancelNote === ''
                        ? WORDS.cancelReasons[visit.cancelReason]
                        : `${WORDS.cancelReasons[visit.cancelReason]}. ${visit.cancelNote}`,
                  },
                ]
              : []),
          ]}
        />
        {acts ? (
          <VisitNote key={visit.id} visit={visit} />
        ) : visit.note === '' ? null : (
          <DescriptionList items={[{ term: words.note, detail: visit.note }]} />
        )}
        <Timeline
          label={words.historyLabel}
          events={[...visit.history].reverse().map((entry) => ({
            title: words.events[entry.kind],
            time: format.moment(entry.at),
            detail:
              entry.detail ??
              words.eventBy(app.person(entry.actorId)?.name ?? WORDS.common.unknownPerson),
          }))}
        />
        {patient === undefined ? null : (
          <Link href={paths.patient(patient.id)} variant="standalone">
            {`${words.record}: ${fullName(patient)}`}
          </Link>
        )}
      </Stack>
    </Drawer>
  )
}
