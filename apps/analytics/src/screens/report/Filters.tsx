import { useState } from 'react'

import {
  Button,
  CheckboxGroup,
  FormField,
  Inline,
  Popover,
  Select,
  Stack,
  Text,
} from '@polymorph/react-ui'

import { DIMS, type Dim } from '../../data/types'
import { dimValues, isMeasure, MEASURE, type Filter } from '../../logic/query'
import type { ReportDef } from '../../logic/reports'
import { useApp } from '../../state/store'
import { DIM_LABEL, REPORT } from '../../words'

export interface FiltersProps {
  def: ReportDef
  set: (def: ReportDef) => void
}

const words = REPORT.filters

const summary = (filter: Filter): string => {
  const labels = filter.values.map(
    (key) => dimValues(filter.dim).find((value) => value.key === key)?.label ?? key,
  )
  const [first, second, ...rest] = labels
  const text = [first, second].filter((label) => label !== undefined).join(', ')
  return words.is(DIM_LABEL[filter.dim], rest.length === 0 ? text : `${text} +${rest.length}`)
}

interface FilterPopoverProps {
  /** The filter to change, or `null` to add one. */
  filter: Filter | null
  /** The dimensions a new filter can be on. */
  free: readonly Dim[]
  onApply: (filter: Filter) => void
  onRemove?: () => void
}

/** One filter: a dimension and the values of it to keep. */
function FilterPopover({ filter, free, onApply, onRemove }: FilterPopoverProps) {
  const [open, setOpen] = useState(false)
  const [dim, setDim] = useState<Dim>(filter?.dim ?? free[0] ?? 'plan')
  const [values, setValues] = useState<string[]>([...(filter?.values ?? [])])
  const label = filter === null ? words.add : words.edit(DIM_LABEL[filter.dim])
  return (
    <Popover
      label={label}
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setDim(filter?.dim ?? free[0] ?? 'plan')
          setValues([...(filter?.values ?? [])])
        }
        setOpen(next)
      }}
      trigger={
        filter === null ? (
          <Button variant="ghost" tone="accent" size="sm" icon="add" label={words.add} />
        ) : (
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            icon="filter"
            label={summary(filter)}
            trailingIcon="down"
          />
        )
      }
    >
      <Stack gap={3}>
        {filter === null ? (
          <FormField label={words.dim}>
            <Select
              size="sm"
              options={free.map((option) => ({ value: option, label: DIM_LABEL[option] }))}
              value={dim}
              onChange={(value) => {
                if (value === null) return
                setDim(value as Dim)
                setValues([])
              }}
            />
          </FormField>
        ) : null}
        <FormField
          label={words.values}
          description={values.length === 0 ? words.pickOne : undefined}
        >
          <CheckboxGroup
            options={dimValues(dim).map((value) => ({ value: value.key, label: value.label }))}
            value={values}
            onChange={setValues}
          />
        </FormField>
        <Inline gap={2} justify="between" align="center">
          <Button
            size="sm"
            label={words.apply}
            disabled={values.length === 0}
            onClick={() => {
              onApply({ dim, values })
              setOpen(false)
            }}
          />
          {onRemove === undefined ? null : (
            <Button
              variant="ghost"
              tone="danger"
              size="sm"
              label={words.remove(DIM_LABEL[dim])}
              onClick={() => {
                onRemove()
                setOpen(false)
              }}
            />
          )}
        </Inline>
      </Stack>
    </Popover>
  )
}

/**
 * Who and what a report counts: one segment, and a filter on each dimension. A filter keeps the
 * events or accounts whose value is one of those ticked.
 */
export function Filters({ def, set }: FiltersProps) {
  const { state } = useApp()
  const taken = new Set(def.filters.map((filter) => filter.dim))
  const free = DIMS.filter((dim) => !taken.has(dim))
  const measure =
    (def.kind === 'trend' || def.kind === 'breakdown') && isMeasure(def.measure)
      ? MEASURE[def.measure]
      : null
  const featureLost = measure !== null && taken.has('feature') && !measure.dims.includes('feature')
  return (
    <Stack gap={2}>
      <Inline gap={2} align="center" wrap>
        <Select
          size="sm"
          aria-label={words.segment}
          options={state.segments.map((segment) => ({ value: segment.id, label: segment.name }))}
          emptyOption={words.everyone}
          value={def.segmentId}
          onChange={(segmentId) => set({ ...def, segmentId })}
        />
        {def.filters.map((filter) => (
          <FilterPopover
            key={filter.dim}
            filter={filter}
            free={free}
            onApply={(next) =>
              set({
                ...def,
                filters: def.filters.map((other) => (other.dim === next.dim ? next : other)),
              })
            }
            onRemove={() =>
              set({ ...def, filters: def.filters.filter((other) => other.dim !== filter.dim) })
            }
          />
        ))}
        {free.length === 0 ? null : (
          <FilterPopover
            // A new key starts the popover on the first dimension still free.
            key={`add-${free.join('-')}`}
            filter={null}
            free={free}
            onApply={(next) => set({ ...def, filters: [...def.filters, next] })}
          />
        )}
      </Inline>
      {def.filters.length === 0 && def.segmentId === null ? (
        <Text size="sm" tone="secondary">
          {words.none}
        </Text>
      ) : null}
      {featureLost ? (
        <Text size="sm" tone="secondary">
          {words.featureNote}
        </Text>
      ) : null}
    </Stack>
  )
}
