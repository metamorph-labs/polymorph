import { useState } from 'react'

import {
  Button,
  ErrorSummary,
  FormField,
  FormPage,
  MultiSelect,
  RadioGroup,
  Select,
  Stack,
  Textarea,
  Input,
  toast,
} from '@polymorph/react-ui'

import { SERVICES } from '../data/catalog'
import { ENVIRONMENTS, type EnvId, type Severity } from '../data/types'
import { navigate, paths, useQuery } from '../router'
import { useApp } from '../state/store'
import { ENV_LABEL, NEW_INCIDENT, SEVERITY_HELP, SEVERITY_LABEL } from '../words'

const IDS = {
  title: 'incident-title',
  services: 'incident-services',
  summary: 'incident-summary',
} as const
type Field = keyof typeof IDS
const SEVERITIES: readonly Severity[] = ['sev1', 'sev2', 'sev3']

/** The form that declares an incident. It asks for little, because the page is used in a hurry. */
export function NewIncidentPage() {
  const { state, service, declare } = useApp()
  const asked = useQuery('service')
  const [title, setTitle] = useState('')
  const [severity, setSeverity] = useState<Severity>('sev2')
  const [env, setEnv] = useState<EnvId>(state.env)
  const [serviceIds, setServiceIds] = useState<string[]>(
    asked !== null && service(asked) !== undefined ? [asked] : [],
  )
  const [summary, setSummary] = useState('')
  const [tried, setTried] = useState(false)
  const words = NEW_INCIDENT

  const faults: Partial<Record<Field, string>> = {}
  if (title.trim() === '') faults.title = words.errors.title
  if (serviceIds.length === 0) faults.services = words.errors.services
  if (summary.trim() === '') faults.summary = words.errors.summary
  const shown = tried ? faults : {}

  const submit = () => {
    setTried(true)
    if (Object.keys(faults).length > 0) return
    const id = declare({ title, severity, env, serviceIds, summary })
    toast.warning(words.declared(id))
    navigate(paths.incident(id))
  }

  return (
    <FormPage
      title={words.title}
      description={words.description}
      backLabel={words.back}
      onBack={() => navigate(paths.incidents)}
      onSubmit={submit}
      actions={
        <>
          <Button
            variant="ghost"
            tone="neutral"
            label={words.cancel}
            onClick={() => navigate(paths.incidents)}
          />
          <Button type="submit" label={words.submit} />
        </>
      }
    >
      <Stack gap={5}>
        <ErrorSummary
          title={words.errorsTitle}
          errors={(Object.keys(IDS) as Field[]).flatMap((field) => {
            const label = shown[field]
            return label === undefined ? [] : [{ fieldId: IDS[field], label }]
          })}
        />
        <FormField
          id={IDS.title}
          label={words.name}
          description={words.nameHelp}
          required
          error={shown.title}
        >
          <Input value={title} onChange={setTitle} placeholder={words.namePlaceholder} />
        </FormField>
        <FormField label={words.severity}>
          <RadioGroup
            options={SEVERITIES.map((value) => ({
              value,
              label: `${SEVERITY_LABEL[value]}: ${SEVERITY_HELP[value]}`,
            }))}
            value={severity}
            onChange={(value) => setSeverity(value as Severity)}
          />
        </FormField>
        <FormField label={words.environment} required>
          <Select
            options={ENVIRONMENTS.map((value) => ({ value, label: ENV_LABEL[value] }))}
            value={env}
            onChange={(value) => {
              if (value !== null) setEnv(value as EnvId)
            }}
          />
        </FormField>
        <FormField id={IDS.services} label={words.services} required error={shown.services}>
          <MultiSelect
            placeholder={words.servicesPlaceholder}
            options={SERVICES.map((each) => ({ value: each.id, label: each.name }))}
            value={serviceIds}
            onChange={setServiceIds}
          />
        </FormField>
        <FormField
          id={IDS.summary}
          label={words.summary}
          description={words.summaryHelp}
          required
          error={shown.summary}
        >
          <Textarea
            value={summary}
            onChange={setSummary}
            placeholder={words.summaryPlaceholder}
            rows={4}
          />
        </FormField>
      </Stack>
    </FormPage>
  )
}
