import { useId, useState } from 'react'

import {
  Button,
  Combobox,
  DatePicker,
  Drawer,
  ErrorSummary,
  FormField,
  Grid,
  Input,
  NumberInput,
  Select,
  Stack,
} from '@polymorph/react-ui'

import { FORECASTS, isOpen, OPEN_STAGES, SOURCES, type Deal } from '../data/types'
import { FORMAT } from '../format'
import type { DealDraft } from '../state/state'
import { useApp } from '../state/store'
import { COMMON, FORECAST_LABEL, FORM, SOURCE_LABEL, STAGE_LABEL } from '../words'
import { calendarOf, dayOfCalendar } from './dates'

export interface DealFormProps {
  /** The deal being edited, or `null` for a new one. */
  deal: Deal | null
  /** What a new deal starts with: the account it was started from, or the board's column. */
  preset: Partial<DealDraft>
  onClose: () => void
  onSave: (draft: DealDraft) => void
}

type Errors = Partial<Record<'name' | 'account' | 'value' | 'close', string>>

/**
 * The deal form, in a drawer so the page behind stays where it was. It checks on save, names
 * every fault at the top, and keeps what was typed.
 */
export function DealForm({ deal, preset, onClose, onSave }: DealFormProps) {
  const { state, reps, me, today } = useApp()
  const ids = useId()
  const [name, setName] = useState(deal?.name ?? preset.name ?? '')
  const [accountId, setAccountId] = useState<string | null>(
    deal?.accountId ?? preset.accountId ?? null,
  )
  const [ownerId, setOwnerId] = useState(
    deal?.ownerId ?? preset.ownerId ?? (me.role === 'rep' ? me.id : (reps[0]?.id ?? '')),
  )
  const [value, setValue] = useState<number | null>(deal?.value ?? null)
  const [stage, setStage] = useState(
    deal !== null && isOpen(deal) ? deal.stage : (preset.stage ?? 'lead'),
  )
  const [forecast, setForecast] = useState(deal?.forecast ?? 'pipeline')
  const [close, setClose] = useState<number | null>(deal?.close ?? today + 45)
  const [source, setSource] = useState(deal?.source ?? 'inbound')
  const [nextStep, setNextStep] = useState(deal?.nextStep ?? '')
  const [nextStepDay, setNextStepDay] = useState<number | null>(deal?.nextStepDay ?? null)
  // The faults as the last attempt to save found them. They change on the next attempt and not
  // while a field is corrected, so the save button does not move under the press that follows.
  const [shown, setShown] = useState<Errors>({})

  const errors: Errors = {
    ...(name.trim() === '' ? { name: FORM.errors.name } : {}),
    ...(accountId === null ? { account: FORM.errors.account } : {}),
    ...(value === null || value <= 0 ? { value: FORM.errors.value } : {}),
    ...(close === null ? { close: FORM.errors.close } : {}),
  }
  const fieldId = (field: string) => `${ids}-${field}`
  const closedDeal = deal !== null && !isOpen(deal)

  const save = () => {
    setShown(errors)
    if (Object.keys(errors).length > 0 || accountId === null || value === null || close === null)
      return
    onSave({
      name: name.trim(),
      accountId,
      ownerId,
      value,
      stage: stage as DealDraft['stage'],
      forecast,
      close,
      source,
      nextStep: nextStep.trim(),
      nextStepDay,
    })
  }

  return (
    <Drawer
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      size="lg"
      title={deal === null ? FORM.createTitle : FORM.editTitle}
      description={FORM.description}
      closeLabel={COMMON.close}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={COMMON.cancel} onClick={onClose} />
          <Button label={deal === null ? FORM.create : FORM.save} onClick={save} />
        </>
      }
    >
      <Stack gap={4}>
        {Object.keys(shown).length > 0 ? (
          <ErrorSummary
            title={FORM.errors.title}
            errors={(Object.keys(shown) as (keyof Errors)[]).map((field) => ({
              label: shown[field] ?? '',
              fieldId: fieldId(field),
            }))}
          />
        ) : null}
        <FormField id={fieldId('account')} label={FORM.account} error={shown.account} required>
          <Combobox
            options={state.accounts.map((account) => ({
              value: account.id,
              label: account.name,
              description: account.city,
            }))}
            value={accountId}
            onChange={(next) => {
              setAccountId(next)
              const account = state.accounts.find((candidate) => candidate.id === next)
              // A new deal takes its account's name and owner until the person writes their own.
              if (account !== undefined && deal === null) {
                if (name.trim() === '') setName(`${account.name}: `)
                setOwnerId(account.ownerId)
              }
            }}
            placeholder={FORM.accountPlaceholder}
            emptyMessage={FORM.accountEmpty}
          />
        </FormField>
        <FormField id={fieldId('name')} label={FORM.name} error={shown.name} required>
          <Input value={name} onChange={setName} placeholder={FORM.namePlaceholder} />
        </FormField>
        <Grid columns={2} gap={4}>
          <FormField id={fieldId('value')} label={FORM.value} error={shown.value} required>
            <NumberInput value={value} onChange={setValue} min={0} step={500} prefix="$" />
          </FormField>
          <FormField id={fieldId('close')} label={FORM.close} error={shown.close} required>
            <DatePicker
              locale={FORMAT.locale}
              value={close === null ? null : calendarOf(close)}
              onChange={(next) => setClose(next === null ? null : dayOfCalendar(next))}
            />
          </FormField>
          {closedDeal ? null : (
            <FormField label={FORM.stage}>
              <Select
                options={OPEN_STAGES.map((option) => ({
                  value: option,
                  label: STAGE_LABEL[option],
                }))}
                value={stage}
                onChange={(next) => {
                  if (next !== null) setStage(next as DealDraft['stage'])
                }}
              />
            </FormField>
          )}
          {closedDeal ? null : (
            <FormField label={FORM.forecast}>
              <Select
                options={FORECASTS.map((option) => ({
                  value: option,
                  label: FORECAST_LABEL[option],
                }))}
                value={forecast}
                onChange={(next) => {
                  if (next !== null) setForecast(next as DealDraft['forecast'])
                }}
              />
            </FormField>
          )}
          <FormField label={FORM.owner}>
            <Select
              options={reps.map((rep) => ({ value: rep.id, label: rep.name }))}
              value={ownerId}
              onChange={(next) => {
                if (next !== null) setOwnerId(next)
              }}
            />
          </FormField>
          <FormField label={FORM.source}>
            <Select
              options={SOURCES.map((option) => ({ value: option, label: SOURCE_LABEL[option] }))}
              value={source}
              onChange={(next) => {
                if (next !== null) setSource(next as DealDraft['source'])
              }}
            />
          </FormField>
        </Grid>
        {closedDeal ? null : (
          <Grid columns={2} gap={4}>
            <FormField label={FORM.nextStep}>
              <Input value={nextStep} onChange={setNextStep} />
            </FormField>
            <FormField label={FORM.nextStepDay}>
              <DatePicker
                locale={FORMAT.locale}
                clearable
                value={nextStepDay === null ? null : calendarOf(nextStepDay)}
                onChange={(next) => setNextStepDay(next === null ? null : dayOfCalendar(next))}
              />
            </FormField>
          </Grid>
        )}
      </Stack>
    </Drawer>
  )
}
