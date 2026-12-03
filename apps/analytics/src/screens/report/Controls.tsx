import { parseDate } from '@internationalized/date'
import {
  Button,
  Checkbox,
  CheckboxGroup,
  Combobox,
  DateRangePicker,
  FormField,
  Grid,
  Heading,
  Inline,
  MonthInput,
  MultiSelect,
  NumberInput,
  RadioGroup,
  Select,
  Stack,
  Text,
} from '@polymorph/react-ui'

import { FEATURES } from '../../data/catalog'
import type { Dim } from '../../data/types'
import { dimValues, isMeasure, MEASURE, MEASURES, METRICS, type MetricKey } from '../../logic/query'
import {
  AXES,
  SCATTER_GROUPS,
  STEP_TYPES,
  type AxisKey,
  type BreakdownDef,
  type DistributionDef,
  type FunnelDef,
  type FunnelStep,
  type ProfileDef,
  type ReportDef,
  type RetentionDef,
  type ScatterDef,
  type TrendDef,
} from '../../logic/reports'
import { GRAINS, isoOfDay, PRESETS, resolveRange, type Grain, type Preset } from '../../logic/time'
import { useApp } from '../../state/store'
import {
  DIM_LABEL,
  GRAIN_LABEL,
  MEASURE_HELP,
  MEASURE_LABEL,
  METRIC_LABEL,
  PRESET_LABEL,
  REPORT,
  REPORT_WORDS,
} from '../../words'

const words = REPORT.define
const ACCOUNT_DIMS: readonly Dim[] = ['plan', 'country', 'channel', 'device']
const CUSTOM = 'custom'

interface Part<Def extends ReportDef> {
  def: Def
  set: (def: ReportDef) => void
}

const dimOptions = (dims: readonly Dim[]) =>
  dims.map((dim) => ({ value: dim, label: DIM_LABEL[dim] }))
const metricOptions = METRICS.map((metric) => ({ value: metric, label: METRIC_LABEL[metric] }))
const measureOptions = MEASURES.map((measure) => ({
  value: measure,
  label: MEASURE_LABEL[measure],
}))

/** The dates a report covers: a named stretch that moves with the data, or two fixed days. */
function RangeField({ def, set }: Part<ReportDef>) {
  const { data, state } = useApp()
  const { range } = def
  const custom = !('preset' in range)
  const { preferences } = state.settings
  return (
    <>
      <FormField label={words.range}>
        <Select
          options={[
            ...PRESETS.map((preset) => ({ value: preset, label: PRESET_LABEL[preset] })),
            { value: CUSTOM, label: words.custom },
          ]}
          value={custom ? CUSTOM : range.preset}
          onChange={(value) => {
            if (value === null) return
            if (value !== CUSTOM) return set({ ...def, range: { preset: value as Preset } })
            const days = resolveRange(range, data.lastDay)
            return set({ ...def, range: { start: isoOfDay(days.start), end: isoOfDay(days.end) } })
          }}
        />
      </FormField>
      {custom ? (
        <FormField label={words.customLabel}>
          <DateRangePicker
            value={{ start: parseDate(range.start), end: parseDate(range.end) }}
            onChange={(value) => {
              if (value !== null)
                set({ ...def, range: { start: value.start.toString(), end: value.end.toString() } })
            }}
            minValue={parseDate(isoOfDay(data.firstDay))}
            maxValue={parseDate(isoOfDay(data.lastDay))}
            firstDayOfWeek={preferences.weekStart}
            locale={preferences.locale}
          />
        </FormField>
      ) : null}
    </>
  )
}

function TrendControls({ def, set, onAnnotate }: Part<TrendDef> & { onAnnotate: () => void }) {
  const measure = isMeasure(def.measure) ? MEASURE[def.measure] : null
  return (
    <Stack gap={4}>
      <Grid columns={3} gap={4}>
        <FormField
          label={words.measure}
          description={isMeasure(def.measure) ? MEASURE_HELP[def.measure] : undefined}
        >
          <Select
            options={measureOptions}
            value={isMeasure(def.measure) ? def.measure : null}
            invalid={measure === null}
            onChange={(value) => {
              if (value === null || !isMeasure(value)) return
              const dims = MEASURE[value].dims
              set({
                ...def,
                measure: value,
                dim: def.dim !== null && dims.includes(def.dim) ? def.dim : null,
              })
            }}
          />
        </FormField>
        <FormField label={words.breakdown}>
          <Select
            options={dimOptions(measure?.dims ?? ACCOUNT_DIMS)}
            emptyOption={words.none}
            value={def.dim}
            onChange={(value) => set({ ...def, dim: value as Dim | null })}
          />
        </FormField>
        <RangeField def={def} set={set} />
        <FormField label={words.grain}>
          <Select
            options={[
              { value: 'auto', label: words.auto },
              ...GRAINS.map((grain) => ({ value: grain, label: GRAIN_LABEL[grain] })),
            ]}
            value={def.grain}
            onChange={(value) => {
              if (value !== null) set({ ...def, grain: value as Grain | 'auto' })
            }}
          />
        </FormField>
        <FormField label={words.display}>
          <RadioGroup
            orientation="horizontal"
            options={(['line', 'area', 'bar'] as const).map((value) => ({
              value,
              label: words.displays[value],
            }))}
            value={def.display}
            onChange={(value) => set({ ...def, display: value as TrendDef['display'] })}
          />
        </FormField>
      </Grid>
      <Inline gap={5} align="center" wrap>
        <Checkbox
          label={words.compare}
          checked={def.compare && def.dim === null}
          disabled={def.dim !== null}
          onCheckedChange={(checked) => set({ ...def, compare: checked === true })}
        />
        <Checkbox
          label={words.annotations}
          checked={def.annotations}
          onCheckedChange={(checked) => set({ ...def, annotations: checked === true })}
        />
        <Button
          variant="ghost"
          tone="accent"
          size="sm"
          icon="add"
          label={words.annotate}
          onClick={onAnnotate}
        />
      </Inline>
      {def.dim === null ? null : (
        <Text size="sm" tone="secondary">
          {words.compareOff}
        </Text>
      )}
    </Stack>
  )
}

function FunnelControls({ def, set }: Part<FunnelDef>) {
  const change = (steps: readonly FunnelStep[]) => set({ ...def, steps })
  const swap = (index: number, by: 1 | -1) => {
    const steps = [...def.steps]
    const [moved] = steps.splice(index, 1)
    if (moved !== undefined) steps.splice(index + by, 0, moved)
    change(steps)
  }
  return (
    <Stack gap={4}>
      <Stack gap={2}>
        <Stack gap={1}>
          <Heading level={3}>{words.steps}</Heading>
          <Text size="sm" tone="secondary">
            {words.stepsHelp}
          </Text>
        </Stack>
        <Stack gap={2}>
          {def.steps.map((step, index) => {
            const n = index + 1
            return (
              // A step has no id of its own: its place in the order is what it is.
              <Inline key={`step-${n}`} gap={2} align="center" wrap>
                <Text tone="secondary">{`${n}.`}</Text>
                <Select
                  size="sm"
                  aria-label={words.stepType(n)}
                  options={STEP_TYPES.map((type) => ({
                    value: type,
                    label: words.stepTypes[type],
                  }))}
                  value={step.type}
                  onChange={(value) => {
                    if (value === null) return
                    change(
                      def.steps.map((other, at) =>
                        at === index ? { type: value as FunnelStep['type'], feature: null } : other,
                      ),
                    )
                  }}
                />
                {step.type === 'feature' ? (
                  <Combobox
                    size="sm"
                    aria-label={words.stepFeature(n)}
                    placeholder={words.anyFeature}
                    clearable
                    options={FEATURES.map((feature) => ({
                      value: feature.key,
                      label: feature.label,
                    }))}
                    value={step.feature}
                    onChange={(feature) =>
                      change(
                        def.steps.map((other, at) =>
                          at === index ? { ...other, feature } : other,
                        ),
                      )
                    }
                  />
                ) : null}
                <Inline gap={1} align="center">
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    iconOnly
                    icon="up"
                    label={words.up(n)}
                    disabled={index === 0}
                    onClick={() => swap(index, -1)}
                  />
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    iconOnly
                    icon="down"
                    label={words.down(n)}
                    disabled={index === def.steps.length - 1}
                    onClick={() => swap(index, 1)}
                  />
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    iconOnly
                    icon="remove"
                    label={words.remove(n)}
                    disabled={def.steps.length <= 2}
                    onClick={() => change(def.steps.filter((_, at) => at !== index))}
                  />
                </Inline>
              </Inline>
            )
          })}
        </Stack>
      </Stack>
      <Inline>
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          icon="add"
          label={words.addStep}
          disabled={def.steps.length >= 5}
          onClick={() => change([...def.steps, { type: 'feature', feature: null }])}
        />
      </Inline>
      <Grid columns={3} gap={4}>
        <FormField label={words.window} description={words.windowHelp}>
          <NumberInput
            value={def.windowDays}
            min={1}
            max={365}
            suffix={words.windowSuffix}
            onChange={(value) => {
              if (value !== null) set({ ...def, windowDays: Math.max(1, Math.min(365, value)) })
            }}
          />
        </FormField>
        <FormField label={words.compareBy}>
          <Select
            options={dimOptions(ACCOUNT_DIMS)}
            emptyOption={words.noCompare}
            value={def.dim}
            onChange={(value) => set({ ...def, dim: value as Dim | null })}
          />
        </FormField>
        <RangeField def={def} set={set} />
      </Grid>
    </Stack>
  )
}

function RetentionControls({ def, set }: Part<RetentionDef>) {
  const { data, state } = useApp()
  return (
    <Grid columns={4} gap={4}>
      <FormField label={words.every}>
        <RadioGroup
          orientation="horizontal"
          options={(['month', 'week'] as const).map((value) => ({
            value,
            label: words.everyOptions[value],
          }))}
          value={def.every}
          onChange={(value) => set({ ...def, every: value as RetentionDef['every'] })}
        />
      </FormField>
      <FormField label={words.from} description={words.fromHelp}>
        <MonthInput
          value={def.from}
          min={isoOfDay(data.firstDay).slice(0, 7)}
          max={isoOfDay(data.lastDay).slice(0, 7)}
          locale={state.settings.preferences.locale}
          onChange={(value) => {
            if (value !== null) set({ ...def, from: value })
          }}
        />
      </FormField>
      <FormField label={words.cohorts}>
        <Select
          options={[4, 6, 9, 12].map((n) => ({ value: String(n), label: words.cohortCount(n) }))}
          value={String(def.cohorts)}
          onChange={(value) => {
            if (value !== null) set({ ...def, cohorts: Number(value) })
          }}
        />
      </FormField>
      <FormField label={words.comingBack}>
        <Combobox
          placeholder={words.anyFeature}
          clearable
          options={FEATURES.map((feature) => ({ value: feature.key, label: feature.label }))}
          value={def.feature}
          onChange={(feature) => set({ ...def, feature })}
        />
      </FormField>
    </Grid>
  )
}

function BreakdownControls({ def, set }: Part<BreakdownDef>) {
  const measure = isMeasure(def.measure) ? MEASURE[def.measure] : null
  const dims = measure?.dims ?? ACCOUNT_DIMS
  return (
    <Grid columns={3} gap={4}>
      <FormField
        label={words.measure}
        description={isMeasure(def.measure) ? MEASURE_HELP[def.measure] : undefined}
      >
        <Select
          options={measureOptions}
          value={isMeasure(def.measure) ? def.measure : null}
          invalid={measure === null}
          onChange={(value) => {
            if (value === null || !isMeasure(value)) return
            const next = MEASURE[value].dims
            set({
              ...def,
              measure: value,
              dim: next.includes(def.dim) ? def.dim : 'plan',
              then: def.then !== null && next.includes(def.then) ? def.then : null,
            })
          }}
        />
      </FormField>
      <FormField label={words.by}>
        <Select
          options={dimOptions(dims)}
          value={def.dim}
          onChange={(value) => {
            if (value !== null)
              set({ ...def, dim: value as Dim, then: def.then === value ? null : def.then })
          }}
        />
      </FormField>
      <RangeField def={def} set={set} />
      <FormField label={words.shape}>
        <RadioGroup
          orientation="horizontal"
          options={(['bars', 'treemap'] as const).map((value) => ({
            value,
            label: words.shapes[value],
          }))}
          value={def.display}
          onChange={(value) => set({ ...def, display: value as BreakdownDef['display'] })}
        />
      </FormField>
      {def.display === 'treemap' ? (
        <FormField label={words.then}>
          <Select
            options={dimOptions(dims.filter((dim) => dim !== def.dim))}
            emptyOption={words.noThen}
            value={def.then}
            onChange={(value) => set({ ...def, then: value as Dim | null })}
          />
        </FormField>
      ) : null}
    </Grid>
  )
}

function DistributionControls({ def, set }: Part<DistributionDef>) {
  return (
    <Grid columns={3} gap={4}>
      <FormField label={words.metric}>
        <Select
          options={metricOptions}
          value={def.metric}
          onChange={(value) => {
            if (value !== null) set({ ...def, metric: value as MetricKey })
          }}
        />
      </FormField>
      <FormField label={words.bins}>
        <Select
          options={[8, 12, 20, 30].map((n) => ({ value: String(n), label: words.binCount(n) }))}
          emptyOption={words.autoBins}
          value={def.bins === null ? null : String(def.bins)}
          onChange={(value) => set({ ...def, bins: value === null ? null : Number(value) })}
        />
      </FormField>
      <RangeField def={def} set={set} />
    </Grid>
  )
}

function ScatterControls({ def, set }: Part<ScatterDef>) {
  return (
    <Grid columns={3} gap={4}>
      <FormField label={words.x}>
        <Select
          options={metricOptions}
          value={def.x}
          onChange={(value) => {
            if (value !== null) set({ ...def, x: value as MetricKey })
          }}
        />
      </FormField>
      <FormField label={words.y}>
        <Select
          options={metricOptions}
          value={def.y}
          onChange={(value) => {
            if (value !== null) set({ ...def, y: value as MetricKey })
          }}
        />
      </FormField>
      <FormField label={words.size}>
        <Select
          options={metricOptions}
          emptyOption={words.noSize}
          value={def.size}
          onChange={(value) => set({ ...def, size: value as MetricKey | null })}
        />
      </FormField>
      <FormField label={words.group}>
        <RadioGroup
          orientation="horizontal"
          options={SCATTER_GROUPS.map((value) => ({ value, label: words.groups[value] }))}
          value={def.group}
          onChange={(value) => set({ ...def, group: value as ScatterDef['group'] })}
        />
      </FormField>
      <RangeField def={def} set={set} />
    </Grid>
  )
}

function ProfileControls({ def, set }: Part<ProfileDef>) {
  const { state } = useApp()
  const options =
    def.by === 'segment'
      ? state.segments.map((segment) => ({ value: segment.id, label: segment.name }))
      : dimValues(def.by).map((value) => ({ value: value.key, label: value.label }))
  const axesError = def.axes.length < 3 || def.axes.length > 6 ? words.axesError : undefined
  return (
    <Stack gap={4}>
      <Grid columns={3} gap={4}>
        <FormField label={words.profileBy}>
          <Select
            options={[{ value: 'segment', label: words.segments }, ...dimOptions(ACCOUNT_DIMS)]}
            value={def.by}
            onChange={(value) => {
              if (value === null || value === def.by) return
              const by = value as ProfileDef['by']
              const groups =
                by === 'segment'
                  ? state.segments.slice(0, 3).map((segment) => segment.id)
                  : dimValues(by)
                      .slice(0, 3)
                      .map((entry) => entry.key)
              set({ ...def, by, groups })
            }}
          />
        </FormField>
        <FormField label={words.profileGroups} description={words.profileGroupsHelp}>
          <MultiSelect
            options={options}
            value={[...def.groups]}
            max={3}
            onChange={(groups) => set({ ...def, groups })}
          />
        </FormField>
        <RangeField def={def} set={set} />
      </Grid>
      <FormField label={words.axes} error={axesError}>
        <CheckboxGroup
          orientation="horizontal"
          options={AXES.map((axis) => ({
            value: axis,
            label: REPORT_WORDS.axes[axis],
            description: REPORT_WORDS.axisHelp[axis],
          }))}
          value={[...def.axes]}
          onChange={(axes) =>
            // The axes keep the order the list names them in, whatever order they were ticked in.
            set({ ...def, axes: AXES.filter((axis) => axes.includes(axis)) as AxisKey[] })
          }
        />
      </FormField>
    </Stack>
  )
}

export interface ControlsProps {
  def: ReportDef
  set: (def: ReportDef) => void
  /** Opens the dialog that annotates a date. */
  onAnnotate: () => void
}

/** The controls of a report's kind. Each change is a new definition, and the page runs it. */
export function Controls({ def, set, onAnnotate }: ControlsProps) {
  switch (def.kind) {
    case 'trend':
      return <TrendControls def={def} set={set} onAnnotate={onAnnotate} />
    case 'funnel':
      return <FunnelControls def={def} set={set} />
    case 'retention':
      return <RetentionControls def={def} set={set} />
    case 'breakdown':
      return <BreakdownControls def={def} set={set} />
    case 'distribution':
      return <DistributionControls def={def} set={set} />
    case 'scatter':
      return <ScatterControls def={def} set={set} />
    case 'profile':
      return <ProfileControls def={def} set={set} />
  }
}
