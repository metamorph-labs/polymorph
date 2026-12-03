import { useMemo, useState } from 'react'

import {
  Badge,
  Button,
  Combobox,
  ContextMenu,
  Dashboard,
  Dialog,
  Drawer,
  EmptyState,
  FormField,
  Grid,
  HoverCard,
  Inline,
  Link,
  List,
  Menu,
  Meter,
  NumberInput,
  Progress,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Timeline,
  toast,
  type MenuEntry,
  type StatProps,
} from '@polymorph/react-ui'

import { PEOPLE } from '../data/catalog'
import { series, total, type MeasureKey, type Scope } from '../logic/query'
import { fault, run, type ReportDef } from '../logic/reports'
import { dayOfIso, monthOf, previousRange, resolveRange, type Preset } from '../logic/time'
import { useDrill, useUndo } from '../parts/actions'
import { KIND_ICON } from '../parts/kinds'
import { ReportChart } from '../parts/ReportChart'
import { navigate, paths } from '../router'
import type { Pin, SavedReport } from '../state/state'
import { useApp, useFirstLoad, useRefresh } from '../state/store'
import { HOME, KIND_LABEL, MEASURE_LABEL } from '../words'

const RANGES: readonly Preset[] = ['7d', '30d', '90d', '12m']
/** What Ferrule's plan on Tidemark allows a month. The meter warns as the month fills it. */
const EVENT_QUOTA = 6000
const SEAT_QUOTA = 5

const ANNOTATION_TONE = {
  launch: 'accent',
  incident: 'danger',
  campaign: 'info',
  note: 'neutral',
} as const
const ANNOTATION_ICON = {
  launch: 'delivery',
  incident: 'warning',
  campaign: 'send',
  note: 'comment',
} as const

interface PinPanelProps {
  pin: Pin
  report: SavedReport
  index: number
  count: number
  segmentId: string | null
  loading: boolean
}

/** One pinned report: its headline, its chart, and what can be done with the pin. */
function PinPanel({ pin, report, index, count, segmentId, loading }: PinPanelProps) {
  const { state, dispatch, context, format } = useApp()
  const drill = useDrill()
  const undo = useUndo()
  const words = HOME.pins
  const def = useMemo<ReportDef>(
    () => (segmentId === null ? report.def : { ...report.def, segmentId }),
    [report.def, segmentId],
  )
  const broken = fault(def)
  const result = useMemo(() => (broken === null ? run(def, context) : null), [broken, def, context])
  const headline = result?.headlines[0]

  const entries: MenuEntry[] = [
    { label: words.open, icon: 'forward', onSelect: () => navigate(paths.report(report.id)) },
    { kind: 'separator' },
    {
      label: words.up,
      icon: 'up',
      disabled: index === 0,
      onSelect: () => dispatch({ type: 'movePin', reportId: report.id, by: -1 }),
    },
    {
      label: words.down,
      icon: 'down',
      disabled: index === count - 1,
      onSelect: () => dispatch({ type: 'movePin', reportId: report.id, by: 1 }),
    },
    {
      kind: 'checkbox',
      label: words.wide,
      checked: pin.wide,
      onCheckedChange: (wide) => dispatch({ type: 'widenPin', reportId: report.id, wide }),
    },
    { kind: 'separator' },
    {
      label: words.unpin,
      icon: 'remove',
      onSelect: () => {
        dispatch({ type: 'unpin', reportId: report.id })
        undo(words.unpinned(report.name), { pins: state.pins })
      },
    },
  ]

  return (
    <Dashboard.Panel title={report.name}>
      <ContextMenu entries={entries}>
        <Stack gap={3}>
          <Inline justify="between" align="center" gap={3} wrap>
            <Inline gap={2} align="center" wrap>
              <Badge icon={KIND_ICON[report.def.kind]}>{KIND_LABEL[report.def.kind]}</Badge>
              {headline === undefined ? null : (
                <Text size="sm" tone="secondary">
                  {`${headline.label}: ${headline.text ?? format.value(headline.value, headline.unit === 'text' ? 'count' : headline.unit)}`}
                  {headline.change === undefined || headline.change === null
                    ? ''
                    : ` (${format.change(headline.change)})`}
                </Text>
              )}
            </Inline>
            <Inline gap={1} align="center">
              <Link href={paths.report(report.id)} variant="standalone">
                {words.open}
              </Link>
              <Menu
                align="end"
                trigger={
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    iconOnly
                    icon="overflow"
                    label={words.more(report.name)}
                  />
                }
                items={entries}
              />
            </Inline>
          </Inline>
          {result === null ? (
            <EmptyState
              icon="warning"
              headingLevel={3}
              title={words.broken}
              description={broken ?? undefined}
              action={
                <Link
                  href={paths.report(report.id)}
                  variant="button"
                  buttonVariant="outline"
                  tone="neutral"
                >
                  {words.fix}
                </Link>
              }
            />
          ) : (
            <ReportChart
              result={result}
              label={report.name}
              size={pin.wide ? 'md' : 'sm'}
              format={format}
              loading={loading}
              onDrill={drill}
              onAccount={(accountId) => navigate(paths.account(accountId))}
            />
          )}
        </Stack>
      </ContextMenu>
    </Dashboard.Panel>
  )
}

/** The pins in rows: a full-width pin alone, the others two to a row. */
function rowsOf(pins: readonly Pin[]): Pin[][] {
  const rows: Pin[][] = []
  for (const pin of pins) {
    const last = rows.at(-1)
    if (!pin.wide && last !== undefined && last.length === 1 && last[0]?.wide === false)
      last.push(pin)
    else rows.push([pin])
  }
  return rows
}

interface ArrangeProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** The drawer that orders the pins, sets each one's width, removes one and adds another. */
function Arrange({ open, onOpenChange }: ArrangeProps) {
  const { state, dispatch } = useApp()
  const words = HOME.arrangeDrawer
  const pinned = new Set(state.pins.map((pin) => pin.reportId))
  const rest = state.reports.filter((report) => !pinned.has(report.id))
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={words.title}
      description={words.description}
      footer={<Button label={words.done} onClick={() => onOpenChange(false)} />}
    >
      <Stack gap={5}>
        {state.pins.length === 0 ? (
          <Text tone="secondary">{words.empty}</Text>
        ) : (
          <List label={words.list}>
            {state.pins.map((pin, index) => {
              const report = state.reports.find((candidate) => candidate.id === pin.reportId)
              if (report === undefined) return null
              return (
                <List.Item
                  key={pin.reportId}
                  title={report.name}
                  description={KIND_LABEL[report.def.kind]}
                  trailing={
                    <Inline gap={1} align="center">
                      <SegmentedControl
                        size="sm"
                        label={words.width(report.name)}
                        options={[
                          { value: 'half', label: HOME.pins.half },
                          { value: 'wide', label: HOME.pins.wide },
                        ]}
                        value={pin.wide ? 'wide' : 'half'}
                        onChange={(value) =>
                          dispatch({
                            type: 'widenPin',
                            reportId: pin.reportId,
                            wide: value === 'wide',
                          })
                        }
                      />
                      <Button
                        variant="ghost"
                        tone="neutral"
                        size="sm"
                        iconOnly
                        icon="up"
                        label={words.upOf(report.name)}
                        disabled={index === 0}
                        onClick={() =>
                          dispatch({ type: 'movePin', reportId: pin.reportId, by: -1 })
                        }
                      />
                      <Button
                        variant="ghost"
                        tone="neutral"
                        size="sm"
                        iconOnly
                        icon="down"
                        label={words.downOf(report.name)}
                        disabled={index === state.pins.length - 1}
                        onClick={() => dispatch({ type: 'movePin', reportId: pin.reportId, by: 1 })}
                      />
                      <Button
                        variant="ghost"
                        tone="neutral"
                        size="sm"
                        iconOnly
                        icon="remove"
                        label={words.unpinOf(report.name)}
                        onClick={() => dispatch({ type: 'unpin', reportId: pin.reportId })}
                      />
                    </Inline>
                  }
                />
              )
            })}
          </List>
        )}
        <FormField label={words.add} description={rest.length === 0 ? words.none : undefined}>
          <Combobox
            // A new key empties the field after each pick, so the next report can be found.
            key={state.pins.length}
            options={rest.map((report) => ({
              value: report.id,
              label: report.name,
              description: KIND_LABEL[report.def.kind],
            }))}
            placeholder={words.addPlaceholder}
            disabled={rest.length === 0}
            onChange={(reportId) => {
              if (reportId !== null) dispatch({ type: 'pin', reportId })
            }}
          />
        </FormField>
      </Stack>
    </Drawer>
  )
}

interface GoalsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function GoalsDialog({ open, onOpenChange }: GoalsDialogProps) {
  const { state, dispatch } = useApp()
  const words = HOME.goals
  const [signups, setSignups] = useState<number | null>(state.goals.signups)
  const [rate, setRate] = useState<number | null>(Math.round(state.goals.activationRate * 100))
  const [tried, setTried] = useState(false)
  const signupsError = signups === null || signups < 1 ? words.signupsError : undefined
  const rateError = rate === null || rate < 1 || rate > 100 ? words.activationError : undefined
  const save = () => {
    setTried(true)
    if (signups === null || rate === null || signupsError !== undefined || rateError !== undefined)
      return
    dispatch({ type: 'goals', patch: { signups, activationRate: rate / 100 } })
    toast.success(words.saved)
    onOpenChange(false)
  }
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={words.editTitle}
      footer={
        <>
          <Button
            variant="ghost"
            tone="neutral"
            label={words.cancel}
            onClick={() => onOpenChange(false)}
          />
          <Button label={words.save} onClick={save} />
        </>
      }
    >
      <Stack gap={4}>
        <FormField label={words.signupsField} error={tried ? signupsError : undefined} required>
          <NumberInput value={signups} onChange={setSignups} min={1} step={10} />
        </FormField>
        <FormField label={words.activationField} error={tried ? rateError : undefined} required>
          <NumberInput value={rate} onChange={setRate} min={1} max={100} suffix="%" />
        </FormField>
      </Stack>
    </Dialog>
  )
}

/**
 * The overview: the four numbers the team opens the day with, each against the period before,
 * then the reports they pinned, in the order and width they chose.
 */
export function HomePage() {
  const { state, dispatch, me, data, context, format } = useApp()
  const loading = useFirstLoad('home')
  const { refreshing, refresh } = useRefresh()
  const [arranging, setArranging] = useState(false)
  const [goalsOpen, setGoalsOpen] = useState(false)
  const { range: preset, segmentId } = state.home
  const busy = loading || refreshing

  const range = useMemo(() => resolveRange({ preset }, data.lastDay), [preset, data.lastDay])
  const scope = useMemo<Scope>(() => ({ range, filters: [], segmentId }), [range, segmentId])

  const stats = useMemo<StatProps[]>(() => {
    const before = { ...scope, range: previousRange(range) }
    const grain = preset === '12m' ? 'week' : 'day'
    const stat = (measure: MeasureKey, label: string): StatProps => {
      const unit = measure === 'activationRate' ? 'percent' : measure === 'mrr' ? 'money' : 'count'
      const rate = unit === 'money' ? format.rate : 1
      const now = total(context, measure, scope)
      const then = total(context, measure, before)
      const change =
        now === null || then === null || then === 0 ? null : (now - then) / Math.abs(then)
      const line = series(context, { ...scope, measure, grain, dim: null }).groups[0]?.values ?? []
      return {
        label,
        value: format.short(now === null ? null : now * rate, unit),
        numeric: true,
        ...(change === null
          ? {}
          : {
              delta: {
                value: format.percent(Math.abs(change)),
                direction: change >= 0 ? ('up' as const) : ('down' as const),
                positive: change >= 0,
              },
              deltaLabel: ({ value, direction }) => HOME.stats.against(value, direction),
            }),
        spark: line.map((value) => (value ?? 0) * rate),
        sparkLabel: HOME.stats.spark,
        loading: busy,
        loadingLabel: HOME.stats.loading,
      }
    }
    return [
      stat('activeAccounts', HOME.stats.active),
      stat('signups', HOME.stats.signups),
      stat('activationRate', HOME.stats.activation),
      stat('mrr', HOME.stats.mrr),
    ]
  }, [context, scope, range, preset, format, busy])

  const month = useMemo(() => {
    const monthScope: Scope = {
      range: { start: monthOf(data.lastDay), end: data.lastDay },
      filters: [],
      segmentId: null,
    }
    return {
      signups: total(context, 'signups', monthScope) ?? 0,
      activation: total(context, 'activationRate', monthScope),
      events:
        (total(context, 'featureUses', monthScope) ?? 0) +
        (total(context, 'signups', monthScope) ?? 0) +
        (total(context, 'activations', monthScope) ?? 0),
    }
  }, [context, data.lastDay])

  const pins = state.pins.filter((pin) =>
    state.reports.some((report) => report.id === pin.reportId),
  )
  const annotations = [...state.annotations]
    .sort((one, other) => other.date.localeCompare(one.date))
    .slice(0, 5)
  const recent = [...state.reports]
    .sort((one, other) => other.updatedAt - one.updatedAt)
    .slice(0, 5)
  const first = me.name.split(' ')[0] ?? me.name

  return (
    <>
      <Dashboard
        title={HOME.title(first)}
        description={HOME.description(format.range(range.start, range.end))}
        actions={
          <Inline gap={2} align="center" wrap>
            <Select
              size="sm"
              aria-label={HOME.segment}
              options={state.segments.map((segment) => ({
                value: segment.id,
                label: segment.name,
              }))}
              emptyOption={HOME.everyone}
              value={segmentId}
              onChange={(value) => dispatch({ type: 'home', patch: { segmentId: value } })}
            />
            <SegmentedControl
              size="sm"
              label={HOME.range}
              options={RANGES.map((value) => ({
                value,
                label: HOME.ranges[value as keyof typeof HOME.ranges],
              }))}
              value={preset}
              onChange={(value) => dispatch({ type: 'home', patch: { range: value as Preset } })}
            />
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              icon="sort"
              label={HOME.arrange}
              onClick={() => setArranging(true)}
            />
          </Inline>
        }
        onRefresh={refresh}
        refreshing={refreshing}
        refreshLabel={HOME.refresh}
        stats={stats}
        primary={
          pins.length === 0 ? (
            <Dashboard.Panel>
              <EmptyState
                icon="pinned"
                title={HOME.pins.emptyTitle}
                description={HOME.pins.emptyBody}
                action={
                  <Link href={paths.reports} variant="button" buttonVariant="soft">
                    {HOME.pins.emptyAction}
                  </Link>
                }
              />
            </Dashboard.Panel>
          ) : (
            <Stack gap={6}>
              {rowsOf(pins).map((row) => {
                const panels = row.map((pin) => {
                  const report = state.reports.find((candidate) => candidate.id === pin.reportId)
                  if (report === undefined) return null
                  return (
                    <PinPanel
                      key={pin.reportId}
                      pin={row.length === 1 ? { ...pin, wide: true } : pin}
                      report={report}
                      index={pins.indexOf(pin)}
                      count={pins.length}
                      segmentId={segmentId}
                      loading={busy}
                    />
                  )
                })
                return row.length === 1 ? (
                  panels[0]
                ) : (
                  <Grid key={row.map((pin) => pin.reportId).join()} columns={2} gap={6}>
                    {panels}
                  </Grid>
                )
              })}
            </Stack>
          )
        }
        secondary={
          <Stack gap={6}>
            <Dashboard.Panel title={HOME.goals.title}>
              <Stack gap={4}>
                <Stack gap={2}>
                  <Inline justify="between" gap={2}>
                    <Text size="sm">{HOME.goals.signups}</Text>
                    <Text size="sm" tone="secondary">
                      {HOME.goals.signupsOf(
                        format.value(month.signups, 'count'),
                        format.value(state.goals.signups, 'count'),
                      )}
                    </Text>
                  </Inline>
                  <Progress
                    label={HOME.goals.signups}
                    value={Math.min(100, Math.round((month.signups / state.goals.signups) * 100))}
                  />
                </Stack>
                <Stack gap={2}>
                  <Inline justify="between" gap={2}>
                    <Text size="sm">{HOME.goals.activation}</Text>
                    <Text size="sm" tone="secondary">
                      {HOME.goals.activationOf(
                        format.percent(month.activation, 0),
                        format.percent(state.goals.activationRate, 0),
                      )}
                    </Text>
                  </Inline>
                  <Progress
                    label={HOME.goals.activation}
                    value={Math.min(
                      100,
                      Math.round(((month.activation ?? 0) / state.goals.activationRate) * 100),
                    )}
                  />
                </Stack>
                <Inline>
                  <Button
                    variant="outline"
                    tone="neutral"
                    size="sm"
                    icon="edit"
                    label={HOME.goals.edit}
                    onClick={() => setGoalsOpen(true)}
                  />
                </Inline>
              </Stack>
            </Dashboard.Panel>
            <Dashboard.Panel title={HOME.usage.title}>
              <Stack gap={4}>
                <Meter
                  label={HOME.usage.events}
                  value={month.events}
                  max={EVENT_QUOTA}
                  warning={EVENT_QUOTA * 0.8}
                  danger={EVENT_QUOTA}
                  valueText={HOME.usage.eventsOf(
                    format.value(month.events, 'count'),
                    format.value(EVENT_QUOTA, 'count'),
                  )}
                  messages={{ warning: HOME.usage.high, danger: HOME.usage.over }}
                />
                <Meter
                  label={HOME.usage.seats}
                  value={PEOPLE.length}
                  max={SEAT_QUOTA}
                  valueText={HOME.usage.seatsOf(PEOPLE.length, SEAT_QUOTA)}
                />
              </Stack>
            </Dashboard.Panel>
            <Dashboard.Panel title={HOME.annotations.title}>
              <Stack gap={3}>
                {annotations.length === 0 ? (
                  <Text tone="secondary">{HOME.annotations.none}</Text>
                ) : (
                  <Timeline
                    label={HOME.annotations.label}
                    events={annotations.map((annotation) => ({
                      title: annotation.label,
                      time: format.day(dayOfIso(annotation.date) ?? data.lastDay),
                      icon: ANNOTATION_ICON[annotation.kind],
                      tone: ANNOTATION_TONE[annotation.kind],
                    }))}
                  />
                )}
                <Link href={paths.annotations} variant="standalone">
                  {HOME.annotations.all}
                </Link>
              </Stack>
            </Dashboard.Panel>
            <Dashboard.Panel title={HOME.recent.title}>
              <List label={HOME.recent.label}>
                {recent.map((report) => (
                  <List.Item
                    key={report.id}
                    title={report.name}
                    href={paths.report(report.id)}
                    description={`${KIND_LABEL[report.def.kind]} ${HOME.recent.by(PEOPLE.find((person) => person.id === report.ownerId)?.name ?? '')}`}
                    trailing={
                      <HoverCard
                        content={
                          <Stack gap={2}>
                            <Text size="sm">{report.description}</Text>
                            <Text size="sm" tone="secondary">
                              {report.def.kind === 'trend' || report.def.kind === 'breakdown'
                                ? (MEASURE_LABEL[report.def.measure as MeasureKey] ??
                                  report.def.measure)
                                : KIND_LABEL[report.def.kind]}
                            </Text>
                          </Stack>
                        }
                      >
                        <Badge icon={KIND_ICON[report.def.kind]}>
                          {KIND_LABEL[report.def.kind]}
                        </Badge>
                      </HoverCard>
                    }
                  />
                ))}
              </List>
            </Dashboard.Panel>
          </Stack>
        }
      />
      <Arrange open={arranging} onOpenChange={setArranging} />
      {goalsOpen ? <GoalsDialog open onOpenChange={setGoalsOpen} /> : null}
    </>
  )
}
