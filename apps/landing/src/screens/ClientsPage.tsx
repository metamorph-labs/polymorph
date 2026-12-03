import { useState } from 'react'

import {
  Avatar,
  Button,
  DataTable,
  Drawer,
  FilterBar,
  FormField,
  Inline,
  Input,
  Link,
  ListPage,
  SearchInput,
  Sparkline,
  Stack,
  Text,
  toast,
  type DataTableColumn,
  type DataTableSort,
} from '@polymorph/react-ui'

import type { Client } from '../data/types'
import { addMonths, dayOf, money, monthOf } from '../format'
import { clientTotals, totalOf, type ClientTotals } from '../logic/invoices'
import { isEmail, makeId } from '../logic/validate'
import { useSearchKey } from '../parts/keys'
import { paths, useParam, withParam, navigate } from '../router'
import { useAccount, useStore } from '../state/store'
import { CLIENTS } from '../words/app'

interface Draft {
  id: string | null
  name: string
  contact: string
  email: string
  city: string
}

const BLANK: Draft = { id: null, name: '', contact: '', email: '', city: '' }

/** What stops a client from being saved, by field. */
export function clientFaults(
  draft: Draft,
  others: readonly Client[],
): Partial<Record<'name' | 'email', string>> {
  const words = CLIENTS.editor
  const faults: Partial<Record<'name' | 'email', string>> = {}
  const name = draft.name.trim()
  if (name === '') faults.name = words.name.missing
  else if (
    others.some((each) => each.id !== draft.id && each.name.toLowerCase() === name.toLowerCase())
  )
    faults.name = words.name.taken
  if (draft.email.trim() !== '' && !isEmail(draft.email)) faults.email = words.email.invalid
  return faults
}

/**
 * The clients, with what each has been invoiced and what each still owes. A row opens the client
 * in a drawer. A client with invoices cannot be deleted, because the invoices name them.
 */
export function ClientsPage() {
  const words = CLIENTS
  const { dispatch, now, random, loaded } = useStore()
  const account = useAccount()
  useSearchKey()
  const currency = account.business.currency
  const query = useParam('q') ?? ''
  const [sort, setSort] = useState<DataTableSort>({ key: 'name', direction: 'asc' })
  const [draft, setDraft] = useState<Draft | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const text = query.trim().toLowerCase()
  const totals = clientTotals(account)
  const listed = totals.filter(
    ({ client }) =>
      text === '' ||
      [client.name, client.contact, client.city, client.email].some((field) =>
        field.toLowerCase().includes(text),
      ),
  )
  const direction = sort.direction === 'asc' ? 1 : -1
  const rows = [...listed].sort((a, b) => {
    switch (sort.key) {
      case 'invoices':
        return (a.count - b.count) * direction
      case 'invoiced':
        return (a.invoiced - b.invoiced) * direction
      case 'outstanding':
        return (a.outstanding - b.outstanding) * direction
      default:
        return a.client.name.localeCompare(b.client.name) * direction
    }
  })

  const open = (next: Draft) => {
    setSubmitted(false)
    setDraft(next)
  }
  const faults = draft === null ? {} : clientFaults(draft, account.clients)
  const count =
    draft?.id == null ? 0 : (totals.find((each) => each.client.id === draft.id)?.count ?? 0)

  const save = () => {
    if (draft === null) return
    setSubmitted(true)
    if (Object.keys(faults).length > 0) return
    dispatch({
      type: 'client/save',
      client: {
        id: draft.id ?? makeId('client', random(), now()),
        name: draft.name.trim(),
        contact: draft.contact.trim(),
        email: draft.email.trim(),
        city: draft.city.trim(),
      },
    })
    setDraft(null)
    toast.success(words.saved, { durationMs: 3000 })
  }

  const remove = () => {
    const index = account.clients.findIndex((each) => each.id === draft?.id)
    const client = account.clients[index]
    if (client === undefined) return
    dispatch({ type: 'client/remove', id: client.id })
    setDraft(null)
    toast({
      title: words.deleted(client.name),
      durationMs: 7000,
      action: {
        label: words.undo,
        onClick: () => dispatch({ type: 'client/restore', client, index }),
      },
    })
  }

  // The six months up to this one, oldest first.
  const thisMonth = monthOf(dayOf(now()))
  const months = Array.from({ length: 6 }, (_, index) => addMonths(thisMonth, index - 5))

  const columns: DataTableColumn<ClientTotals>[] = [
    {
      key: 'name',
      header: words.columns.name,
      sortable: true,
      width: 'fill',
      cell: (row) => (
        <Inline gap={3} align="center">
          <Avatar name={row.client.name} size="sm" />
          <Text size="sm">{row.client.name}</Text>
        </Inline>
      ),
    },
    {
      key: 'contact',
      header: words.columns.contact,
      hideOrder: 3,
      cell: (row) => row.client.contact,
    },
    { key: 'city', header: words.columns.city, hideOrder: 2, cell: (row) => row.client.city },
    {
      key: 'trend',
      header: words.columns.trend,
      hideOrder: 1,
      cell: (row) => (
        <Sparkline
          size="sm"
          label={words.trend(row.client.name)}
          data={months.map((month) =>
            account.invoices
              .filter(
                (invoice) =>
                  invoice.clientId === row.client.id &&
                  invoice.status !== 'draft' &&
                  monthOf(invoice.issued) === month,
              )
              .reduce((sum, invoice) => sum + totalOf(invoice), 0),
          )}
        />
      ),
    },
    {
      key: 'invoices',
      header: words.columns.invoices,
      sortable: true,
      numeric: true,
      hideOrder: 4,
      cell: (row) => row.count,
    },
    {
      key: 'invoiced',
      header: words.columns.invoiced,
      sortable: true,
      numeric: true,
      hideOrder: 5,
      cell: (row) => money(row.invoiced, currency),
    },
    {
      key: 'outstanding',
      header: words.columns.outstanding,
      sortable: true,
      numeric: true,
      cell: (row) => money(row.outstanding, currency),
    },
  ]

  const set = (field: keyof Omit<Draft, 'id'>) => (value: string) =>
    setDraft((held) => (held === null ? held : { ...held, [field]: value }))
  const shown = (field: 'name' | 'email') => (submitted ? faults[field] : undefined)

  return (
    <>
      <ListPage
        title={words.title}
        description={words.description(account.clients.length)}
        actions={<Button icon="add" label={words.new} onClick={() => open(BLANK)} />}
        filters={
          <FilterBar
            isFiltered={text !== ''}
            onClear={() => navigate(paths.clients)}
            resultCount={{ shown: listed.length, total: account.clients.length }}
            messages={{
              resultCount: ({ shown: some, total }) => words.count(some, total ?? some),
            }}
            search={
              <SearchInput
                aria-label={words.search.label}
                placeholder={words.search.placeholder}
                clearLabel={words.search.clear}
                shortcut="/"
                value={query}
                onChange={(value) =>
                  navigate(withParam('q', value === '' ? null : value), { replace: true })
                }
              />
            }
          />
        }
        emptyState={account.clients.length === 0 ? words.empty.none : words.empty.filtered}
      >
        <DataTable
          label={words.table}
          loading={!loaded}
          columns={columns}
          data={rows}
          getRowId={(row) => row.client.id}
          getRowLabel={(row) => words.row(row.client.name)}
          getRowName={(row) => row.client.name}
          onRowClick={(row) => open({ ...row.client })}
          sort={sort}
          onSortChange={setSort}
          emptyState={
            account.clients.length === 0
              ? {
                  icon: 'user',
                  ...words.empty.none,
                  action: <Button label={words.new} onClick={() => open(BLANK)} />,
                }
              : { icon: 'filter', ...words.empty.filtered }
          }
        />
      </ListPage>
      <Drawer
        open={draft !== null}
        onOpenChange={(next) => {
          if (!next) setDraft(null)
        }}
        title={draft?.id == null ? words.editor.new : words.editor.edit(draft.name)}
        description={words.editor.description}
        footer={
          <>
            <Button
              variant="outline"
              tone="neutral"
              label={words.editor.cancel}
              onClick={() => setDraft(null)}
            />
            <Button label={words.editor.save} onClick={save} />
          </>
        }
      >
        {draft === null ? null : (
          <Stack gap={5}>
            <FormField label={words.editor.name.label} required error={shown('name')}>
              <Input value={draft.name} onChange={set('name')} autoComplete="off" />
            </FormField>
            <FormField label={words.editor.contact.label}>
              <Input value={draft.contact} onChange={set('contact')} autoComplete="off" />
            </FormField>
            <FormField
              label={words.editor.email.label}
              description={words.editor.email.description}
              error={shown('email')}
            >
              <Input type="email" value={draft.email} onChange={set('email')} autoComplete="off" />
            </FormField>
            <FormField label={words.editor.city.label}>
              <Input value={draft.city} onChange={set('city')} autoComplete="off" />
            </FormField>
            {draft.id === null ? null : count > 0 ? (
              <Stack gap={3}>
                <Inline>
                  <Link variant="standalone" href={`${paths.invoices()}?client=${draft.id}`}>
                    {words.editor.invoices(count)}
                  </Link>
                </Inline>
                <Text size="sm" tone="secondary">
                  {words.editor.locked}
                </Text>
              </Stack>
            ) : (
              <Inline>
                <Button
                  variant="outline"
                  tone="danger"
                  icon="delete"
                  label={words.editor.delete}
                  onClick={remove}
                />
              </Inline>
            )}
          </Stack>
        )}
      </Drawer>
    </>
  )
}
