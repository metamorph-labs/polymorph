import type { Dim } from '../data/types'
import { dimValues, type Rule, type RuleField, type RuleOp } from '../logic/query'
import { FEATURE_OP_LABEL, FIELD_LABEL, OP_LABEL, YES_NO } from '../words'

/** How a rule's field is compared, which decides the controls a rule shows. */
export type FieldShape = 'list' | 'number' | 'feature' | 'flag'

const LIST: readonly RuleField[] = ['plan', 'country', 'channel', 'device']
const NUMBER: readonly RuleField[] = ['seats', 'mrr', 'tenure']

export function shapeOf(field: RuleField): FieldShape {
  if (LIST.includes(field)) return 'list'
  if (NUMBER.includes(field)) return 'number'
  return field === 'feature' ? 'feature' : 'flag'
}

/** The comparisons a field takes. */
export function opsOf(field: RuleField): readonly RuleOp[] {
  const shape = shapeOf(field)
  if (shape === 'number') return ['atLeast', 'atMost', 'is']
  return shape === 'flag' ? ['is'] : ['is', 'isNot']
}

/** The values a field can be compared with, or `null` for a field that takes a number. */
export function valuesOf(field: RuleField): readonly { value: string; label: string }[] | null {
  const shape = shapeOf(field)
  if (shape === 'number') return null
  if (shape === 'flag')
    return [
      { value: 'yes', label: YES_NO.yes },
      { value: 'no', label: YES_NO.no },
    ]
  return dimValues(field as Dim).map((entry) => ({ value: entry.key, label: entry.label }))
}

/** A rule to start from when a field is chosen. */
export function ruleFor(field: RuleField): Rule {
  const values = valuesOf(field)
  return { field, op: opsOf(field)[0] ?? 'is', value: values?.[0]?.value ?? '' }
}

/** A rule in words: `Plan is not Free`, `Seats is at least 20`, `Automations has been used`. */
export function ruleText(rule: Rule): string {
  const shape = shapeOf(rule.field)
  const value =
    valuesOf(rule.field)?.find((entry) => entry.value === rule.value)?.label ?? rule.value
  if (shape === 'feature')
    return `${value} ${FEATURE_OP_LABEL[rule.op === 'isNot' ? 'isNot' : 'is']}`
  return `${FIELD_LABEL[rule.field]} ${OP_LABEL[rule.op]} ${value}`
}
