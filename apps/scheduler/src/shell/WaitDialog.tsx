import { useState } from 'react'

import {
  Button,
  CheckboxGroup,
  Combobox,
  Dialog,
  FormField,
  Grid,
  Select,
  Stack,
  Textarea,
} from '@polymorph/react-ui'

import { DAY_PARTS, SERVICE_GROUPS, type DayPart } from '../data/types'
import { fullName } from '../format'
import { offering } from '../logic/schedule'
import { useApp } from '../state/store'
import { WORDS } from '../words'

export interface WaitDialogProps {
  open: boolean
  onClose: () => void
  /** The patient the entry is for, when the dialog is opened from their record. */
  patientId?: string
}

/** Adds a patient to the waiting list with what they want and when they can come. */
export function WaitDialog({ open, onClose, patientId: given }: WaitDialogProps) {
  const app = useApp()
  const { state, world, today, run } = app
  const words = WORDS.waitDialog
  const [patientId, setPatientId] = useState<string | null>(given ?? null)
  const [clinicId, setClinicId] = useState(app.clinicId)
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [staffId, setStaffId] = useState<string | null>(null)
  const [parts, setParts] = useState<DayPart[]>([])
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)
  const service = app.service(serviceId)
  const people = service === undefined ? [] : offering(world, service, clinicId)
  const duplicate = state.waitlist.some(
    (entry) =>
      entry.patientId === patientId && entry.serviceId === serviceId && entry.clinicId === clinicId,
  )

  const close = () => {
    setPatientId(given ?? null)
    setServiceId(null)
    setStaffId(null)
    setParts([])
    setNote('')
    setTried(false)
    onClose()
  }

  const confirm = () => {
    const patient = app.patient(patientId)
    if (patient === undefined || service === undefined || duplicate) {
      setTried(true)
      return
    }
    run({
      type: 'addWait',
      entry: {
        id: `w-n${app.clock().toString(36)}`,
        patientId: patient.id,
        clinicId,
        serviceId: service.id,
        staffId: people.some((person) => person.id === staffId) ? staffId : null,
        parts: DAY_PARTS.filter((part) => parts.includes(part)),
        note: note.trim(),
        added: today,
      },
      label: words.said(fullName(patient)),
    })
    close()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? undefined : close())}
      title={words.title}
      description={words.description}
      closeLabel={WORDS.common.close}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={words.keep} onClick={close} />
          <Button label={words.confirm} onClick={confirm} />
        </>
      }
    >
      <Stack gap={5}>
        {given === undefined ? (
          <FormField
            label={words.patient}
            required
            error={tried && patientId === null ? words.patientRequired : undefined}
          >
            <Combobox
              placeholder={words.patientPlaceholder}
              emptyMessage={words.patientNone}
              options={state.patients.map((entry) => ({
                value: entry.id,
                label: fullName(entry),
                description: entry.phone,
              }))}
              value={patientId}
              onChange={setPatientId}
            />
          </FormField>
        ) : null}
        <Grid columns={2} gap={5}>
          <FormField label={words.clinic}>
            <Select
              options={state.clinics.map((entry) => ({ value: entry.id, label: entry.name }))}
              value={clinicId}
              onChange={(value) => (value === null ? undefined : setClinicId(value))}
            />
          </FormField>
          <FormField
            label={words.service}
            required
            error={
              !tried
                ? undefined
                : service === undefined
                  ? words.serviceRequired
                  : duplicate
                    ? words.duplicate
                    : undefined
            }
          >
            <Select
              placeholder={words.servicePlaceholder}
              options={SERVICE_GROUPS.map((group) => ({
                label: WORDS.groups[group],
                options: state.services
                  .filter((entry) => entry.group === group)
                  .map((entry) => ({ value: entry.id, label: entry.name })),
              }))}
              value={serviceId}
              onChange={setServiceId}
            />
          </FormField>
        </Grid>
        {people.length === 0 ? null : (
          <FormField label={words.staff}>
            <Select
              emptyOption={WORDS.common.anyone}
              options={people.map((person) => ({ value: person.id, label: person.name }))}
              value={people.some((person) => person.id === staffId) ? staffId : null}
              onChange={setStaffId}
            />
          </FormField>
        )}
        <FormField label={words.parts} description={words.partsHelp}>
          <CheckboxGroup
            orientation="horizontal"
            options={DAY_PARTS.map((part) => ({ value: part, label: WORDS.dayParts[part] }))}
            value={parts}
            onChange={(values) => setParts(values as DayPart[])}
          />
        </FormField>
        <FormField label={words.note}>
          <Textarea rows={2} placeholder={words.notePlaceholder} value={note} onChange={setNote} />
        </FormField>
      </Stack>
    </Dialog>
  )
}
