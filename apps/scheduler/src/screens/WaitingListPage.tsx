import { useState } from 'react'

import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DescriptionList,
  EmptyState,
  Heading,
  Inline,
  Link,
  List,
  MasterDetailPage,
  Select,
  Skeleton,
  Stack,
  Text,
  toast,
} from '@polymorph/react-ui'

import type { WaitlistEntry } from '../data/types'
import { fullName, phoneText } from '../format'
import { freeSlots, roomFor, slotKey, type Slot } from '../logic/schedule'
import { daysBetween } from '../logic/time'
import { navigate, paths } from '../router'
import { patientName } from '../shell/parts'
import { WaitDialog } from '../shell/WaitDialog'
import { useApp, useLoaded } from '../state/store'
import { WORDS } from '../words'

/**
 * The waiting list beside one person on it. The detail finds the free times that fit what the
 * person asked for, and booking one takes them off the list in the same step.
 */
export function WaitingListPage({ entryId }: { entryId: string | null }) {
  const app = useApp()
  const { state, today } = app
  const words = WORDS.waiting
  const ready = useLoaded('waitlist')
  const [clinicId, setClinicId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const shown = state.waitlist
    .filter((entry) => clinicId === null || entry.clinicId === clinicId)
    .sort((a, b) => a.added.localeCompare(b.added))
  const entry = state.waitlist.find((candidate) => candidate.id === entryId)

  return (
    <>
      <MasterDetailPage
        title={words.title}
        description={words.description(state.waitlist.length)}
        listLabel={words.list}
        backLabel={words.back}
        onBack={() => navigate(paths.waitlist)}
        emptyState={
          state.waitlist.length === 0
            ? { icon: 'time', title: words.noneTitle, description: words.noneBody }
            : { icon: 'team', title: words.pickTitle, description: words.pickBody }
        }
        actions={<Button icon="add" label={words.add} onClick={() => setAdding(true)} />}
        list={
          <Stack gap={4}>
            <Select
              aria-label={words.clinic}
              emptyOption={WORDS.common.allClinics}
              options={state.clinics.map((clinic) => ({ value: clinic.id, label: clinic.name }))}
              value={clinicId}
              onChange={setClinicId}
            />
            {!ready ? (
              <Stack gap={3}>
                {Array.from({ length: 5 }, (_, index) => (
                  <Skeleton key={index} shape="rect" size={7} />
                ))}
              </Stack>
            ) : shown.length === 0 ? (
              <Text tone="secondary">
                {state.waitlist.length === 0 ? words.noneTitle : words.noneFiltered}
              </Text>
            ) : (
              <List label={words.list}>
                {shown.map((candidate) => (
                  <List.Item
                    key={candidate.id}
                    title={patientName(app.patient(candidate.patientId))}
                    description={words.item(
                      app.service(candidate.serviceId)?.name ?? WORDS.common.unknownService,
                      daysBetween(candidate.added, today),
                    )}
                    href={paths.waiting(candidate.id)}
                    current={candidate.id === entryId}
                  />
                ))}
              </List>
            )}
          </Stack>
        }
        detail={entry === undefined || !ready ? undefined : <Waiter key={entry.id} entry={entry} />}
      />
      <WaitDialog open={adding} onClose={() => setAdding(false)} />
    </>
  )
}

function Waiter({ entry }: { entry: WaitlistEntry }) {
  const app = useApp()
  const { world, format, today, now, run } = app
  const words = WORDS.waiting
  const [removing, setRemoving] = useState(false)
  const patient = app.patient(entry.patientId)
  const service = app.service(entry.serviceId)
  const name = patientName(patient)
  const slots: Slot[] =
    service === undefined
      ? []
      : freeSlots(
          world,
          {
            clinicId: entry.clinicId,
            service,
            staffId: entry.staffId,
            from: today,
            patientId: entry.patientId,
            parts: entry.parts,
            limit: 5,
          },
          now,
        )

  const book = (slot: Slot) => {
    if (service === undefined) return
    const when = words.slot(format.day(slot.day, today), format.time(slot.start))
    const roomId = roomFor(world, { ...slot, patientId: entry.patientId })
    if (roomId === null) {
      toast({ title: words.noRoom, tone: 'warning' })
      return
    }
    run({
      type: 'book',
      appointment: {
        id: `a-n${app.clock().toString(36)}`,
        patientId: entry.patientId,
        staffId: slot.staffId,
        clinicId: slot.clinicId,
        roomId,
        serviceId: service.id,
        day: slot.day,
        start: slot.start,
        minutes: slot.minutes,
        status: 'booked',
        note: entry.note,
        reminder: patient?.consents.includes('reminders') ?? false,
        history: [app.event('booked')],
      },
      waitlistId: entry.id,
      label: words.booked(name, when),
    })
    navigate(paths.waitlist)
  }

  return (
    <Stack gap={5}>
      <Inline gap={4} align="center" justify="between" wrap>
        <Inline gap={3} align="center">
          <Avatar name={patient === undefined ? name : fullName(patient)} size="lg" />
          <Stack gap={1}>
            <Heading level={2}>{name}</Heading>
            {patient === undefined ? null : (
              <Link href={paths.patient(patient.id)} variant="standalone">
                {words.record}
              </Link>
            )}
          </Stack>
        </Inline>
        <Button
          variant="outline"
          tone="danger"
          icon="delete"
          label={words.remove}
          onClick={() => setRemoving(true)}
        />
      </Inline>
      <Card title={words.wants} headingLevel={3}>
        <DescriptionList
          items={[
            { term: words.terms.service, detail: service?.name ?? WORDS.common.unknownService },
            {
              term: words.terms.clinic,
              detail: app.clinic(entry.clinicId)?.name ?? WORDS.common.clinic,
            },
            {
              term: words.terms.staff,
              detail: app.person(entry.staffId)?.name ?? WORDS.common.anyone,
            },
            {
              term: words.terms.parts,
              detail:
                entry.parts.length === 0 ? (
                  words.anyTime
                ) : (
                  <Inline gap={2}>
                    {entry.parts.map((part) => (
                      <Badge key={part} tone="neutral">
                        {WORDS.dayParts[part]}
                      </Badge>
                    ))}
                  </Inline>
                ),
            },
            { term: words.terms.note, detail: entry.note === '' ? words.noNote : entry.note },
            { term: words.terms.added, detail: format.date(entry.added) },
            ...(patient === undefined
              ? []
              : [{ term: words.terms.phone, detail: phoneText(patient.phone) }]),
          ]}
        />
      </Card>
      <Card title={words.times} headingLevel={3}>
        {slots.length === 0 ? (
          <EmptyState icon="calendar" title={words.noTimes} headingLevel={4} />
        ) : (
          <Stack gap={3}>
            <Text size="sm" tone="secondary">
              {words.timesHelp}
            </Text>
            <List label={words.timesList}>
              {slots.map((slot) => {
                const when = words.slot(
                  format.day(slot.day, today),
                  format.span(slot.start, slot.minutes),
                )
                return (
                  <List.Item
                    key={slotKey(slot)}
                    title={when}
                    description={app.person(slot.staffId)?.name ?? WORDS.common.unknownPerson}
                    trailing={
                      <Button
                        size="sm"
                        variant="soft"
                        label={words.offer}
                        aria-label={words.offerLabel(when)}
                        onClick={() => book(slot)}
                      />
                    }
                  />
                )
              })}
            </List>
          </Stack>
        )}
      </Card>
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title={words.removeTitle(name)}
        description={words.removeBody}
        confirmLabel={words.removeConfirm}
        cancelLabel={words.removeCancel}
        tone="danger"
        onConfirm={() => {
          run({ type: 'removeWait', id: entry.id, label: words.removed(name) })
          navigate(paths.waitlist)
        }}
      />
    </Stack>
  )
}
