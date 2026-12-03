import { Avatar, Badge, HoverCard, Inline, Link, Stack, Text } from '@polymorph/react-ui'

import type { Appointment, AppointmentStatus, Patient, Staff } from '../data/types'
import { fullName } from '../format'
import { byTime, holdsTime } from '../logic/schedule'
import { ageOn } from '../logic/time'
import { paths } from '../router'
import { useApp } from '../state/store'
import { WORDS } from '../words'

const STATUS_TONE: Record<AppointmentStatus, 'neutral' | 'info' | 'success' | 'danger'> = {
  booked: 'neutral',
  arrived: 'info',
  completed: 'success',
  'no-show': 'danger',
  cancelled: 'neutral',
}

/** A visit's status as a word. A booked visit that is late says how late instead. */
export function StatusBadge({ status, late = 0 }: { status: AppointmentStatus; late?: number }) {
  if (status === 'booked' && late >= 5) {
    return (
      <Badge tone="warning" icon="time">
        {WORDS.late(late)}
      </Badge>
    )
  }
  return (
    <Badge tone={STATUS_TONE[status]} variant={status === 'booked' ? 'outline' : 'soft'}>
      {WORDS.status[status]}
    </Badge>
  )
}

/** A patient's name as a link to their record, with a preview of who they are on hover and focus. */
export function PatientLink({ patient }: { patient: Patient | undefined }) {
  const { today, state, format, service } = useApp()
  if (patient === undefined) return <Text tone="secondary">{WORDS.common.unknownPatient}</Text>
  const next = state.appointments
    .filter((entry) => entry.patientId === patient.id && holdsTime(entry) && entry.day >= today)
    .sort(byTime)[0]
  return (
    <HoverCard
      content={
        <Stack gap={3}>
          <Inline gap={3} align="center">
            <Avatar name={fullName(patient)} size="lg" />
            <Stack gap={1}>
              <Text>{fullName(patient)}</Text>
              <Text size="sm" tone="secondary">
                {WORDS.patients.hover.born(format.date(patient.dob), ageOn(patient.dob, today))}
              </Text>
            </Stack>
          </Inline>
          <Text size="sm" tone="secondary">
            {next === undefined
              ? WORDS.patients.hover.noNext
              : WORDS.patients.hover.next(
                  format.day(next.day, today),
                  format.time(next.start),
                  service(next.serviceId)?.name ?? WORDS.common.unknownService,
                )}
          </Text>
          {patient.allergies === '' ? null : (
            <Inline gap={2}>
              <Badge tone="warning">{WORDS.patients.hover.allergy(patient.allergies)}</Badge>
            </Inline>
          )}
        </Stack>
      }
    >
      <Link href={paths.patient(patient.id)}>{fullName(patient)}</Link>
    </HoverCard>
  )
}

/** A member of staff as their mark and name, with their title under it. */
export function StaffLine({ staff, detail }: { staff: Staff | undefined; detail?: string }) {
  if (staff === undefined) return <Text tone="secondary">{WORDS.common.unknownPerson}</Text>
  return (
    <Inline gap={3} align="center" wrap={false}>
      <Avatar name={staff.name.replace('Dr ', '')} size="md" />
      <Stack gap={0}>
        <Text>{staff.name}</Text>
        <Text size="sm" tone="secondary">
          {detail ?? staff.title}
        </Text>
      </Stack>
    </Inline>
  )
}

/** A visit's patient as a name, for a list row that is itself the control. */
export function patientName(patient: Patient | undefined): string {
  return patient === undefined ? WORDS.common.unknownPatient : fullName(patient)
}

/** Whether a visit is the signed-in practitioner's own. */
export function isOwn(appointment: Appointment, staffId: string): boolean {
  return appointment.staffId === staffId
}
