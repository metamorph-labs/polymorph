import { useState } from 'react'

import {
  Button,
  DataTable,
  DescriptionList,
  FilterBar,
  HoverCard,
  Inline,
  Link,
  ListPage,
  Pagination,
  SearchInput,
  SegmentedControl,
  Select,
  Stack,
  Text,
  toast,
  type DataTableColumn,
  type DataTableSort,
} from '@polymorph/react-ui'

import type { Invoice, InvoiceState } from '../data/types'
import { dayOf, dayText, money } from '../format'
import { clientOf, clientTotals, stateOf, summarise, totalOf } from '../logic/invoices'
import { useSearchKey } from '../parts/keys'
import { StatusBadge } from '../parts/StatusBadge'
import { useInvoiceActs } from '../product/acts'
import { useProduct } from '../product/ProductShell'
import { navigate, paths, useParam, withParam } from '../router'
import { useAccount, useStore } from '../state/store'
import { APP, INVOICES } from '../words/app'

const PAGE_SIZE = 12

/** `open` is every sent invoice, overdue or not: what the dashboard's list links to. */
const FILTERS = ['all', 'draft', 'sent', 'overdue', 'paid'] as const
type Filter = (typeof FILTERS)[number] | 'open'

const isFilter = (value: string | null): value is Filter =>
  value === 'open' || FILTERS.includes(value as (typeof FILTERS)[number])

/**
 * The invoices: searched, filtered by state and by client, sorted and paged. The filters are in
 * the address, so a filtered list can be linked to and the back button undoes a filter. Several
 * invoices can be sent, marked as paid or deleted at once.
 */
export function InvoicesPage() {
  const words = INVOICES
  const { now, loaded } = useStore()
  const account = useAccount()
  const product = useProduct()
  const acts = useInvoiceActs(account)
  useSearchKey()
  const today = dayOf(now())
  const currency = account.business.currency
  const statusParam = useParam('status')
  const filter: Filter = isFilter(statusParam) ? statusParam : 'all'
  const clientId = useParam('client')
  const query = useParam('q') ?? ''
  const page = Math.max(1, Number(useParam('page') ?? '1') || 1)
  const [sort, setSort] = useState<DataTableSort>({ key: 'issued', direction: 'desc' })
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set())

  const set = (name: string, value: string | null) => {
    const href = withParam(name, value)
    // A new filter starts at its first page.
    const url = new URL(href, window.location.origin)
    if (name !== 'page') url.searchParams.delete('page')
    navigate(url.pathname + url.search, { replace: name === 'q' })
    setSelection(new Set())
  }

  const text = query.trim().toLowerCase()
  const listed = account.invoices.filter((invoice) => {
    const state = stateOf(invoice, today)
    if (filter === 'open' ? invoice.status !== 'sent' : filter !== 'all' && state !== filter)
      return false
    if (clientId !== null && invoice.clientId !== clientId) return false
    if (text === '') return true
    const client = clientOf(account, invoice.clientId)?.name ?? ''
    return (
      invoice.number.toLowerCase().includes(text) ||
      client.toLowerCase().includes(text) ||
      invoice.lines.some((line) => line.description.toLowerCase().includes(text))
    )
  })

  const direction = sort.direction === 'asc' ? 1 : -1
  const sorted = [...listed].sort((a, b) => {
    switch (sort.key) {
      case 'number':
        return a.number.localeCompare(b.number) * direction
      case 'client':
        return (
          (clientOf(account, a.clientId)?.name ?? '').localeCompare(
            clientOf(account, b.clientId)?.name ?? '',
          ) * direction
        )
      case 'due':
        return a.due.localeCompare(b.due) * direction
      case 'total':
        return (totalOf(a) - totalOf(b)) * direction
      default:
        return (a.issued.localeCompare(b.issued) || a.number.localeCompare(b.number)) * direction
    }
  })
  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
  const shownPage = Math.min(page, pageCount)
  const from = (shownPage - 1) * PAGE_SIZE
  const rows = sorted.slice(from, from + PAGE_SIZE)
  const totals = clientTotals(account)
  const filtered = filter !== 'all' || clientId !== null || text !== ''
  const picked = account.invoices.filter((invoice) => selection.has(invoice.id))

  const columns: DataTableColumn<Invoice>[] = [
    { key: 'number', header: words.columns.number, sortable: true, cell: (row) => row.number },
    {
      key: 'client',
      header: words.columns.client,
      sortable: true,
      width: 'fill',
      cell: (row) => {
        const client = clientOf(account, row.clientId)
        if (client === undefined) return ''
        const theirs = totals.find((each) => each.client.id === client.id)
        return (
          <HoverCard
            content={
              <Stack gap={3}>
                <Text size="sm">{client.name}</Text>
                <DescriptionList
                  items={[
                    {
                      term: words.card.contact,
                      detail: client.contact === '' ? '–' : client.contact,
                    },
                    { term: words.card.city, detail: client.city === '' ? '–' : client.city },
                    { term: words.card.invoiced, detail: money(theirs?.invoiced ?? 0, currency) },
                  ]}
                />
              </Stack>
            }
          >
            <Link href={`${paths.invoices()}?client=${client.id}`}>{client.name}</Link>
          </HoverCard>
        )
      },
    },
    {
      key: 'issued',
      header: words.columns.issued,
      sortable: true,
      hideOrder: 1,
      cell: (row) => dayText(row.issued),
    },
    {
      key: 'due',
      header: words.columns.due,
      sortable: true,
      hideOrder: 2,
      cell: (row) => dayText(row.due),
    },
    {
      key: 'status',
      header: words.columns.status,
      hideOrder: 3,
      cell: (row) => <StatusBadge state={stateOf(row, today)} />,
    },
    {
      key: 'total',
      header: words.columns.total,
      sortable: true,
      numeric: true,
      hideOrder: 4,
      cell: (row) => money(totalOf(row), currency),
    },
  ]

  const bulk = (kind: 'send' | 'paid') => {
    const fit = picked.filter((invoice) => invoice.status === (kind === 'send' ? 'draft' : 'sent'))
    if (fit.length === 0) {
      toast({ title: words.bulk.nothing, durationMs: 4000 })
      return
    }
    for (const invoice of fit) {
      if (kind === 'send') acts.send(invoice, true)
      else acts.markPaid(invoice, true)
    }
    toast.success(
      kind === 'send' ? words.bulk.sentDone(fit.length) : words.bulk.paidDone(fit.length),
      { durationMs: 4000 },
    )
    setSelection(new Set())
  }

  return (
    <ListPage
      title={words.title}
      description={words.description(
        account.invoices.length,
        money(summarise(account.invoices, now()).outstanding, currency),
      )}
      filters={
        <FilterBar
          isFiltered={filtered}
          onClear={() => {
            navigate(paths.invoices())
            setSelection(new Set())
          }}
          resultCount={{ shown: listed.length, total: account.invoices.length }}
          messages={{
            clear: words.clear,
            filters: words.filters,
            resultCount: ({ shown, total }) => words.count(shown, total ?? shown),
          }}
          search={
            <SearchInput
              aria-label={words.search.label}
              placeholder={words.search.placeholder}
              clearLabel={words.search.clear}
              shortcut="/"
              value={query}
              onChange={(value) => set('q', value)}
            />
          }
        >
          <SegmentedControl
            size="sm"
            label={words.status.label}
            value={filter === 'open' ? 'sent' : filter}
            onChange={(value) => set('status', value === 'all' ? null : value)}
            options={FILTERS.map((each) => ({
              value: each,
              label: each === 'all' ? words.status.all : APP.status[each as InvoiceState],
            }))}
          />
          <Select
            size="sm"
            aria-label={words.client.label}
            emptyOption={words.client.all}
            placeholder={words.client.all}
            options={[...account.clients]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((client) => ({ value: client.id, label: client.name }))}
            value={clientId}
            onChange={(value) => set('client', value)}
          />
        </FilterBar>
      }
      emptyState={account.invoices.length === 0 ? words.empty.none : words.empty.filtered}
    >
      <DataTable
        label={words.table}
        loading={!loaded}
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        getRowLabel={(row) => words.row(row.number)}
        getRowName={(row) => row.number}
        onRowClick={(row) => navigate(paths.invoice(row.id))}
        sort={sort}
        onSortChange={setSort}
        selection={selection}
        onSelectionChange={setSelection}
        messages={{
          selected: words.select.selected,
          selectAll: words.select.all,
          selectRow: words.select.row,
        }}
        bulkActions={
          <>
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={words.bulk.send}
              onClick={() => bulk('send')}
            />
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={words.bulk.paid}
              onClick={() => bulk('paid')}
            />
            {picked.length > 0 && picked.every((invoice) => invoice.status === 'draft') ? (
              <Button
                variant="outline"
                tone="danger"
                size="sm"
                label={words.bulk.delete}
                onClick={() => {
                  acts.removeDrafts(picked)
                  setSelection(new Set())
                }}
              />
            ) : null}
          </>
        }
        emptyState={
          account.invoices.length === 0
            ? {
                icon: 'document',
                ...words.empty.none,
                action: <Button label={words.new} onClick={() => product.edit(null)} />,
              }
            : {
                icon: 'filter',
                ...words.empty.filtered,
                action: (
                  <Button
                    variant="outline"
                    tone="neutral"
                    label={words.clear}
                    onClick={() => navigate(paths.invoices())}
                  />
                ),
              }
        }
        pagination={
          sorted.length === 0 ? undefined : (
            <Inline gap={4} align="center" justify="between" wrap>
              <Text size="sm" tone="secondary">
                {words.range(from + 1, from + rows.length, sorted.length)}
              </Text>
              {pageCount > 1 ? (
                <Pagination
                  label={words.pagination}
                  page={shownPage}
                  pageCount={pageCount}
                  onPageChange={(next) => set('page', next === 1 ? null : String(next))}
                />
              ) : null}
            </Inline>
          )
        }
      />
    </ListPage>
  )
}
