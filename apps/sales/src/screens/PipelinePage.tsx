import { useMemo, useState } from 'react'

import {
  Avatar,
  Badge,
  Button,
  Card,
  DataTable,
  FilterBar,
  Grid,
  Heading,
  Inline,
  Link,
  ListPage,
  Menu,
  Pagination,
  SearchInput,
  SegmentedControl,
  Select,
  Skeleton,
  Stack,
  Text,
  type DataTableColumn as Column,
} from '@polymorph/react-ui'

import { isOpen, OPEN_STAGES, REGIONS, type Deal, type OpenStage, type Region } from '../data/types'
import { FORMAT } from '../format'
import { attention, lastTouch } from '../logic/metrics'
import { resolve } from '../logic/period'
import { StageBadge } from '../parts/badges'
import { useDealActions } from '../parts/DealActions'
import { dealEntries } from '../parts/dealMenu'
import { navigate, paths } from '../router'
import type { Closing, Health, PipelineLayout } from '../state/state'
import { useApp, useFirstLoad } from '../state/store'
import { COMMON, PIPELINE, REGION_LABEL, SHELL, STAGE_LABEL } from '../words'

/** How many cards a column draws before it points at the table. */
const COLUMN_LIMIT = 6
const PAGE_SIZE = 12

type SortKey = 'deal' | 'stage' | 'owner' | 'value' | 'close' | 'touched'
interface Sort {
  key: string
  direction: 'asc' | 'desc'
}

/**
 * Every open deal, as a board with a column for each stage or as a table. The filters, the
 * layout and the search are kept in the app's state, so coming back finds them as they were left.
 */
export function PipelinePage() {
  const { state, dispatch, reps, today, person, account } = useApp()
  const actions = useDealActions()
  const loading = useFirstLoad('pipeline')
  const words = PIPELINE
  const { pipeline, deals, activities, settings, period } = state
  const [sort, setSort] = useState<Sort>({ key: 'value', direction: 'desc' })
  const [page, setPage] = useState(1)
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set())

  const open = useMemo(() => deals.filter(isOpen), [deals])
  const touched = useMemo(() => lastTouch(open, activities), [open, activities])
  const needs = useMemo(
    () =>
      new Set(
        attention(open, activities, today, settings.stalledDays).map((entry) => entry.deal.id),
      ),
    [open, activities, today, settings.stalledDays],
  )

  const filtered = useMemo(() => {
    const text = pipeline.query.trim().toLowerCase()
    const range = resolve(period, today, settings.fiscalStart)
    return open.filter((deal) => {
      const owner = account(deal.accountId)
      if (pipeline.ownerId !== null && deal.ownerId !== pipeline.ownerId) return false
      if (pipeline.region !== null && owner?.region !== pipeline.region) return false
      if (pipeline.closing === 'overdue' && deal.close >= today) return false
      if (pipeline.closing === 'period' && (deal.close < range.start || deal.close > range.end))
        return false
      if (pipeline.health === 'attention' && !needs.has(deal.id)) return false
      return (
        text === '' ||
        deal.name.toLowerCase().includes(text) ||
        deal.id.includes(text) ||
        (owner?.name.toLowerCase().includes(text) ?? false)
      )
    })
  }, [open, pipeline, period, today, settings.fiscalStart, account, needs])

  const sorted = useMemo(() => {
    const sign = sort.direction === 'asc' ? 1 : -1
    const by: Record<SortKey, (one: Deal, other: Deal) => number> = {
      deal: (one, other) => one.name.localeCompare(other.name),
      stage: (one, other) =>
        OPEN_STAGES.indexOf(one.stage as OpenStage) - OPEN_STAGES.indexOf(other.stage as OpenStage),
      owner: (one, other) =>
        (person(one.ownerId)?.name ?? '').localeCompare(person(other.ownerId)?.name ?? ''),
      value: (one, other) => one.value - other.value,
      close: (one, other) => one.close - other.close,
      touched: (one, other) => (touched.get(one.id) ?? 0) - (touched.get(other.id) ?? 0),
    }
    const compare = by[sort.key as SortKey]
    return [...filtered].sort((one, other) => sign * compare(one, other) || other.value - one.value)
  }, [filtered, sort, person, touched])

  const set = (patch: Partial<typeof pipeline>) => {
    dispatch({ type: 'pipeline', patch })
    setPage(1)
    setSelection(new Set())
  }
  const isFiltered =
    pipeline.query !== '' ||
    pipeline.ownerId !== null ||
    pipeline.region !== null ||
    pipeline.closing !== 'any' ||
    pipeline.health !== 'any'
  const clear = () => set({ query: '', ownerId: null, region: null, closing: 'any', health: 'any' })

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
  const at = Math.min(page, pageCount)
  const chosen = [...selection].filter((id) => sorted.some((deal) => deal.id === id))

  const closes = (deal: Deal) =>
    deal.close < today ? (
      <Badge tone="danger">{words.overdue(today - deal.close)}</Badge>
    ) : (
      <Text size="sm" tone="secondary">
        {words.closes(COMMON.fromToday(deal.close - today))}
      </Text>
    )

  const menu = (deal: Deal) => (
    <Menu
      align="end"
      trigger={
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          iconOnly
          icon="overflow"
          label={words.actionsFor(deal.name)}
        />
      }
      items={dealEntries(deal, actions, { open: () => navigate(paths.deal(deal.id)) })}
    />
  )

  const card = (deal: Deal) => {
    const owner = person(deal.ownerId)
    return (
      <Card key={deal.id} as="article" size="sm">
        <Stack gap={3}>
          <Inline gap={2} align="start" justify="between">
            <Link href={paths.deal(deal.id)} variant="standalone">
              {deal.name}
            </Link>
            {menu(deal)}
          </Inline>
          <Inline gap={2} align="center" justify="between">
            <Text>{FORMAT.money(deal.value)}</Text>
            {owner === undefined ? null : <Avatar name={owner.name} size="sm" />}
          </Inline>
          <Inline gap={2} align="center" wrap>
            {closes(deal)}
          </Inline>
        </Stack>
      </Card>
    )
  }

  const column = (stage: OpenStage) => {
    const list = sorted.filter((deal) => deal.stage === stage)
    const value = list.reduce((sum, deal) => sum + deal.value, 0)
    return (
      <Stack key={stage} gap={3} as="section">
        <Inline gap={2} align="center" justify="between">
          <Stack gap={1}>
            <Inline gap={2} align="center">
              <Heading level={2} size="md">
                {STAGE_LABEL[stage]}
              </Heading>
              <Badge variant="outline">{String(list.length)}</Badge>
            </Inline>
            <Text size="sm" tone="secondary">
              {FORMAT.short(value)}
            </Text>
          </Stack>
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            iconOnly
            icon="add"
            label={words.addTo(STAGE_LABEL[stage])}
            onClick={() => actions.edit(null, { stage })}
          />
        </Inline>
        {list.length === 0 ? (
          <Text size="sm" tone="secondary">
            {words.columnEmpty}
          </Text>
        ) : (
          list.slice(0, COLUMN_LIMIT).map(card)
        )}
        {list.length > COLUMN_LIMIT ? (
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            trailingIcon="forward"
            label={words.more(list.length - COLUMN_LIMIT)}
            onClick={() => {
              setSort({ key: 'stage', direction: 'asc' })
              set({ view: 'table' })
            }}
          />
        ) : null}
      </Stack>
    )
  }

  const columns: Column<Deal>[] = [
    {
      key: 'deal',
      header: words.columns.deal,
      sortable: true,
      width: 'fill',
      cell: (deal) => (
        <Link href={paths.deal(deal.id)} variant="standalone">
          {deal.name}
        </Link>
      ),
    },
    {
      key: 'stage',
      header: words.columns.stage,
      sortable: true,
      hideOrder: 4,
      cell: (deal) => <StageBadge stage={deal.stage} />,
    },
    {
      key: 'owner',
      header: words.columns.owner,
      sortable: true,
      hideOrder: 2,
      cell: (deal) => person(deal.ownerId)?.name ?? '',
    },
    {
      key: 'value',
      header: words.columns.value,
      sortable: true,
      numeric: true,
      // Short, so the column fits beside the deal's name on a phone. A value is a multiple of
      // 500, which the short form writes whole.
      cell: (deal) => FORMAT.short(deal.value),
    },
    {
      key: 'close',
      header: words.columns.close,
      sortable: true,
      hideOrder: 3,
      cell: (deal) =>
        deal.close < today ? (
          <Badge tone="danger">{FORMAT.dayShort(deal.close)}</Badge>
        ) : (
          FORMAT.dayShort(deal.close)
        ),
    },
    {
      key: 'touched',
      header: words.columns.touched,
      sortable: true,
      hideOrder: 1,
      cell: (deal) => COMMON.fromToday((touched.get(deal.id) ?? deal.created) - today),
    },
    { key: 'actions', header: words.columns.actions, hideOrder: 5, cell: menu },
  ]

  const openValue = open.reduce((sum, deal) => sum + deal.value, 0)

  return (
    <ListPage
      title={words.title}
      description={words.description(open.length, FORMAT.short(openValue))}
      actions={
        <SegmentedControl
          size="sm"
          label={words.view}
          options={(['board', 'table'] as const).map((value) => ({
            value,
            label: words.views[value],
          }))}
          value={pipeline.view}
          onChange={(value) => set({ view: value as PipelineLayout })}
        />
      }
      body={pipeline.view === 'board' ? 'bare' : 'panel'}
      empty={!loading && filtered.length === 0}
      emptyState={
        open.length === 0
          ? {
              icon: 'table',
              title: words.none.title,
              description: words.none.body,
              action: <Button label={SHELL.newDeal} onClick={() => actions.edit(null)} />,
            }
          : {
              icon: 'search',
              title: words.empty.title,
              description: words.empty.body,
              action: (
                <Button variant="outline" tone="neutral" label={words.clear} onClick={clear} />
              ),
            }
      }
      filters={
        <FilterBar
          fold="narrow"
          isFiltered={isFiltered}
          onClear={clear}
          resultCount={{ shown: filtered.length, total: open.length }}
          messages={{
            clear: words.clear,
            filters: words.filters,
            resultCount: ({ shown, total }) => words.results(shown, total ?? shown),
          }}
          search={
            <SearchInput
              size="sm"
              aria-label={words.search}
              placeholder={words.searchPlaceholder}
              value={pipeline.query}
              onChange={(query) => set({ query })}
            />
          }
        >
          <Select
            size="sm"
            aria-label={words.owner}
            options={reps.map((rep) => ({ value: rep.id, label: rep.name }))}
            emptyOption={words.anyOwner}
            value={pipeline.ownerId}
            onChange={(ownerId) => set({ ownerId })}
          />
          <Select
            size="sm"
            aria-label={words.region}
            options={REGIONS.map((region) => ({ value: region, label: REGION_LABEL[region] }))}
            emptyOption={words.anyRegion}
            value={pipeline.region}
            onChange={(region) => set({ region: region as Region | null })}
          />
          <Select
            size="sm"
            aria-label={words.closing}
            options={(['period', 'overdue'] as const).map((value) => ({
              value,
              label: words.closings[value],
            }))}
            emptyOption={words.closings.any}
            value={pipeline.closing === 'any' ? null : pipeline.closing}
            onChange={(closing) => set({ closing: (closing ?? 'any') as Closing })}
          />
          <Select
            size="sm"
            aria-label={words.health}
            options={[{ value: 'attention', label: words.healths.attention }]}
            emptyOption={words.healths.any}
            value={pipeline.health === 'any' ? null : pipeline.health}
            onChange={(health) => set({ health: (health ?? 'any') as Health })}
          />
        </FilterBar>
      }
    >
      {pipeline.view === 'board' ? (
        loading ? (
          <BoardSkeleton />
        ) : (
          <Grid columns={4} gap={5} align="start">
            {OPEN_STAGES.map(column)}
          </Grid>
        )
      ) : (
        <DataTable
          label={words.table}
          columns={columns}
          data={sorted.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE)}
          getRowId={(deal) => deal.id}
          getRowLabel={(deal) => words.selectRow(deal.name)}
          getRowName={(deal) => deal.name}
          loading={loading}
          sort={sort}
          onSortChange={(next) => {
            setSort(next)
            setPage(1)
          }}
          selection={selection}
          onSelectionChange={setSelection}
          messages={{
            selected: words.selected,
            selectAll: words.selectAll,
            selectRow: words.selectAll,
          }}
          bulkActions={
            <>
              <Menu
                trigger={
                  <Button
                    variant="outline"
                    tone="neutral"
                    size="sm"
                    icon="next"
                    label={words.move}
                    trailingIcon="down"
                  />
                }
                items={OPEN_STAGES.map((stage) => ({
                  label: STAGE_LABEL[stage],
                  onSelect: () => {
                    actions.move(chosen, stage)
                    setSelection(new Set())
                  },
                }))}
              />
              <Button
                variant="outline"
                tone="danger"
                size="sm"
                icon="delete"
                label={words.delete}
                onClick={() => actions.remove(chosen, () => setSelection(new Set()))}
              />
            </>
          }
          emptyState={null}
          pagination={
            pageCount > 1 ? (
              <Pagination
                label={words.pages}
                page={at}
                pageCount={pageCount}
                onPageChange={setPage}
              />
            ) : undefined
          }
        />
      )}
    </ListPage>
  )
}

function BoardSkeleton() {
  return (
    <Grid columns={4} gap={5} align="start">
      {OPEN_STAGES.map((stage) => (
        <Stack key={stage} gap={3}>
          <Heading level={2} size="md">
            {STAGE_LABEL[stage]}
          </Heading>
          {[0, 1, 2].map((index) => (
            <Card key={index} size="sm">
              <Stack gap={3}>
                <Skeleton
                  shape="text"
                  width="full"
                  label={index === 0 ? PIPELINE.loading : undefined}
                />
                <Skeleton shape="text" width="half" />
                <Skeleton shape="text" width="quarter" />
              </Stack>
            </Card>
          ))}
        </Stack>
      ))}
    </Grid>
  )
}
