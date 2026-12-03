import { useEffect, useRef, useState } from 'react'

import {
  Alert,
  Button,
  Card,
  Checkbox,
  ChoiceCard,
  Collapsible,
  Combobox,
  DatePicker,
  DescriptionList,
  DurationInput,
  ErrorSummary,
  FormField,
  FormPage,
  Grid,
  Heading,
  Link,
  RadioGroup,
  SegmentedControl,
  Select,
  Stack,
  Stepper,
  Text,
  Textarea,
  TimeInput,
} from '@polymorph/react-ui'

import { SERVICE_GROUPS, type ServiceGroup } from '../data/types'
import { durationText, fromDate, fromTime, fullName, phoneText, toDate, toTime } from '../format'
import {
  byTime,
  checkSlot,
  freeSlots,
  holdsTime,
  hoursOn,
  offering,
  roomFor,
  slotKey,
  type Slot,
  type SlotAsk,
} from '../logic/schedule'
import { ageOn } from '../logic/time'
import { navigate, paths } from '../router'
import { refusalText } from '../shell/refusal'
import { useUi } from '../shell/ui'
import { EMPTY_BOOKING_DRAFT, type BookingDraft } from '../state/reduce'
import { useApp } from '../state/store'
import { WORDS } from '../words'

const ID = {
  patient: 'book-patient',
  service: 'book-service',
  staff: 'book-staff',
  slot: 'book-slot',
  ownDay: 'book-own-day',
  ownStart: 'book-own-start',
  ownLength: 'book-own-length',
}

interface StepError {
  fieldId: string
  label: string
}

/**
 * The booking flow: patient, service, practitioner, time, confirmation. What has been chosen is
 * kept in the app's state, so leaving the page, or reloading it, carries on at the same step.
 */
export function BookPage() {
  const app = useApp()
  const ui = useUi()
  const { state, dispatch, world, format, now, today, run } = app
  const words = WORDS.book
  const [resumed] = useState(() => state.bookingDraft !== null && state.bookingDraft.step > 0)
  const [tried, setTried] = useState(false)
  const [taken, setTaken] = useState(false)
  const draft: BookingDraft = state.bookingDraft ?? {
    ...EMPTY_BOOKING_DRAFT,
    clinicId: app.clinicId,
  }
  const set = (patch: Partial<BookingDraft>) =>
    dispatch({ type: 'bookingDraft', draft: { ...draft, ...patch } })

  const patient = app.patient(draft.patientId)
  const clinic = app.clinic(draft.clinicId)
  const clinicId = clinic?.id ?? app.clinicId
  const service = app.service(draft.serviceId)
  const [group, setGroup] = useState<ServiceGroup>(
    service?.group ?? app.person(draft.staffId)?.groups[0] ?? 'general',
  )
  const people = service === undefined ? [] : offering(world, service, clinicId)
  const staffId = draft.staffId === 'any' || draft.staffId === null ? null : draft.staffId
  const from = draft.day ?? today
  const minutes = draft.ownMinutes ?? service?.minutes ?? 15

  const found: Slot[] =
    service === undefined || draft.step < 2
      ? []
      : freeSlots(
          world,
          { clinicId, service, staffId, from, patientId: draft.patientId, limit: 8 },
          now,
        )
  const chosen = found.find((slot) => slotKey(slot) === draft.slot)

  /** The time typed by hand, with the practitioner who can take it, and why it is refused if it is. */
  const own = (() => {
    if (!draft.own || draft.day === null || draft.ownStart === null) return null
    const candidates = staffId === null ? people.map((person) => person.id) : [staffId]
    let first: { ask: SlotAsk; refusal: string } | null = null
    for (const candidate of candidates) {
      const ask: SlotAsk = {
        clinicId,
        staffId: candidate,
        day: draft.day,
        start: draft.ownStart,
        minutes,
        patientId: draft.patientId,
      }
      const problem = checkSlot(world, ask, now)
      if (problem === null) return { ask, refusal: null }
      first ??= { ask, refusal: refusalText(problem, app, ask) }
    }
    return first
  })()

  const picked: Slot | null = draft.own
    ? own !== null && own.refusal === null
      ? { ...own.ask, minutes }
      : null
    : (chosen ?? null)

  const errorsOf = (step: number): StepError[] => {
    if (step === 0) {
      return patient === undefined ? [{ fieldId: ID.patient, label: words.patient.required }] : []
    }
    if (step === 1) {
      if (service === undefined) return [{ fieldId: ID.service, label: words.service.required }]
      return people.length === 0
        ? [
            {
              fieldId: ID.service,
              label: words.service.nobody(clinic?.name ?? WORDS.common.clinic, service.name),
            },
          ]
        : []
    }
    if (step === 2) {
      return draft.staffId === null ? [{ fieldId: ID.staff, label: words.staff.required }] : []
    }
    if (step === 3) {
      if (!draft.own) {
        return chosen === undefined ? [{ fieldId: ID.slot, label: words.time.required }] : []
      }
      const errors: StepError[] = []
      if (draft.day === null) errors.push({ fieldId: ID.ownDay, label: words.time.ownDayRequired })
      if (draft.ownStart === null) {
        errors.push({ fieldId: ID.ownStart, label: words.time.ownStartRequired })
      }
      if (minutes <= 0) errors.push({ fieldId: ID.ownLength, label: words.time.ownLengthRequired })
      if (own !== null && own.refusal !== null) {
        errors.push({ fieldId: ID.ownStart, label: own.refusal })
      }
      return errors
    }
    return []
  }
  const errors = tried ? errorsOf(draft.step) : []
  const errorAt = (fieldId: string) => errors.find((error) => error.fieldId === fieldId)?.label

  const goTo = (step: number) => {
    setTried(false)
    setTaken(false)
    set({ step })
  }

  // A step's fields replace the last step's, which takes the focus with them. The new step's
  // first field takes it, so the keyboard carries on from where the flow is.
  const drawn = useRef(draft.step)
  useEffect(() => {
    if (drawn.current === draft.step) return
    drawn.current = draft.step
    document
      .querySelector<HTMLElement>(
        'main form :is(input:not([type="hidden"]), [role="radio"], [role="combobox"], textarea)',
      )
      ?.focus()
  }, [draft.step])

  const submit = () => {
    if (errorsOf(draft.step).length > 0) {
      setTried(true)
      return
    }
    if (draft.step < 4) {
      goTo(draft.step + 1)
      return
    }
    if (patient === undefined || service === undefined || picked === null) return
    // The diary may have changed since the time was chosen, so it is checked once more.
    const ask: SlotAsk = { ...picked, patientId: patient.id }
    const roomId = roomFor(world, ask)
    if (checkSlot(world, ask, now) !== null || roomId === null) {
      setTaken(true)
      set({ step: 3, slot: null })
      return
    }
    const id = `a-n${app.clock().toString(36)}`
    run({
      type: 'book',
      appointment: {
        id,
        patientId: patient.id,
        staffId: picked.staffId,
        clinicId,
        roomId,
        serviceId: service.id,
        day: picked.day,
        start: picked.start,
        minutes: picked.minutes,
        status: 'booked',
        note: draft.note.trim(),
        reminder: draft.reminder && patient.consents.includes('reminders'),
        history: [app.event('booked')],
      },
      waitlistId: draft.waitlistId,
      label: words.said(
        fullName(patient),
        format.day(picked.day, today),
        format.time(picked.start),
      ),
    })
    dispatch({ type: 'bookingDraft', draft: null })
    navigate(paths.calendar('day', picked.day))
    ui.openVisit(id)
  }

  const nextVisit =
    patient === undefined
      ? undefined
      : state.appointments
          .filter(
            (entry) => entry.patientId === patient.id && holdsTime(entry) && entry.day >= today,
          )
          .sort(byTime)[0]
  const hours = clinic === undefined || draft.day === null ? null : hoursOn(clinic, draft.day)

  return (
    <FormPage
      title={words.title}
      description={words.description}
      backLabel={words.back}
      onBack={() => navigate(paths.calendar())}
      onSubmit={submit}
      leadingAction={
        <Button
          variant="ghost"
          tone="neutral"
          icon="refresh"
          label={words.startAgain}
          onClick={() => {
            setTried(false)
            setTaken(false)
            dispatch({
              type: 'bookingDraft',
              draft: { ...EMPTY_BOOKING_DRAFT, clinicId: app.clinicId },
            })
          }}
        />
      }
      actions={
        <>
          {draft.step === 0 ? null : (
            <Button
              variant="outline"
              tone="neutral"
              icon="back"
              label={words.previous}
              onClick={() => goTo(draft.step - 1)}
            />
          )}
          {draft.step === 4 ? (
            <Button type="submit" icon="confirm" label={words.submit} />
          ) : (
            <Button type="submit" trailingIcon="forward" label={words.next} />
          )}
        </>
      }
    >
      <Stepper
        steps={words.steps.map((label, index) => ({
          label,
          error: index === draft.step && errors.length > 0,
        }))}
        activeIndex={draft.step}
        onStepSelect={goTo}
      />
      {resumed && draft.step > 0 ? <Alert tone="info">{words.resumed}</Alert> : null}
      {taken ? <Alert tone="warning">{words.confirm.taken}</Alert> : null}
      <ErrorSummary title={words.errors} errors={errors} />

      {draft.step === 0 ? (
        <Card title={words.patient.title}>
          <Stack gap={5}>
            <FormField
              id={ID.patient}
              label={words.patient.field}
              description={words.patient.help}
              required
              error={errorAt(ID.patient)}
            >
              <Combobox
                clearable
                placeholder={words.patient.placeholder}
                emptyMessage={words.patient.none}
                options={state.patients.map((entry) => ({
                  value: entry.id,
                  label: fullName(entry),
                  description: words.patient.option(format.date(entry.dob), phoneText(entry.phone)),
                }))}
                value={draft.patientId}
                onChange={(patientId) => set({ patientId })}
              />
            </FormField>
            {patient === undefined ? (
              <Stack gap={2}>
                <Text size="sm" tone="secondary">
                  {words.patient.registerHelp}
                </Text>
                <Link href={paths.newPatient} variant="standalone">
                  {words.patient.register}
                </Link>
              </Stack>
            ) : (
              <DescriptionList
                orientation="horizontal"
                items={[
                  {
                    term: words.patient.born,
                    detail: words.patient.bornDetail(
                      format.date(patient.dob),
                      WORDS.common.years(ageOn(patient.dob, today)),
                    ),
                  },
                  { term: words.patient.phone, detail: phoneText(patient.phone) },
                  {
                    term: words.patient.clinic,
                    detail: app.clinic(patient.clinicId)?.name ?? WORDS.common.clinic,
                  },
                  {
                    term: words.patient.allergies,
                    detail:
                      patient.allergies === '' ? words.patient.noAllergies : patient.allergies,
                  },
                  {
                    term: words.patient.next,
                    detail:
                      nextVisit === undefined
                        ? words.patient.noNext
                        : words.patient.nextDetail(
                            app.service(nextVisit.serviceId)?.name ?? WORDS.common.unknownService,
                            format.day(nextVisit.day, today),
                            format.time(nextVisit.start),
                          ),
                  },
                ]}
              />
            )}
          </Stack>
        </Card>
      ) : null}

      {draft.step === 1 ? (
        <Card title={words.service.title}>
          <Stack gap={5}>
            <FormField label={words.service.clinic}>
              <Select
                options={state.clinics.map((entry) => ({ value: entry.id, label: entry.name }))}
                value={clinicId}
                onChange={(value) =>
                  value === null ? undefined : set({ clinicId: value, staffId: 'any', slot: null })
                }
              />
            </FormField>
            <SegmentedControl
              label={words.service.group}
              options={SERVICE_GROUPS.map((value) => ({ value, label: WORDS.groups[value] }))}
              value={group}
              onChange={(value) => setGroup(value as ServiceGroup)}
            />
            <FormField
              id={ID.service}
              label={words.service.field}
              required
              error={errorAt(ID.service)}
            >
              <RadioGroup
                options={state.services
                  .filter((entry) => entry.group === group)
                  .map((entry) => ({
                    value: entry.id,
                    label: words.service.option(
                      entry.name,
                      durationText(entry.minutes),
                      format.money(entry.price),
                    ),
                  }))}
                value={service?.group === group ? service.id : ''}
                onChange={(serviceId) => {
                  // A practitioner already chosen is kept when they offer the new service.
                  const next = state.services.find((entry) => entry.id === serviceId)
                  const keeps =
                    next !== undefined &&
                    offering(world, next, clinicId).some((person) => person.id === draft.staffId)
                  set({
                    serviceId,
                    staffId: keeps ? draft.staffId : 'any',
                    slot: null,
                    ownMinutes: null,
                  })
                }}
              />
            </FormField>
          </Stack>
        </Card>
      ) : null}

      {draft.step === 2 && service !== undefined ? (
        <Card title={words.staff.title}>
          <FormField id={ID.staff} label={words.staff.field} required error={errorAt(ID.staff)}>
            <RadioGroup
              options={[
                { value: 'any', label: `${words.staff.any} · ${words.staff.anyHelp}` },
                ...people.map((person) => {
                  const next = freeSlots(
                    world,
                    {
                      clinicId,
                      service,
                      staffId: person.id,
                      from: today,
                      patientId: draft.patientId,
                      limit: 1,
                    },
                    now,
                  )[0]
                  return {
                    value: person.id,
                    label: words.staff.option(
                      `${person.name}, ${person.title}`,
                      next === undefined
                        ? words.staff.noFree
                        : words.staff.nextFree(
                            format.day(next.day, today),
                            format.time(next.start),
                          ),
                    ),
                  }
                }),
              ]}
              value={draft.staffId ?? ''}
              onChange={(value) => set({ staffId: value, slot: null })}
            />
          </FormField>
        </Card>
      ) : null}

      {draft.step === 3 && service !== undefined ? (
        <Card title={words.time.title}>
          <Stack gap={5}>
            {draft.own ? null : (
              <>
                <FormField label={words.time.from} description={words.time.fromHelp}>
                  <DatePicker
                    value={toDate(from)}
                    minValue={toDate(today) ?? undefined}
                    locale={format.locale}
                    firstDayOfWeek={format.firstDay}
                    isDateUnavailable={(date) =>
                      clinic !== undefined && hoursOn(clinic, date.toString()) === null
                    }
                    onChange={(value) => set({ day: fromDate(value), slot: null })}
                  />
                </FormField>
                {found.length === 0 ? (
                  <Alert tone="warning" title={words.time.noneTitle}>
                    {words.time.none}
                  </Alert>
                ) : (
                  <FormField
                    id={ID.slot}
                    label={words.time.found}
                    description={words.time.foundHelp(service.name, durationText(service.minutes))}
                    required
                    error={errorAt(ID.slot)}
                  >
                    <ChoiceCard
                      label={words.time.found}
                      mode="single"
                      columns={2}
                      options={found.map((slot) => ({
                        value: slotKey(slot),
                        label: words.time.slot(
                          format.day(slot.day, today),
                          format.time(slot.start),
                        ),
                        description: app.person(slot.staffId)?.name ?? WORDS.common.unknownPerson,
                      }))}
                      value={draft.slot ?? ''}
                      onChange={(slot) => set({ slot })}
                    />
                  </FormField>
                )}
              </>
            )}
            <Collapsible
              label={words.time.own}
              open={draft.own}
              onOpenChange={(open) => {
                setTried(false)
                set({ own: open, day: draft.day ?? from })
              }}
            >
              <Stack gap={5}>
                <Grid columns={2} gap={5}>
                  <FormField
                    id={ID.ownDay}
                    label={words.time.ownDay}
                    required
                    error={errorAt(ID.ownDay)}
                  >
                    <DatePicker
                      value={toDate(draft.day)}
                      minValue={toDate(today) ?? undefined}
                      locale={format.locale}
                      firstDayOfWeek={format.firstDay}
                      onChange={(value) => set({ day: fromDate(value) })}
                    />
                  </FormField>
                  <FormField
                    id={ID.ownStart}
                    label={words.time.ownStart}
                    required
                    error={errorAt(ID.ownStart)}
                  >
                    <TimeInput
                      value={toTime(draft.ownStart)}
                      hourCycle={format.hourCycle}
                      locale={format.locale}
                      onChange={(value) => set({ ownStart: fromTime(value) })}
                    />
                  </FormField>
                </Grid>
                <FormField
                  id={ID.ownLength}
                  label={words.time.ownLength}
                  description={words.time.ownLengthHelp}
                  error={errorAt(ID.ownLength)}
                >
                  <DurationInput
                    units={['hours', 'minutes']}
                    min={300}
                    max={14400}
                    locale={format.locale}
                    value={minutes * 60}
                    onChange={(seconds) =>
                      set({ ownMinutes: seconds === null ? null : Math.round(seconds / 60) })
                    }
                  />
                </FormField>
                {clinic === undefined || draft.day === null ? null : (
                  <Text size="sm" tone="secondary">
                    {hours === null
                      ? words.time.ownClosed(clinic.name)
                      : words.time.ownHours(
                          clinic.name,
                          format.span(hours.open, hours.close - hours.open),
                        )}
                  </Text>
                )}
              </Stack>
            </Collapsible>
          </Stack>
        </Card>
      ) : null}

      {draft.step === 4 && patient !== undefined && service !== undefined && picked !== null ? (
        <Card title={words.confirm.title}>
          <Stack gap={5}>
            <DescriptionList
              orientation="horizontal"
              items={[
                { term: words.confirm.patient, detail: fullName(patient) },
                {
                  term: words.confirm.service,
                  detail: words.confirm.serviceDetail(service.name, durationText(picked.minutes)),
                },
                {
                  term: words.confirm.with,
                  detail: app.person(picked.staffId)?.name ?? WORDS.common.unknownPerson,
                },
                {
                  term: words.confirm.when,
                  detail: words.confirm.whenDetail(
                    format.longDay(picked.day),
                    format.span(picked.start, picked.minutes),
                  ),
                },
                {
                  term: words.confirm.where,
                  detail: WORDS.visit.whereDetail(
                    clinic?.name ?? WORDS.common.clinic,
                    app.roomName(clinicId, roomFor(world, { ...picked, patientId: patient.id })),
                  ),
                },
                { term: words.confirm.price, detail: format.money(service.price) },
              ]}
            />
            {draft.waitlistId === null ? null : (
              <Alert tone="info">{words.confirm.fromWaitlist}</Alert>
            )}
            <FormField label={words.confirm.note}>
              <Textarea
                rows={2}
                autosize
                placeholder={words.confirm.notePlaceholder}
                value={draft.note}
                onChange={(note) => set({ note })}
              />
            </FormField>
            <FormField
              label={words.confirm.reminder}
              description={
                patient.consents.includes('reminders') ? undefined : words.confirm.reminderOff
              }
            >
              <Checkbox
                checked={draft.reminder && patient.consents.includes('reminders')}
                disabled={!patient.consents.includes('reminders')}
                onCheckedChange={(checked) => set({ reminder: checked === true })}
              />
            </FormField>
          </Stack>
        </Card>
      ) : null}
      {draft.step === 4 && picked === null ? (
        <Stack gap={3}>
          <Heading level={2}>{words.time.noneTitle}</Heading>
          <Text tone="secondary">{words.confirm.taken}</Text>
        </Stack>
      ) : null}
    </FormPage>
  )
}
