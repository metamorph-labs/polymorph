import { useMemo, useState } from 'react'

import {
  Button,
  DataTable,
  FilterBar,
  Link,
  ListPage,
  Pagination,
  SearchInput,
  Select,
  Stack,
  Text,
  type DataTableColumn as Column,
} from '@polymorph/react-ui'

import { INDUSTRIES } from '../data/catalog'
import { REGIONS, type Region } from '../data/types'
import { FORMAT } from '../format'
import { accountRows, type AccountRow } from '../logic/metrics'
import { navigate, paths } from '../router'
import { useApp, useFirstLoad } from '../state/store'
import { ACCOUNTS, COMMON, REGION_LABEL } from '../words'

const PAGE_SIZE = 12

type SortKey = 'account' | 'region' | 'owner' | 'open' | 'pipeline' | 'won' | 'last'

/** Every account Corvane sells to, with what is open and what has been won. */
export function AccountsPage() {
  const { state, reps, today, person } = useApp()
  const loading = useFirstLoad('accounts')
  const words = ACCOUNTS
  const [query, setQuery] = useState('')
  const [region, setRegion] = useState<Region | null>(null)
  const [industry, setIndustry] = useState<string | null>(null)
  const [ownerId, setOwnerId] = useState<string | null>(null)
  const [sort, setSort] = useState<{ key: string; direction: 'asc' | 'desc' }>({
    key: 'pipeline',
    direction: 'desc',
  })
  const [page, setPage] = useState(1)

  const rows = useMemo(
    () => accountRows(state.accounts, state.deals, state.activities),
    [state.accounts, state.deals, state.activities],
  )
  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase()
    const sign = sort.direction === 'asc' ? 1 : -1
    const by: Record<SortKey, (one: AccountRow, other: AccountRow) => number> = {
      account: (one, other) => one.account.name.localeCompare(other.account.name),
      region: (one, other) =>
        REGION_LABEL[one.account.region].localeCompare(REGION_LABEL[other.account.region]),
      owner: (one, other) =>
        (person(one.account.ownerId)?.name ?? '').localeCompare(
          person(other.account.ownerId)?.name ?? '',
        ),
      open: (one, other) => one.open - other.open,
      pipeline: (one, other) => one.pipeline - other.pipeline,
      won: (one, other) => one.won - other.won,
      last: (one, other) => (one.last ?? 0) - (other.last ?? 0),
    }
    const compare = by[sort.key as SortKey]
    return rows
      .filter(({ account }) => {
        if (region !== null && account.region !== region) return false
        if (industry !== null && account.industry !== industry) return false
        if (ownerId !== null && account.ownerId !== ownerId) return false
        return (
          text === '' ||
          account.name.toLowerCase().includes(text) ||
          account.city.toLowerCase().includes(text)
        )
      })
      .sort(
        (one, other) =>
          sign * compare(one, other) || one.account.name.localeCompare(other.account.name),
      )
  }, [rows, query, region, industry, ownerId, sort, person])

  const narrow =
    <Value,>(set: (value: Value) => void) =>
    (value: Value) => {
      set(value)
      setPage(1)
    }
  const isFiltered = query !== '' || region !== null || industry !== null || ownerId !== null
  const clear = () => {
    setQuery('')
    setRegion(null)
    setIndustry(null)
    setOwnerId(null)
    setPage(1)
  }
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const at = Math.min(page, pageCount)

  const columns: Column<AccountRow>[] = [
    {
      key: 'account',
      header: words.columns.account,
      sortable: true,
      width: 'fill',
      cell: ({ account }) => (
        <Stack gap={1}>
          <Link href={paths.account(account.id)} variant="standalone">
            {account.name}
          </Link>
          <Text size="sm" tone="secondary">
            {words.detail.meta(account.industry, account.city)}
          </Text>
        </Stack>
      ),
    },
    {
      key: 'region',
      header: words.columns.region,
      sortable: true,
      hideOrder: 2,
      cell: ({ account }) => REGION_LABEL[account.region],
    },
    {
      key: 'owner',
      header: words.columns.owner,
      sortable: true,
      hideOrder: 3,
      cell: ({ account }) => person(account.ownerId)?.name ?? '',
    },
    {
      key: 'open',
      header: words.columns.open,
      sortable: true,
      numeric: true,
      hideOrder: 4,
      cell: (row) => FORMAT.count(row.open),
    },
    {
      key: 'pipeline',
      header: words.columns.pipeline,
      sortable: true,
      numeric: true,
      cell: (row) => FORMAT.short(row.pipeline),
    },
    {
      key: 'won',
      header: words.columns.won,
      sortable: true,
      numeric: true,
      hideOrder: 5,
      cell: (row) => FORMAT.short(row.won),
    },
    {
      key: 'last',
      header: words.columns.last,
      sortable: true,
      hideOrder: 1,
      cell: (row) => (row.last === null ? words.never : COMMON.fromToday(row.last - today)),
    },
  ]

  return (
    <ListPage
      title={words.title}
      description={words.description(state.accounts.length)}
      empty={!loading && filtered.length === 0}
      emptyState={{
        icon: 'search',
        title: words.empty.title,
        description: words.empty.body,
        action: <Button variant="outline" tone="neutral" label={words.clear} onClick={clear} />,
      }}
      filters={
        <FilterBar
          fold="narrow"
          isFiltered={isFiltered}
          onClear={clear}
          resultCount={{ shown: filtered.length, total: rows.length }}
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
              value={query}
              onChange={narrow(setQuery)}
            />
          }
        >
          <Select
            size="sm"
            aria-label={words.region}
            options={REGIONS.map((value) => ({ value, label: REGION_LABEL[value] }))}
            emptyOption={words.anyRegion}
            value={region}
            onChange={(value) => narrow(setRegion)(value as Region | null)}
          />
          <Select
            size="sm"
            aria-label={words.industry}
            options={INDUSTRIES.map((value) => ({ value, label: value }))}
            emptyOption={words.anyIndustry}
            value={industry}
            onChange={narrow(setIndustry)}
          />
          <Select
            size="sm"
            aria-label={words.owner}
            options={reps.map((rep) => ({ value: rep.id, label: rep.name }))}
            emptyOption={words.anyOwner}
            value={ownerId}
            onChange={narrow(setOwnerId)}
          />
        </FilterBar>
      }
    >
      <DataTable
        label={words.table}
        columns={columns}
        data={filtered.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE)}
        getRowId={(row) => row.account.id}
        getRowName={(row) => row.account.name}
        onRowClick={(row) => navigate(paths.account(row.account.id))}
        loading={loading}
        sort={sort}
        onSortChange={(next) => {
          setSort(next)
          setPage(1)
        }}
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
    </ListPage>
  )
}
