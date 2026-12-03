import { useMemo, useState } from 'react'

import {
  Button,
  Card,
  CheckboxGroup,
  ConfirmDialog,
  DurationInput,
  ErrorSummary,
  FormField,
  FormPage,
  LineChart,
  NumberInput,
  RadioGroup,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Textarea,
  Input,
  toast,
} from '@polymorph/react-ui'

import { CHANNELS, SERVICES } from '../data/catalog'
import { METRICS, type AlertRule, type RuleMetric } from '../data/types'
import {
  METRIC_UNIT,
  metricValue,
  readRule,
  ruleFaults,
  type RuleDraft,
  type RuleField,
} from '../logic/alerts'
import { sampleAt, windowEnd, windowOf } from '../logic/metrics'
import { navigate, paths, useQuery } from '../router'
import { useApp, useLive } from '../state/store'
import {
  ALERTS,
  COMPARISON_LABEL,
  ENV_LABEL,
  METRIC_LABEL,
  RULE,
  RULE_STATE,
  WORDS,
} from '../words'
import { metricText } from './AlertsPage'
import { NotFound } from './NotFound'
import { axisTime, useClockText } from './parts'

const IDS: Record<RuleField, string> = {
  name: 'rule-name',
  serviceId: 'rule-service',
  threshold: 'rule-threshold',
  forSeconds: 'rule-duration',
  channels: 'rule-channels',
}
const FIELDS = Object.keys(IDS) as RuleField[]

const EMPTY: RuleDraft = {
  name: '',
  serviceId: null,
  metric: 'errorRate',
  comparison: 'above',
  threshold: 2,
  forSeconds: 300,
  severity: 'page',
  channels: ['pager'],
  description: '',
}

const draftOf = (rule: AlertRule): RuleDraft => ({
  name: rule.name,
  serviceId: rule.serviceId,
  metric: rule.metric,
  comparison: rule.comparison,
  threshold: rule.threshold,
  forSeconds: rule.forSeconds,
  severity: rule.severity,
  channels: rule.channels,
  description: rule.description,
})

interface FormProps {
  rule: AlertRule | null
  start: RuleDraft
}

function RuleForm({ rule, start }: FormProps) {
  const { state, dispatch, clock, service, saveRule } = useApp()
  const { now, effects } = useLive()
  const text = useClockText()
  const [draft, setDraft] = useState(start)
  const [tried, setTried] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const words = RULE
  const env = rule?.env ?? state.env
  const set = (patch: Partial<RuleDraft>) => setDraft((held) => ({ ...held, ...patch }))

  const faults = ruleFaults(draft)
  const message = (field: RuleField): string | undefined => {
    const fault = tried ? faults[field] : undefined
    if (fault === undefined) return undefined
    if (fault === 'range')
      return field === 'threshold' ? words.errors.thresholdRange : words.errors.forSecondsRange
    return words.errors[field]
  }

  const watched = draft.serviceId === null ? undefined : service(draft.serviceId)
  const window = windowOf('1h')
  const end = windowEnd(window, now)
  const rows = useMemo(() => {
    if (watched === undefined) return []
    const label = axisTime(text, window.stepMs)
    const out: { t: string; value: number }[] = []
    for (let t = end - window.ms + window.stepMs; t <= end; t += window.stepMs) {
      const value = metricValue(draft.metric, sampleAt(watched, env, t, effects))
      out.push({ t: label(t), value: Math.round(value * 100) / 100 })
    }
    return out
  }, [watched, env, end, window, effects, draft.metric, text])
  const reading =
    watched === undefined || draft.threshold === null || draft.forSeconds === null
      ? null
      : readRule(
          {
            ...draft,
            id: 'draft',
            serviceId: watched.id,
            env,
            threshold: draft.threshold,
            forSeconds: draft.forSeconds,
            enabled: true,
            mutedUntil: null,
          },
          watched,
          Math.floor(now / 5000) * 5000,
          effects,
        )

  const submit = () => {
    setTried(true)
    if (Object.keys(faults).length > 0) return
    saveRule(rule?.id ?? null, draft)
    toast.success(rule === null ? words.created(draft.name.trim()) : words.saved(draft.name.trim()))
    navigate(paths.alerts)
  }

  const remove = () => {
    if (rule === null) return
    const index = state.rules.findIndex((held) => held.id === rule.id)
    dispatch({ type: 'deleteRule', id: rule.id, at: clock.now() })
    toast.success(ALERTS.deleted(rule.name), {
      action: {
        label: WORDS.common.undo,
        onClick: () => {
          dispatch({ type: 'restoreRule', rule, index, at: clock.now() })
          toast.info(ALERTS.restored(rule.name))
        },
      },
    })
    navigate(paths.alerts)
  }

  return (
    <>
      <FormPage
        title={rule === null ? words.newTitle : words.editTitle(rule.name)}
        description={words.description(ENV_LABEL[env])}
        backLabel={words.back}
        onBack={() => navigate(paths.alerts)}
        onSubmit={submit}
        leadingAction={
          rule === null ? undefined : (
            <Button
              variant="ghost"
              tone="danger"
              label={words.delete}
              onClick={() => setDeleting(true)}
            />
          )
        }
        actions={
          <>
            <Button
              variant="ghost"
              tone="neutral"
              label={words.cancel}
              onClick={() => navigate(paths.alerts)}
            />
            <Button type="submit" label={rule === null ? words.create : words.save} />
          </>
        }
      >
        <Stack gap={5}>
          <ErrorSummary
            title={words.errorsTitle}
            errors={FIELDS.flatMap((field) => {
              const label = message(field)
              return label === undefined ? [] : [{ fieldId: IDS[field], label }]
            })}
          />
          <FormField id={IDS.name} label={words.name} required error={message('name')}>
            <Input
              value={draft.name}
              onChange={(name: string) => set({ name })}
              placeholder={words.namePlaceholder}
            />
          </FormField>
          <FormField id={IDS.serviceId} label={words.service} required error={message('serviceId')}>
            <Select
              placeholder={words.servicePlaceholder}
              options={SERVICES.map((each) => ({ value: each.id, label: each.name }))}
              value={draft.serviceId}
              onChange={(serviceId) => set({ serviceId })}
            />
          </FormField>
          <FormField label={words.metric}>
            <Select
              options={METRICS.map((value) => ({ value, label: METRIC_LABEL[value] }))}
              value={draft.metric}
              onChange={(value) => {
                if (value !== null) set({ metric: value as RuleMetric })
              }}
            />
          </FormField>
          <Stack gap={2}>
            <Text size="sm">{words.comparison}</Text>
            <SegmentedControl
              label={words.comparison}
              options={[
                { value: 'above', label: COMPARISON_LABEL.above },
                { value: 'below', label: COMPARISON_LABEL.below },
              ]}
              value={draft.comparison}
              onChange={(value) => set({ comparison: value as AlertRule['comparison'] })}
            />
          </Stack>
          <FormField
            id={IDS.threshold}
            label={words.threshold}
            required
            error={message('threshold')}
          >
            <NumberInput
              value={draft.threshold}
              onChange={(threshold) => set({ threshold })}
              min={0}
              step={draft.metric === 'errorRate' ? 0.5 : 10}
              suffix={METRIC_UNIT[draft.metric]}
            />
          </FormField>
          <FormField
            id={IDS.forSeconds}
            label={words.duration}
            description={words.durationHelp}
            required
            error={message('forSeconds')}
          >
            <DurationInput
              value={draft.forSeconds}
              onChange={(forSeconds) => set({ forSeconds })}
              units={['hours', 'minutes', 'seconds']}
            />
          </FormField>
          <Card title={words.preview}>
            {watched === undefined ? (
              <Text tone="secondary">{words.previewEmpty}</Text>
            ) : (
              <Stack gap={3}>
                <LineChart
                  data={rows}
                  series={[{ key: 'value', label: METRIC_LABEL[draft.metric] }]}
                  x={{ key: 't', label: words.time }}
                  y={{
                    label: `${METRIC_LABEL[draft.metric]} (${METRIC_UNIT[draft.metric]})`,
                    domain: 'zero',
                  }}
                  baseline={
                    draft.threshold === null
                      ? undefined
                      : { value: draft.threshold, label: words.thresholdLine }
                  }
                  size="sm"
                  label={words.previewLabel(METRIC_LABEL[draft.metric], watched.name)}
                />
                {reading === null ? null : (
                  <Text size="sm" tone="secondary">
                    {words.previewNow(
                      RULE_STATE[reading.state].toLowerCase(),
                      metricText(draft.metric, reading.value),
                    )}
                  </Text>
                )}
              </Stack>
            )}
          </Card>
          <FormField label={words.severity}>
            <RadioGroup
              options={[
                { value: 'page', label: words.severities.page },
                { value: 'ticket', label: words.severities.ticket },
              ]}
              value={draft.severity}
              onChange={(value) => set({ severity: value as AlertRule['severity'] })}
            />
          </FormField>
          <FormField id={IDS.channels} label={words.channels} required error={message('channels')}>
            <CheckboxGroup
              options={CHANNELS.map((channel) => ({ value: channel.value, label: channel.label }))}
              value={[...draft.channels]}
              onChange={(channels) => set({ channels })}
            />
          </FormField>
          <FormField label={words.notes} description={words.notesHelp}>
            <Textarea
              value={draft.description}
              onChange={(description) => set({ description })}
              placeholder={words.notesPlaceholder}
              rows={3}
            />
          </FormField>
        </Stack>
      </FormPage>
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        tone="danger"
        title={ALERTS.deleteTitle(rule?.name ?? '')}
        description={ALERTS.deleteBody}
        confirmLabel={ALERTS.deleteConfirm}
        cancelLabel={WORDS.common.cancel}
        onConfirm={() => {
          setDeleting(false)
          remove()
        }}
      />
    </>
  )
}

export interface RulePageProps {
  /** The rule to edit, or null for a new one. */
  ruleId: string | null
}

/** The form for one alert rule, new or held, with the last hour drawn against its threshold. */
export function RulePage({ ruleId }: RulePageProps) {
  const { state, service } = useApp()
  const asked = useQuery('service')
  const from = useQuery('from')
  const rule =
    ruleId === null ? null : (state.rules.find((held) => held.id === ruleId) ?? undefined)

  if (rule === undefined) {
    return (
      <NotFound
        title={RULE.missingTitle}
        body={RULE.missingBody}
        href={paths.alerts}
        action={RULE.missingAction}
      />
    )
  }

  const copied = from === null ? undefined : state.rules.find((held) => held.id === from)
  const start: RuleDraft =
    rule !== null
      ? draftOf(rule)
      : copied !== undefined
        ? { ...draftOf(copied), name: RULE.copyOf(copied.name) }
        : { ...EMPTY, serviceId: asked !== null && service(asked) !== undefined ? asked : null }

  return <RuleForm key={ruleId ?? `new:${from ?? ''}`} rule={rule} start={start} />
}
