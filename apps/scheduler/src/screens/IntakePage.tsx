import { useState } from 'react'

import {
  Alert,
  Button,
  Card,
  Checkbox,
  CheckboxGroup,
  ConfirmDialog,
  DatePicker,
  ErrorSummary,
  FormField,
  FormPage,
  Grid,
  Input,
  PhoneInput,
  Progress,
  RadioGroup,
  Select,
  Stack,
  TagInput,
  Text,
  Textarea,
} from '@polymorph/react-ui'

import { CONDITIONS } from '../data/seed'
import { CONSENTS, type Consent, type Sex, type Smoking } from '../data/types'
import { fromDate, fullName, toDate } from '../format'
import {
  draftOf,
  INTAKE_SECTIONS,
  intakeErrors,
  nextPatientId,
  patientOf,
  sectionsDone,
  type IntakeField,
} from '../logic/intake'
import { ageOn } from '../logic/time'
import { navigate, paths } from '../router'
import { EMPTY_PATIENT_DRAFT, type PatientDraft } from '../state/reduce'
import { useApp } from '../state/store'
import { WORDS } from '../words'
import { NotFound } from './NotFound'

const SEXES: readonly Sex[] = ['female', 'male', 'other', 'unsaid']
const SMOKING: readonly Smoking[] = ['never', 'former', 'current']
const REQUIRED_CONSENTS: readonly Consent[] = ['privacy', 'treatment']
const fieldId = (field: IntakeField) => `intake-${field}`

/**
 * The intake form, for a new patient and for an existing one. The draft lives in the store, so a
 * failed submit, a visit to another page and a reload all keep what was typed. Errors appear after
 * the first submit, in a summary at the top and at each field, and then follow every change.
 */
export function IntakePage({ patientId }: { patientId?: string }) {
  const app = useApp()
  const { state, dispatch, run, today } = app
  const words = WORDS.intake
  const before = patientId === undefined ? undefined : app.patient(patientId)
  const editing = patientId !== undefined
  const held =
    state.patientDraft !== null && state.patientDraft.id === (patientId ?? null)
      ? state.patientDraft
      : null
  const [restored] = useState(held !== null)
  const [tried, setTried] = useState(false)
  const [discarding, setDiscarding] = useState(false)

  if (editing && before === undefined) {
    return (
      <NotFound
        title={words.missingTitle}
        body={words.missingBody}
        action={{ label: words.missingAction, href: paths.patients }}
      />
    )
  }

  const draft: PatientDraft =
    held ??
    (before === undefined ? { ...EMPTY_PATIENT_DRAFT, clinicId: app.clinicId } : draftOf(before))
  const set = (patch: Partial<PatientDraft>) =>
    dispatch({ type: 'patientDraft', draft: { ...draft, ...patch } })

  const found = intakeErrors(draft, state.patients, today)
  const errors = tried ? found : []
  const errorAt = (field: IntakeField) => {
    const error = errors.find((entry) => entry.field === field)
    return error === undefined ? undefined : words.errors[field]?.[error.problem]
  }
  const done = sectionsDone(found).length
  const leave = () => navigate(before === undefined ? paths.patients : paths.patient(before.id))

  const submit = () => {
    if (found.length > 0) {
      setTried(true)
      return
    }
    const id = before?.id ?? nextPatientId(state.patients)
    const patient = patientOf(draft, id, today, before)
    run({
      type: 'savePatient',
      patient,
      label: before === undefined ? words.said(fullName(patient)) : words.saved(fullName(patient)),
    })
    dispatch({ type: 'patientDraft', draft: null })
    // A booking that stopped to register its patient picks the new patient up.
    const booking = state.bookingDraft
    if (before === undefined && booking !== null && booking.patientId === null) {
      dispatch({ type: 'bookingDraft', draft: { ...booking, patientId: id, step: 1 } })
      navigate(paths.book)
      return
    }
    navigate(paths.patient(id))
  }

  const consent = (key: Consent) => (
    <FormField
      key={key}
      id={fieldId(key as IntakeField)}
      label={WORDS.consents[key].label}
      description={WORDS.consents[key].description}
      required
      error={errorAt(key as IntakeField)}
    >
      <Checkbox
        label={words.fields.agree}
        checked={draft.consents.includes(key)}
        onCheckedChange={(checked) =>
          set({
            consents:
              checked === true
                ? [...draft.consents.filter((entry) => entry !== key), key]
                : draft.consents.filter((entry) => entry !== key),
          })
        }
      />
    </FormField>
  )
  const optional = CONSENTS.filter((key) => !REQUIRED_CONSENTS.includes(key))

  return (
    <FormPage
      title={before === undefined ? words.newTitle : words.editTitle(fullName(before))}
      description={before === undefined ? words.newDescription : words.editDescription}
      backLabel={before === undefined ? words.back : words.backToRecord}
      onBack={leave}
      onSubmit={submit}
      leadingAction={
        <Button
          variant="ghost"
          tone="neutral"
          label={words.discard}
          onClick={() => (held === null ? leave() : setDiscarding(true))}
        />
      }
      actions={
        <Button
          type="submit"
          icon="confirm"
          label={before === undefined ? words.submitNew : words.submitEdit}
        />
      }
    >
      {restored ? <Alert tone="info">{words.restored}</Alert> : null}
      <Stack gap={2}>
        <Text size="sm" tone="secondary">
          {words.progress(done, INTAKE_SECTIONS.length)}
        </Text>
        <Progress
          label={words.progress(done, INTAKE_SECTIONS.length)}
          value={(done / INTAKE_SECTIONS.length) * 100}
        />
      </Stack>
      <ErrorSummary
        title={words.summary(errors.length)}
        errors={errors.map((error) => ({
          fieldId: fieldId(error.field),
          label: words.errors[error.field]?.[error.problem] ?? '',
        }))}
      />

      <Card title={words.sections.contact}>
        <Stack gap={5}>
          <Grid columns={2} gap={5}>
            <FormField
              id={fieldId('first')}
              label={words.fields.first}
              required
              error={errorAt('first')}
            >
              <Input autoComplete="off" value={draft.first} onChange={(first) => set({ first })} />
            </FormField>
            <FormField
              id={fieldId('last')}
              label={words.fields.last}
              required
              error={errorAt('last')}
            >
              <Input autoComplete="off" value={draft.last} onChange={(last) => set({ last })} />
            </FormField>
          </Grid>
          <FormField label={words.fields.preferred} description={words.fields.preferredHelp}>
            <Input
              autoComplete="off"
              value={draft.preferred}
              onChange={(preferred) => set({ preferred })}
            />
          </FormField>
          <Grid columns={2} gap={5}>
            <FormField
              id={fieldId('phone')}
              label={words.fields.phone}
              description={words.fields.phoneHelp}
              required
              error={errorAt('phone')}
            >
              <PhoneInput
                defaultCountry="GB"
                value={draft.phone}
                onChange={(phone) => set({ phone: phone ?? '' })}
              />
            </FormField>
            <FormField
              id={fieldId('email')}
              label={words.fields.email}
              description={words.fields.emailHelp}
              error={errorAt('email')}
            >
              <Input
                type="email"
                autoComplete="off"
                value={draft.email}
                onChange={(email) => set({ email })}
              />
            </FormField>
          </Grid>
          <FormField
            id={fieldId('address')}
            label={words.fields.address}
            required
            error={errorAt('address')}
          >
            <Textarea rows={2} value={draft.address} onChange={(address) => set({ address })} />
          </FormField>
          <Grid columns={2} gap={5}>
            <FormField
              id={fieldId('postcode')}
              label={words.fields.postcode}
              required
              error={errorAt('postcode')}
            >
              <Input
                autoComplete="off"
                value={draft.postcode}
                onChange={(postcode) => set({ postcode })}
              />
            </FormField>
          </Grid>
        </Stack>
      </Card>

      <Card title={words.sections.birth}>
        <Stack gap={5}>
          <Grid columns={2} gap={5}>
            <FormField
              id={fieldId('dob')}
              label={words.fields.dob}
              description={
                draft.dob !== null && draft.dob <= today
                  ? words.fields.age(WORDS.common.years(ageOn(draft.dob, today)))
                  : words.fields.dobHelp
              }
              required
              error={errorAt('dob')}
            >
              <DatePicker
                value={draft.dob === null ? null : toDate(draft.dob)}
                onChange={(value) => set({ dob: value === null ? null : fromDate(value) })}
              />
            </FormField>
          </Grid>
          <FormField id={fieldId('sex')} label={words.fields.sex} required error={errorAt('sex')}>
            <RadioGroup
              orientation="horizontal"
              options={SEXES.map((value) => ({ value, label: WORDS.sexes[value] }))}
              value={draft.sex ?? ''}
              onChange={(sex) => set({ sex: sex as Sex })}
            />
          </FormField>
        </Stack>
      </Card>

      <Card title={words.sections.emergency}>
        <Stack gap={5}>
          <Grid columns={2} gap={5}>
            <FormField
              id={fieldId('emergencyName')}
              label={words.fields.emergencyName}
              required
              error={errorAt('emergencyName')}
            >
              <Input
                autoComplete="off"
                value={draft.emergencyName}
                onChange={(emergencyName) => set({ emergencyName })}
              />
            </FormField>
            <FormField
              id={fieldId('emergencyRelation')}
              label={words.fields.emergencyRelation}
              required
              error={errorAt('emergencyRelation')}
            >
              <Select
                placeholder={words.fields.emergencyRelationPlaceholder}
                options={words.relations.map((value) => ({ value, label: value }))}
                value={draft.emergencyRelation === '' ? null : draft.emergencyRelation}
                onChange={(value) => set({ emergencyRelation: value ?? '' })}
              />
            </FormField>
            <FormField
              id={fieldId('emergencyPhone')}
              label={words.fields.emergencyPhone}
              description={words.fields.emergencyPhoneHelp}
              required
              error={errorAt('emergencyPhone')}
            >
              <PhoneInput
                defaultCountry="GB"
                value={draft.emergencyPhone}
                onChange={(emergencyPhone) => set({ emergencyPhone: emergencyPhone ?? '' })}
              />
            </FormField>
          </Grid>
        </Stack>
      </Card>

      <Card title={words.sections.medical}>
        <Stack gap={5}>
          <FormField label={words.fields.conditions} description={words.fields.conditionsHelp}>
            <CheckboxGroup
              orientation="horizontal"
              options={CONDITIONS.map((value) => ({ value, label: value }))}
              value={draft.conditions}
              onChange={(conditions) => set({ conditions })}
            />
          </FormField>
          <FormField
            id={fieldId('hasAllergies')}
            label={words.fields.hasAllergies}
            required
            error={errorAt('hasAllergies')}
          >
            <RadioGroup
              orientation="horizontal"
              options={[
                { value: 'no', label: words.fields.no },
                { value: 'yes', label: words.fields.yes },
              ]}
              value={draft.hasAllergies ?? ''}
              onChange={(value) => set({ hasAllergies: value as 'yes' | 'no' })}
            />
          </FormField>
          {draft.hasAllergies === 'yes' ? (
            <FormField
              id={fieldId('allergies')}
              label={words.fields.allergies}
              required
              error={errorAt('allergies')}
            >
              <Input
                autoComplete="off"
                value={draft.allergies}
                onChange={(allergies) => set({ allergies })}
              />
            </FormField>
          ) : null}
          <FormField label={words.fields.medications} description={words.fields.medicationsHelp}>
            <TagInput value={draft.medications} onChange={(medications) => set({ medications })} />
          </FormField>
          <FormField
            id={fieldId('smoking')}
            label={words.fields.smoking}
            required
            error={errorAt('smoking')}
          >
            <RadioGroup
              orientation="horizontal"
              options={SMOKING.map((value) => ({ value, label: WORDS.smoking[value] }))}
              value={draft.smoking ?? ''}
              onChange={(smoking) => set({ smoking: smoking as Smoking })}
            />
          </FormField>
        </Stack>
      </Card>

      <Card title={words.sections.consents}>
        <Stack gap={5}>
          <Grid columns={2} gap={5}>
            <FormField
              id={fieldId('clinicId')}
              label={words.fields.clinicId}
              description={words.fields.clinicHelp}
              required
              error={errorAt('clinicId')}
            >
              <Select
                placeholder={words.fields.clinicPlaceholder}
                options={state.clinics.map((entry) => ({ value: entry.id, label: entry.name }))}
                value={draft.clinicId}
                onChange={(clinicId) => set({ clinicId })}
              />
            </FormField>
          </Grid>
          {REQUIRED_CONSENTS.map(consent)}
          <FormField label={words.fields.optional}>
            <CheckboxGroup
              options={optional.map((key) => ({
                value: key,
                label: WORDS.consents[key].label,
                description: WORDS.consents[key].description,
              }))}
              value={draft.consents.filter((key) => optional.includes(key))}
              onChange={(chosen) =>
                set({
                  consents: [
                    ...draft.consents.filter((key) => REQUIRED_CONSENTS.includes(key)),
                    ...(chosen as Consent[]),
                  ],
                })
              }
            />
          </FormField>
        </Stack>
      </Card>

      <ConfirmDialog
        open={discarding}
        onOpenChange={setDiscarding}
        title={words.discardTitle}
        description={words.discardBody}
        confirmLabel={words.discardConfirm}
        cancelLabel={words.discardCancel}
        tone="danger"
        onConfirm={() => {
          dispatch({ type: 'patientDraft', draft: null })
          leave()
        }}
      />
    </FormPage>
  )
}
