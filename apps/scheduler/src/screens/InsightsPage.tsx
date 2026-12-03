import { useState } from 'react'

import {
  BarChart,
  Dashboard,
  Grid,
  Heatmap,
  Inline,
  LineChart,
  Meter,
  SegmentedControl,
  Select,
  Stack,
  Table,
  Text,
  type StatProps,
} from '@polymorph/react-ui'

import {
  byPractitioner,
  byWeek,
  mostMissed,
  rangeBefore,
  summarise,
  utilisationGrid,
} from '../logic/insights'
import { addDays, weekdayOrder } from '../logic/time'
import { PatientLink } from '../shell/parts'
import { phoneText } from '../format'
import { useApp, useLoaded } from '../state/store'
import { WORDS } from '../words'

const RANGES = ['28', '56'] as const
type RangeDays = (typeof RANGES)[number]

/** A change between two shares, in whole points, as a Stat's delta. */
function delta(now: number, before: number, goodWhenUp: boolean): StatProps['delta'] {
  const points = Math.round((now - before) * 100)
  if (points === 0) return undefined
  return {
    value: WORDS.insights.points(Math.abs(points)),
    direction: points > 0 ? 'up' : 'down',
    positive: points > 0 === goodWhenUp,
  }
}

/** The manager's view: how much rota time is used, and who does not turn up. */
export function InsightsPage() {
  const app = useApp()
  const { state, world, format, today } = app
  const words = WORDS.insights
  const ready = useLoaded('insights')
  const [days, setDays] = useState<RangeDays>('28')
  const [clinicId, setClinicId] = useState<string | null>(null)

  const range = rangeBefore(today, Number(days))
  const earlier = { from: addDays(range.from, -Number(days)), to: addDays(range.from, -1) }
  const now = summarise(world, range, clinicId)
  const before = summarise(world, earlier, clinicId)
  const order = weekdayOrder(format.firstDay)
  const grid = utilisationGrid(world, range, clinicId)
    .filter((cell) => cell.percent !== null)
    .sort((a, b) => order.indexOf(a.weekday) - order.indexOf(b.weekday) || a.hour - b.hour)
    .map((cell) => ({
      weekday: format.weekday(cell.weekday),
      hour: format.time(cell.hour * 60),
      used: (cell.percent ?? 0) / 100,
    }))
  const people = byPractitioner(world, range, clinicId).sort(
    (a, b) => b.utilisation - a.utilisation,
  )
  const weeks = byWeek(world, range, clinicId, format.firstDay)
  const missed = mostMissed(world, state.patients, range, clinicId, 8)
  const clinicName = app.clinic(clinicId)?.name ?? WORDS.common.allClinics

  const drafts: (Omit<StatProps, 'delta'> & { delta?: StatProps['delta'] | undefined })[] = [
    {
      label: words.stats.utilisation,
      value: format.percent(now.utilisation),
      description: words.stats.utilisationHelp,
      delta: delta(now.utilisation, before.utilisation, true),
      icon: 'time',
    },
    {
      label: words.stats.visits,
      value: String(now.visits),
      description: words.stats.visitsHelp,
      icon: 'calendar',
    },
    {
      label: words.stats.noShows,
      value: format.percent(now.noShowRate),
      description: words.stats.noShowsHelp(now.missed),
      delta: delta(now.noShowRate, before.noShowRate, false),
      icon: 'warning',
    },
    {
      label: words.stats.cancelled,
      value: format.percent(now.cancelRate),
      description: words.stats.cancelledHelp(now.cancelled),
      delta: delta(now.cancelRate, before.cancelRate, false),
      icon: 'denied',
    },
  ]
  const stats = drafts.map((stat): StatProps => {
    const { delta: change, ...rest } = stat
    return { ...rest, loading: !ready, ...(change === undefined ? {} : { delta: change }) }
  })

  return (
    <Dashboard
      title={words.title}
      description={words.description(
        words.rangeText(format.date(range.from), format.date(range.to)),
        clinicName,
      )}
      actions={
        <Inline gap={3} align="center" wrap>
          <SegmentedControl
            label={words.range}
            options={RANGES.map((value) => ({ value, label: words.ranges[value] }))}
            value={days}
            onChange={(value) => setDays(value as RangeDays)}
          />
          <Select
            aria-label={words.clinic}
            emptyOption={WORDS.common.allClinics}
            options={state.clinics.map((entry) => ({ value: entry.id, label: entry.name }))}
            value={clinicId}
            onChange={setClinicId}
          />
        </Inline>
      }
      stats={stats}
      primary={
        <Stack gap={5}>
          <Dashboard.Panel title={words.heat.title}>
            <Stack gap={3}>
              {ready && grid.length === 0 ? (
                <Text tone="secondary">{words.heat.empty}</Text>
              ) : (
                <Heatmap
                  data={ready ? grid : []}
                  loading={!ready}
                  x={{ key: 'hour', label: words.heat.hour }}
                  y={{ key: 'weekday', label: words.heat.weekday }}
                  value={{ key: 'used', format: { style: 'percent', maximumFractionDigits: 0 } }}
                  label={words.heat.label}
                />
              )}
              <Text size="sm" tone="secondary">
                {words.heat.help}
              </Text>
            </Stack>
          </Dashboard.Panel>
          <Grid columns={2} gap={5}>
            <Dashboard.Panel title={words.weeks.title}>
              <LineChart
                data={
                  ready ? weeks.map((line) => ({ week: line.week, rate: line.rate / 100 })) : []
                }
                loading={!ready}
                series={[{ key: 'rate', label: words.weeks.series, tone: 'danger' }]}
                x={{ key: 'week', scale: 'time', label: words.weeks.week }}
                y={{
                  label: words.weeks.axis,
                  domain: 'zero',
                  format: { style: 'percent', maximumFractionDigits: 1 },
                }}
                baseline={{ value: 0.05, label: words.weeks.target }}
                size="sm"
                label={words.weeks.label}
              />
            </Dashboard.Panel>
            <Dashboard.Panel title={words.people.chart}>
              <BarChart
                data={
                  ready
                    ? people.map((line) => ({
                        name: line.staff.name,
                        kept: line.visits - line.missed,
                        missed: line.missed,
                      }))
                    : []
                }
                loading={!ready}
                mode="stacked"
                orientation="horizontal"
                series={[
                  { key: 'kept', label: words.people.kept },
                  { key: 'missed', label: words.people.missed, tone: 'danger' },
                ]}
                x={{ key: 'name', label: words.people.name }}
                y={{ label: words.people.axis }}
                size="lg"
                label={words.people.chart}
              />
            </Dashboard.Panel>
          </Grid>
          <Dashboard.Panel title={words.missed.title}>
            {missed.length === 0 ? (
              <Text tone="secondary">{words.missed.none}</Text>
            ) : (
              <Table label={words.missed.table} caption={words.missed.table}>
                <Table.Head>
                  <Table.Row>
                    <Table.Header>{words.missed.columns.patient}</Table.Header>
                    <Table.Header numeric>{words.missed.columns.missed}</Table.Header>
                    <Table.Header numeric>{words.missed.columns.visits}</Table.Header>
                    <Table.Header numeric>{words.missed.columns.rate}</Table.Header>
                    <Table.Header>{words.missed.columns.phone}</Table.Header>
                  </Table.Row>
                </Table.Head>
                <Table.Body>
                  {missed.map((line) => (
                    <Table.Row key={line.patient.id}>
                      <Table.Cell>
                        <PatientLink patient={line.patient} />
                      </Table.Cell>
                      <Table.Cell numeric>{String(line.missed)}</Table.Cell>
                      <Table.Cell numeric>{String(line.visits)}</Table.Cell>
                      <Table.Cell numeric>{format.percent(line.missed / line.visits)}</Table.Cell>
                      <Table.Cell>{phoneText(line.patient.phone)}</Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            )}
          </Dashboard.Panel>
        </Stack>
      }
      secondary={
        <Dashboard.Panel title={words.people.title}>
          {people.length === 0 ? (
            <Text tone="secondary">{words.people.none}</Text>
          ) : (
            <Stack gap={4}>
              <Text size="sm" tone="secondary">
                {words.people.help}
              </Text>
              {people.map((line) => (
                <Stack key={line.staff.id} gap={2}>
                  <Text size="sm">{line.staff.name}</Text>
                  <Meter
                    label={line.staff.name}
                    value={Math.round(line.utilisation * 100)}
                    valueText={words.people.text(
                      format.percent(line.utilisation),
                      line.visits,
                      line.missed,
                    )}
                  />
                </Stack>
              ))}
            </Stack>
          )}
        </Dashboard.Panel>
      }
    />
  )
}
