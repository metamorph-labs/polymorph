import { useMemo, useState } from 'react'

import {
  Button,
  Card,
  Combobox,
  EmptyState,
  ErrorSummary,
  FormField,
  FormPage,
  Heading,
  Inline,
  Input,
  Link,
  Meter,
  NumberInput,
  PageHeader,
  RadioGroup,
  Select,
  Stack,
  Text,
  Textarea,
  toast,
} from '@polymorph/react-ui'

import { accountsMatching, type Rule, type RuleField, type RuleOp } from '../logic/query'
import { opsOf, ruleFor, shapeOf, valuesOf } from '../parts/rules'
import { navigate, paths } from '../router'
import { useApp } from '../state/store'
import { FEATURE_OP_LABEL, FIELD_LABEL, OP_LABEL, SEGMENT } from '../words'

const FIELDS = Object.keys(FIELD_LABEL) as RuleField[]

export interface SegmentPageProps {
  /** The segment to change, or `null` for a new one. */
  segmentId: string | null
}

/**
 * A segment's rules. The count beside them follows every change, so a person sees who the rules
 * hold before saving.
 */
export function SegmentPage({ segmentId }: SegmentPageProps) {
  const { state, dispatch, data, format, nextId } = useApp()
  const words = SEGMENT
  const existing =
    segmentId === null ? undefined : state.segments.find((segment) => segment.id === segmentId)
  const [name, setName] = useState(existing?.name ?? '')
  const [description, setDescription] = useState(existing?.description ?? '')
  const [match, setMatch] = useState<'all' | 'any'>(existing?.match ?? 'all')
  const [rules, setRules] = useState<Rule[]>(() => [...(existing?.rules ?? [ruleFor('plan')])])
  const [tried, setTried] = useState(false)

  // A rule still waiting for its value is left out of the count.
  const members = useMemo(
    () =>
      accountsMatching(
        data,
        match,
        rules.filter((rule) => rule.value !== ''),
      ),
    [data, match, rules],
  )

  if (segmentId !== null && existing === undefined) {
    return (
      <Stack gap={6}>
        <PageHeader
          title={words.missing.title}
          backLabel={words.back}
          onBack={() => navigate(paths.segments)}
        />
        <EmptyState
          icon="filter"
          title={words.missing.title}
          description={words.missing.body}
          action={
            <Link href={paths.segments} variant="button" buttonVariant="soft">
              {words.missing.action}
            </Link>
          }
        />
      </Stack>
    )
  }

  const trimmed = name.trim()
  const taken = state.segments.some(
    (segment) => segment.id !== segmentId && segment.name.toLowerCase() === trimmed.toLowerCase(),
  )
  const nameError = trimmed === '' ? words.nameError : taken ? words.nameTaken : undefined
  const errors = [
    ...(nameError === undefined ? [] : [{ label: nameError, fieldId: 'segment-name' }]),
    ...rules.flatMap((rule, index) =>
      rule.value === ''
        ? [{ label: words.valueError(index + 1), fieldId: `segment-rule-${index + 1}` }]
        : [],
    ),
  ]

  const change = (index: number, next: Rule) =>
    setRules(rules.map((rule, at) => (at === index ? next : rule)))
  const save = () => {
    setTried(true)
    if (errors.length > 0) return
    dispatch({
      type: 'saveSegment',
      segment: {
        id: existing?.id ?? nextId('s'),
        name: trimmed,
        description: description.trim(),
        match,
        rules,
      },
    })
    toast.success(words.saved(trimmed))
    navigate(paths.segments)
  }

  const size = members.size
  const total = data.accounts.length
  const sample = data.accounts
    .filter((account) => members.has(account.index))
    .slice(0, 5)
    .map((account) => account.name)

  return (
    <FormPage
      title={existing === undefined ? words.newTitle : words.editTitle(existing.name)}
      description={words.description}
      backLabel={words.back}
      onBack={() => navigate(paths.segments)}
      onSubmit={save}
      actions={
        <>
          <Button
            variant="ghost"
            tone="neutral"
            label={words.cancel}
            onClick={() => navigate(paths.segments)}
          />
          <Button type="submit" label={words.save} />
        </>
      }
    >
      <Stack gap={5}>
        {tried && errors.length > 0 ? <ErrorSummary title={words.errors} errors={errors} /> : null}
        <FormField
          id="segment-name"
          label={words.name}
          error={tried ? nameError : undefined}
          required
        >
          <Input
            value={name}
            onChange={setName}
            placeholder={words.namePlaceholder}
            maxLength={60}
          />
        </FormField>
        <FormField label={words.about}>
          <Textarea
            value={description}
            onChange={setDescription}
            rows={2}
            placeholder={words.aboutPlaceholder}
            maxLength={160}
          />
        </FormField>
        <FormField label={words.match}>
          <RadioGroup
            orientation="horizontal"
            options={(['all', 'any'] as const).map((value) => ({
              value,
              label: words.matches[value],
            }))}
            value={match}
            onChange={(value) => setMatch(value as 'all' | 'any')}
          />
        </FormField>
        <Stack gap={3}>
          <Heading level={2}>{words.rules}</Heading>
          {rules.map((rule, index) => {
            const n = index + 1
            const shape = shapeOf(rule.field)
            const values = valuesOf(rule.field)
            const missing = tried && rule.value === ''
            return (
              // A rule has no id of its own: its place in the list is what it is.
              <Inline key={`rule-${n}`} gap={2} align="center" wrap>
                <Select
                  size="sm"
                  aria-label={words.field(n)}
                  options={FIELDS.map((field) => ({ value: field, label: FIELD_LABEL[field] }))}
                  value={rule.field}
                  onChange={(value) => {
                    if (value !== null) change(index, ruleFor(value as RuleField))
                  }}
                />
                {shape === 'flag' ? null : (
                  <Select
                    size="sm"
                    aria-label={words.op(n)}
                    options={opsOf(rule.field).map((op) => ({
                      value: op,
                      label:
                        shape === 'feature'
                          ? FEATURE_OP_LABEL[op === 'isNot' ? 'isNot' : 'is']
                          : OP_LABEL[op],
                    }))}
                    value={rule.op}
                    onChange={(value) => {
                      if (value !== null) change(index, { ...rule, op: value as RuleOp })
                    }}
                  />
                )}
                {values === null ? (
                  <NumberInput
                    id={`segment-rule-${n}`}
                    size="sm"
                    aria-label={words.value(n)}
                    min={0}
                    invalid={missing}
                    value={rule.value === '' ? null : Number(rule.value)}
                    onChange={(value) =>
                      change(index, { ...rule, value: value === null ? '' : String(value) })
                    }
                  />
                ) : values.length > 6 ? (
                  <Combobox
                    id={`segment-rule-${n}`}
                    size="sm"
                    aria-label={words.value(n)}
                    invalid={missing}
                    options={[...values]}
                    value={rule.value === '' ? null : rule.value}
                    onChange={(value) => change(index, { ...rule, value: value ?? '' })}
                  />
                ) : (
                  <Select
                    id={`segment-rule-${n}`}
                    size="sm"
                    aria-label={words.value(n)}
                    options={[...values]}
                    value={rule.value}
                    onChange={(value) => {
                      if (value !== null) change(index, { ...rule, value })
                    }}
                  />
                )}
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  icon="remove"
                  label={words.remove(n)}
                  disabled={rules.length === 1}
                  onClick={() => setRules(rules.filter((_, at) => at !== index))}
                />
              </Inline>
            )
          })}
          <Inline>
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              icon="add"
              label={words.add}
              disabled={rules.length >= 6}
              onClick={() => setRules([...rules, ruleFor('country')])}
            />
          </Inline>
        </Stack>
        <Card title={words.size}>
          <Stack gap={3}>
            <Meter
              label={words.sizeMeter}
              value={size}
              max={total}
              valueText={`${words.sizeText(size, total)} (${format.percent(size / total)})`}
            />
            {size === 0 ? (
              <Text size="sm" tone="secondary">
                {words.nobody}
              </Text>
            ) : (
              <Text size="sm" tone="secondary">
                {`${words.sample}: ${sample.join(', ')}`}
              </Text>
            )}
          </Stack>
        </Card>
      </Stack>
    </FormPage>
  )
}
