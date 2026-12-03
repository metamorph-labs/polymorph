import { useState } from 'react'

import {
  Button,
  Dialog,
  FormField,
  List,
  RadioGroup,
  Stack,
  Text,
  Textarea,
} from '@polymorph/react-ui'

import { CANCEL_REASONS, type Appointment, type CancelReason } from '../data/types'
import { waitersFor } from '../logic/schedule'
import { daysBetween } from '../logic/time'
import { useApp } from '../state/store'
import { WORDS } from '../words'
import { patientName } from './parts'

export interface CancelDialogProps {
  visit: Appointment | undefined
  open: boolean
  onClose: () => void
  /** Called with the visit once it is cancelled. */
  onCancelled: (visit: Appointment) => void
}

/** Asks why a visit is being cancelled, then cancels it. The reason is kept with the visit. */
export function CancelDialog({ visit, open, onClose, onCancelled }: CancelDialogProps) {
  const app = useApp()
  const { format, today, run } = app
  const words = WORDS.cancelVisit
  const [reason, setReason] = useState<CancelReason | null>(null)
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)
  const name = patientName(app.patient(visit?.patientId ?? null))
  const reasonError = tried && reason === null ? words.reasonRequired : undefined
  const noteError =
    tried && reason === 'other' && note.trim() === '' ? words.noteRequired : undefined

  const close = () => {
    setReason(null)
    setNote('')
    setTried(false)
    onClose()
  }

  const confirm = () => {
    if (visit === undefined) return
    if (reason === null || (reason === 'other' && note.trim() === '')) {
      setTried(true)
      return
    }
    run({
      type: 'cancel',
      id: visit.id,
      reason,
      note: note.trim(),
      event: app.event('cancelled', WORDS.cancelReasons[reason]),
      label: words.said(name),
    })
    close()
    onCancelled(visit)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? undefined : close())}
      title={words.title}
      description={
        visit === undefined
          ? undefined
          : words.description(name, format.day(visit.day, today), format.time(visit.start))
      }
      closeLabel={WORDS.common.close}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={words.keep} onClick={close} />
          <Button tone="danger" label={words.confirm} onClick={confirm} />
        </>
      }
    >
      <Stack gap={5}>
        <FormField label={words.reason} required error={reasonError}>
          <RadioGroup
            options={CANCEL_REASONS.map((value) => ({ value, label: WORDS.cancelReasons[value] }))}
            value={reason ?? ''}
            onChange={(value) => setReason(value as CancelReason)}
          />
        </FormField>
        <FormField
          label={words.note}
          description={words.noteHelp}
          required={reason === 'other'}
          error={noteError}
        >
          <Textarea rows={2} value={note} onChange={setNote} />
        </FormField>
      </Stack>
    </Dialog>
  )
}

export interface OfferDialogProps {
  /** The cancelled visit whose time is free again. */
  freed: Appointment | undefined
  open: boolean
  onClose: () => void
}

/** Offers a freed time to the people on the waiting list it fits. Offering it books it. */
export function OfferDialog({ freed, open, onClose }: OfferDialogProps) {
  const app = useApp()
  const { state, world, format, today, run } = app
  const words = WORDS.offer
  const waiters = freed === undefined ? [] : waitersFor(world, state.waitlist, freed)
  const who = app.person(freed?.staffId ?? null)?.name ?? WORDS.common.unknownPerson

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? undefined : onClose())}
      title={words.title}
      description={
        freed === undefined
          ? undefined
          : words.description(
              format.day(freed.day, today),
              format.span(freed.start, freed.minutes),
              who,
            )
      }
      closeLabel={WORDS.common.close}
      footer={<Button variant="ghost" tone="neutral" label={words.skip} onClick={onClose} />}
    >
      {waiters.length === 0 || freed === undefined ? (
        <Text tone="secondary">{WORDS.today.waitlistEmpty}</Text>
      ) : (
        <List label={words.list}>
          {waiters.map((entry) => {
            const name = patientName(app.patient(entry.patientId))
            const service = app.service(entry.serviceId)
            return (
              <List.Item
                key={entry.id}
                title={name}
                description={words.detail(
                  service?.name ?? WORDS.common.unknownService,
                  daysBetween(entry.added, today),
                )}
                trailing={
                  <Button
                    size="sm"
                    variant="soft"
                    label={words.give}
                    aria-label={words.giveLabel(name)}
                    onClick={() => {
                      run({
                        type: 'book',
                        appointment: {
                          id: `a-n${app.clock().toString(36)}`,
                          patientId: entry.patientId,
                          staffId: freed.staffId,
                          clinicId: freed.clinicId,
                          roomId: freed.roomId,
                          serviceId: entry.serviceId,
                          day: freed.day,
                          start: freed.start,
                          minutes: service?.minutes ?? freed.minutes,
                          status: 'booked',
                          note: entry.note,
                          reminder: true,
                          history: [app.event('booked')],
                        },
                        waitlistId: entry.id,
                        label: words.said(name, format.time(freed.start)),
                      })
                      onClose()
                    }}
                  />
                }
              />
            )
          })}
        </List>
      )}
    </Dialog>
  )
}
