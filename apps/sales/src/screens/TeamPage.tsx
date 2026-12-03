import { useMemo, useState } from 'react'

import {
  Avatar,
  Button,
  Dashboard,
  DataTable,
  DescriptionList,
  Dialog,
  FormField,
  Grid,
  Inline,
  List,
  NumberInput,
  Progress,
  ScatterChart,
  Sparkline,
  Stack,
  Text,
  toast,
  type DataTableColumn as Column,
  type StatProps,
} from '@polymorph/react-ui'

import { isOpen } from '../data/types'
import { FORMAT, MONEY_FORMAT } from '../format'
import { cyclePoints, headline, monthlyRevenue, repRows, type RepRow } from '../logic/metrics'
import { elapsed, quotaFor, resolve } from '../logic/period'
import { PeriodControl } from '../parts/PeriodControl'
import { navigate, paths } from '../router'
import { useApp, useFirstLoad, useRefresh } from '../state/store'
import { COMMON, OVERVIEW, REGION_LABEL, TEAM } from '../words'

type SortKey = 'rep' | 'revenue' | 'quota' | 'attainment' | 'winRate' | 'average'

interface Row extends RepRow {
  quota: number
  attainment: number
  rank: number
  months: number[]
}

/**
 * The team: each rep's revenue against quota over the period, ranked, with the rep's open work a
 * row away, and how deal size and sales cycle go together.
 */
export function TeamPage() {
  const { state, dispatch, reps, today } = useApp()
  const loading = useFirstLoad('team')
  const { refreshing, refresh } = useRefresh()
  const busy = loading || refreshing
  const words = TEAM
  const { deals, period, settings } = state
  const [sort, setSort] = useState<{ key: string; direction: 'asc' | 'desc' }>({
    key: 'revenue',
    direction: 'desc',
  })
  const [editing, setEditing] = useState(false)

  const view = useMemo(() => {
    const range = resolve(period, today, settings.fiscalStart)
    const done = elapsed(range, today)
    const ranked = repRows(deals, reps, done)
      .map((row) => {
        const quota = quotaFor(row.person.quota, range, period.preset)
        return {
          ...row,
          quota,
          attainment: quota === 0 ? 0 : row.revenue / quota,
          months: monthlyRevenue(deals, row.person.id, today, 6),
        }
      })
      .sort((one, other) => other.revenue - one.revenue)
      .map<Row>((row, index) => ({ ...row, rank: index + 1 }))
    const won = ranked.reduce((sum, row) => sum + row.won, 0)
    const cycleDays = ranked.reduce((sum, row) => sum + (row.cycle ?? 0) * row.won, 0)
    return {
      range,
      rows: ranked,
      totals: headline(deals, done),
      quota: ranked.reduce((sum, row) => sum + row.quota, 0),
      cycle: won === 0 ? null : cycleDays / won,
      points: cyclePoints(deals, done),
    }
  }, [deals, reps, period, today, settings.fiscalStart])

  const rows = useMemo(() => {
    const sign = sort.direction === 'asc' ? 1 : -1
    const by: Record<SortKey, (one: Row, other: Row) => number> = {
      rep: (one, other) => one.person.name.localeCompare(other.person.name),
      revenue: (one, other) => one.revenue - other.revenue,
      quota: (one, other) => one.quota - other.quota,
      attainment: (one, other) => one.attainment - other.attainment,
      winRate: (one, other) => (one.winRate ?? -1) - (other.winRate ?? -1),
      average: (one, other) => (one.averageDeal ?? -1) - (other.averageDeal ?? -1),
    }
    const compare = by[sort.key as SortKey]
    return [...view.rows].sort((one, other) => sign * compare(one, other) || one.rank - other.rank)
  }, [view.rows, sort])

  const { totals } = view
  const stat = (label: string, value: string, description: string): StatProps => ({
    label,
    value,
    description,
    loading: busy,
    loadingLabel: OVERVIEW.stats.loading,
  })
  const stats = [
    stat(
      words.stats.attainment,
      FORMAT.percent(view.quota === 0 ? null : totals.revenue / view.quota),
      words.stats.attainmentOf(FORMAT.short(totals.revenue), FORMAT.short(view.quota)),
    ),
    stat(words.stats.won, FORMAT.count(totals.won), words.stats.wonOf(totals.lost)),
    stat(
      words.stats.winRate,
      FORMAT.percent(totals.winRate),
      words.stats.winRateOf(totals.won + totals.lost),
    ),
    stat(
      words.stats.cycle,
      view.cycle === null ? '–' : words.detail.cycleDays(Math.round(view.cycle)),
      words.stats.cycleHelp,
    ),
  ]

  const columns: Column<Row>[] = [
    {
      key: 'rank',
      header: words.columns.rank,
      numeric: true,
      hideOrder: 6,
      cell: (row) => String(row.rank),
    },
    {
      key: 'rep',
      header: words.columns.rep,
      sortable: true,
      cell: (row) => (
        <Inline gap={2} align="center">
          <Avatar name={row.person.name} size="sm" />
          <Stack gap={0}>
            <Text>{row.person.name}</Text>
            <Text size="sm" tone="secondary">
              {REGION_LABEL[row.person.region]}
            </Text>
          </Stack>
        </Inline>
      ),
    },
    {
      key: 'revenue',
      header: words.columns.revenue,
      sortable: true,
      numeric: true,
      cell: (row) => FORMAT.short(row.revenue),
    },
    {
      key: 'quota',
      header: words.columns.quota,
      sortable: true,
      numeric: true,
      hideOrder: 5,
      cell: (row) => FORMAT.money(Math.round(row.quota)),
    },
    {
      key: 'attainment',
      header: words.columns.attainment,
      sortable: true,
      width: 'md',
      hideOrder: 7,
      cell: (row) => (
        <Stack gap={1}>
          <Progress
            label={words.attainmentLabel(row.person.name)}
            value={Math.round(row.attainment * 100)}
          />
          <Text size="sm" tone="secondary">
            {FORMAT.percent(row.attainment)}
          </Text>
        </Stack>
      ),
    },
    {
      key: 'winRate',
      header: words.columns.winRate,
      sortable: true,
      numeric: true,
      hideOrder: 3,
      cell: (row) => FORMAT.percent(row.winRate),
    },
    {
      key: 'average',
      header: words.columns.average,
      sortable: true,
      numeric: true,
      hideOrder: 2,
      cell: (row) => FORMAT.short(row.averageDeal),
    },
    {
      key: 'trend',
      header: words.columns.trend,
      hideOrder: 1,
      cell: (row) => <Sparkline data={row.months} label={words.trendLabel(row.person.name)} />,
    },
  ]

  const detail = (row: Row) => {
    const open = deals
      .filter((deal) => deal.ownerId === row.person.id && isOpen(deal))
      .sort((one, other) => other.value - one.value)
    return (
      <Grid columns={2} gap={5}>
        <DescriptionList
          orientation="horizontal"
          items={[
            {
              term: words.columns.attainment,
              detail: words.detail.attainment(
                FORMAT.percent(row.attainment),
                FORMAT.money(Math.round(row.quota)),
              ),
            },
            { term: words.detail.pipeline, detail: FORMAT.money(row.pipeline) },
            { term: words.detail.open, detail: FORMAT.count(row.open) },
            {
              term: words.detail.cycle,
              detail: row.cycle === null ? '–' : words.detail.cycleDays(Math.round(row.cycle)),
            },
            { term: words.detail.won, detail: FORMAT.count(row.won) },
            { term: words.detail.lost, detail: FORMAT.count(row.lost) },
          ]}
        />
        <Stack gap={2}>
          <Text size="sm" tone="secondary">
            {words.detail.biggest}
          </Text>
          {open.length === 0 ? (
            <Text>{words.detail.none}</Text>
          ) : (
            <List label={words.detail.biggestLabel(row.person.name)}>
              {open.slice(0, 3).map((deal) => (
                <List.Item
                  key={deal.id}
                  title={deal.name}
                  href={paths.deal(deal.id)}
                  meta={FORMAT.short(deal.value)}
                />
              ))}
            </List>
          )}
          <Inline>
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              trailingIcon="forward"
              label={words.detail.see}
              onClick={() => {
                dispatch({
                  type: 'pipeline',
                  patch: {
                    ownerId: row.person.id,
                    region: null,
                    closing: 'any',
                    health: 'any',
                    query: '',
                  },
                })
                navigate(paths.pipeline)
              }}
            />
          </Inline>
        </Stack>
      </Grid>
    )
  }

  return (
    <>
      <Dashboard
        title={words.title}
        description={words.description(FORMAT.range(view.range))}
        actions={
          <>
            <PeriodControl />
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              icon="edit"
              label={words.editQuotas}
              onClick={() => setEditing(true)}
            />
          </>
        }
        onRefresh={refresh}
        refreshing={refreshing}
        refreshLabel={COMMON.refresh}
        stats={stats}
        primary={
          <Stack gap={6}>
            <Dashboard.Panel title={words.table}>
              <DataTable
                label={words.table}
                columns={columns}
                data={rows}
                getRowId={(row) => row.person.id}
                getRowName={(row) => row.person.name}
                loading={loading}
                sort={sort}
                onSortChange={setSort}
                rowDetail={({ row }) => detail(row)}
                messages={{
                  selected: (count) => String(count),
                  selectAll: '',
                  selectRow: '',
                  detailsLabel: words.detailsFor,
                }}
                emptyState={null}
              />
            </Dashboard.Panel>
            <Dashboard.Panel title={words.cycle.title}>
              <Stack gap={3}>
                <ScatterChart
                  label={words.cycle.label}
                  loading={busy}
                  data={view.points}
                  x={{ key: 'days', scale: 'linear', label: words.cycle.x }}
                  y={{ label: words.cycle.y, format: MONEY_FORMAT, domain: 'zero' }}
                  series={[
                    { key: 'won', label: words.cycle.won, tone: 'success' },
                    { key: 'lost', label: words.cycle.lost, tone: 'danger' },
                  ]}
                />
                <Text size="sm" tone="secondary">
                  {words.cycle.note}
                </Text>
              </Stack>
            </Dashboard.Panel>
          </Stack>
        }
      />
      {editing ? <QuotasDialog onClose={() => setEditing(false)} /> : null}
    </>
  )
}

function QuotasDialog({ onClose }: { onClose: () => void }) {
  const { reps, dispatch } = useApp()
  const words = TEAM.quotas
  const [quotas, setQuotas] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(reps.map((rep) => [rep.id, rep.quota])),
  )
  // The reps whose quota the last attempt refused.
  const [refused, setRefused] = useState<readonly string[]>([])
  const bad = (id: string) => {
    const value = quotas[id]
    return value === null || value === undefined || value <= 0
  }
  const total = reps.reduce((sum, rep) => sum + (quotas[rep.id] ?? 0), 0)
  return (
    <Dialog
      open
      size="lg"
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={words.title}
      description={words.description}
      closeLabel={COMMON.close}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={COMMON.cancel} onClick={onClose} />
          <Button
            label={words.save}
            onClick={() => {
              const faulty = reps.filter((rep) => bad(rep.id)).map((rep) => rep.id)
              setRefused(faulty)
              if (faulty.length > 0) return
              dispatch({
                type: 'quotas',
                quotas: Object.fromEntries(reps.map((rep) => [rep.id, quotas[rep.id] ?? 0])),
              })
              toast.success(words.saved)
              onClose()
            }}
          />
        </>
      }
    >
      <Stack gap={4}>
        <Grid columns={2} gap={4}>
          {reps.map((rep) => (
            <FormField
              key={rep.id}
              label={words.field(rep.name)}
              error={refused.includes(rep.id) ? words.error : undefined}
            >
              <NumberInput
                value={quotas[rep.id] ?? null}
                onChange={(value) => setQuotas((now) => ({ ...now, [rep.id]: value }))}
                min={0}
                step={5000}
                prefix="$"
              />
            </FormField>
          ))}
        </Grid>
        <Text size="sm" tone="secondary">
          {words.total(FORMAT.short(total))}
        </Text>
      </Stack>
    </Dialog>
  )
}
