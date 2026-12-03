import { useMemo, useRef, useState } from 'react'

import {
  Avatar,
  Button,
  Combobox,
  DataTable,
  Dialog,
  FilterBar,
  FormField,
  Grid,
  Icon,
  Inline,
  Input,
  Link,
  ListPage,
  Pagination,
  RadioGroup,
  SearchInput,
  SegmentedControl,
  Stack,
  toast,
  type DataTableColumn,
  type DataTableSort,
  type EmptyStateProps,
} from '@polymorph/react-ui'

import type { Contact, ContactKind, Conversation } from '../data/types'
import { LOCALE, rowTime } from '../format'
import { isAddress } from '../logic/compose'
import { navigate, paths } from '../router'
import { useMail } from '../state/store'
import { CONTACTS } from '../words/contacts'

/**
 * The address book: every contact, searched, narrowed by company and kind, sorted and paged.
 * A row opens the contact. The dialog that adds a contact is the one the contact's page edits
 * with, so both refuse the same mistakes in the same words.
 */

const PAGE_SIZE = 25

type Show = 'all' | ContactKind | 'favourites'

const KINDS: readonly ContactKind[] = ['work', 'personal']

/** The newest instant each address wrote to the person, keyed by the address in lower case. */
export function lastHeardFrom(conversations: readonly Conversation[]): Map<string, string> {
  const heard = new Map<string, string>()
  for (const conversation of conversations) {
    for (const message of conversation.messages) {
      if (message.state !== 'received') continue
      const key = message.from.email.toLowerCase()
      const held = heard.get(key)
      if (held === undefined || held < message.at) heard.set(key, message.at)
    }
  }
  return heard
}

/** A contact as the table draws it: the contact and when they last wrote. */
interface Row {
  contact: Contact
  lastHeard: string | undefined
}

const collator = new Intl.Collator(LOCALE, { sensitivity: 'base' })

type TextKey = 'name' | 'company' | 'role' | 'email'

/** An empty value sorts after every written one, whichever way the column is sorted. */
function compareText(a: string, b: string, sign: number): number {
  if (a === b) return 0
  if (a === '') return 1
  if (b === '') return -1
  return sign * collator.compare(a, b)
}

function sortRows(rows: readonly Row[], sort: DataTableSort): Row[] {
  const sign = sort.direction === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const byName = collator.compare(a.contact.name, b.contact.name)
    if (sort.key === 'lastHeard') {
      // Someone who has never written sorts last, whichever way the column is sorted.
      if (a.lastHeard === b.lastHeard) return byName
      if (a.lastHeard === undefined) return 1
      if (b.lastHeard === undefined) return -1
      return sign * (a.lastHeard < b.lastHeard ? -1 : 1)
    }
    const key = sort.key as TextKey
    return compareText(a.contact[key], b.contact[key], sign) || byName
  })
}

/** Whether every word of the query is in the contact's name, company or address. */
function matches(contact: Contact, words: readonly string[]): boolean {
  const hay = `${contact.name} ${contact.company} ${contact.email}`.toLowerCase()
  return words.every((word) => hay.includes(word))
}

export function ContactsPage() {
  const { state, now } = useMail()
  const words = CONTACTS
  const [query, setQuery] = useState('')
  const [company, setCompany] = useState<string | null>(null)
  const [show, setShow] = useState<Show>('all')
  const [sort, setSort] = useState<DataTableSort>({ key: 'name', direction: 'asc' })
  const [page, setPage] = useState(1)
  const [adding, setAdding] = useState({ open: false, session: 0 })

  const rows = useMemo(() => {
    const heard = lastHeardFrom(state.conversations)
    return state.contacts.map((contact) => ({
      contact,
      lastHeard: heard.get(contact.email.toLowerCase()),
    }))
  }, [state.contacts, state.conversations])

  const companies = useMemo(
    () =>
      [...new Set(state.contacts.map((contact) => contact.company).filter((name) => name !== ''))]
        .sort(collator.compare)
        .map((name) => ({ value: name, label: name })),
    [state.contacts],
  )

  const shown = useMemo(() => {
    const queryWords = query.toLowerCase().split(/\s+/).filter(Boolean)
    const kept = rows.filter(
      ({ contact }) =>
        matches(contact, queryWords) &&
        (company === null || contact.company === company) &&
        (show === 'all' || (show === 'favourites' ? contact.favourite : contact.kind === show)),
    )
    return sortRows(kept, sort)
  }, [rows, query, company, show, sort])

  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  // A page past the end, after a filter or a delete, shows the last page instead.
  const current = Math.min(page, pageCount)
  const visible = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  const filtered = query !== '' || company !== null || show !== 'all'
  const clear = () => {
    setQuery('')
    setCompany(null)
    setShow('all')
    setPage(1)
  }
  const openNew = () => setAdding((held) => ({ open: true, session: held.session + 1 }))

  const emptyState: EmptyStateProps =
    rows.length === 0
      ? {
          icon: 'user',
          title: words.empty.none.title,
          description: words.empty.none.description,
          action: <Button variant="soft" icon="add" label={words.add} onClick={openNew} />,
        }
      : {
          icon: 'search',
          title: words.empty.filtered.title,
          description: words.empty.filtered.description,
          secondaryAction: (
            <Button variant="ghost" tone="neutral" label={words.filters.clear} onClick={clear} />
          ),
        }

  const columns: DataTableColumn<Row>[] = [
    {
      key: 'name',
      header: words.table.name,
      sortable: true,
      width: 'fill',
      cell: ({ contact }) => (
        <Inline gap={3} align="center">
          <Avatar name={contact.name} size="sm" />
          <Link variant="standalone" href={paths.contact(contact.id)}>
            {contact.name}
          </Link>
          {contact.favourite ? (
            <Icon name="favorite" size="sm" label={words.table.favourite} />
          ) : null}
        </Inline>
      ),
    },
    {
      key: 'company',
      header: words.table.company,
      sortable: true,
      hideOrder: 3,
      cell: ({ contact }) => (contact.company === '' ? words.table.noCompany : contact.company),
    },
    {
      key: 'role',
      header: words.table.role,
      sortable: true,
      hideOrder: 1,
      cell: ({ contact }) => (contact.role === '' ? words.table.noCompany : contact.role),
    },
    {
      key: 'email',
      header: words.table.email,
      hideOrder: 2,
      cell: ({ contact }) => contact.email,
    },
    {
      key: 'lastHeard',
      header: words.table.lastHeard,
      sortable: true,
      hideOrder: 4,
      cell: ({ lastHeard }) =>
        lastHeard === undefined ? words.table.never : rowTime(lastHeard, now),
    },
  ]

  return (
    <>
      <ListPage
        title={words.title}
        description={words.description(rows.length)}
        actions={<Button icon="add" label={words.add} onClick={openNew} />}
        filters={
          <FilterBar
            search={
              <SearchInput
                size="sm"
                aria-label={words.filters.search}
                placeholder={words.filters.searchPlaceholder}
                clearLabel={words.filters.clearSearch}
                value={query}
                onChange={(next) => {
                  setQuery(next)
                  setPage(1)
                }}
              />
            }
            isFiltered={filtered}
            onClear={clear}
            resultCount={filtered ? { shown: shown.length, total: rows.length } : undefined}
            // No fold: a folding bar gives each filter one compact width, and the four words of
            // the SegmentedControl do not fit in it. Below the bar's narrow width each part
            // takes its own line instead.
            messages={{
              clear: words.filters.clear,
              resultCount: words.filters.count,
              filters: words.filters.more,
            }}
          >
            <Combobox
              size="sm"
              aria-label={words.filters.company}
              placeholder={words.filters.anyCompany}
              emptyMessage={words.filters.noCompany}
              options={companies}
              value={company}
              onChange={(next) => {
                setCompany(next)
                setPage(1)
              }}
              clearable
            />
            <SegmentedControl
              size="sm"
              label={words.filters.show}
              value={show}
              onChange={(next) => {
                setShow(next as Show)
                setPage(1)
              }}
              options={[
                { value: 'all', label: words.filters.all },
                ...KINDS.map((kind) => ({ value: kind, label: words.kinds[kind] })),
                { value: 'favourites', label: words.filters.favourites },
              ]}
            />
          </FilterBar>
        }
        empty={shown.length === 0}
        emptyState={emptyState}
      >
        <DataTable
          label={words.table.label}
          columns={columns}
          data={visible}
          getRowId={(row) => row.contact.id}
          sort={sort}
          onSortChange={(next) => {
            setSort(next)
            setPage(1)
          }}
          onRowClick={(row) => navigate(paths.contact(row.contact.id))}
          emptyState={emptyState}
          pagination={
            pageCount > 1 ? (
              <Pagination
                page={current}
                pageCount={pageCount}
                onPageChange={setPage}
                label={words.pages.label}
                messages={{
                  previous: words.pages.previous,
                  next: words.pages.next,
                  page: words.pages.page,
                }}
              />
            ) : undefined
          }
        />
      </ListPage>
      <ContactDialog
        key={adding.session}
        contact={null}
        open={adding.open}
        onOpenChange={(open) => setAdding((held) => ({ ...held, open }))}
        onSaved={(contact) => navigate(paths.contact(contact.id))}
      />
    </>
  )
}

interface Draft {
  name: string
  email: string
  company: string
  role: string
  phone: string
  kind: ContactKind
}

interface Faults {
  name?: string
  email?: string
}

const draftOf = (contact: Contact | null): Draft => ({
  name: contact?.name ?? '',
  email: contact?.email ?? '',
  company: contact?.company ?? '',
  role: contact?.role ?? '',
  phone: contact?.phone ?? '',
  kind: contact?.kind ?? 'work',
})

export interface ContactDialogProps {
  /** The contact being edited, or null for a new one. */
  contact: Contact | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called with the contact once it is stored and the dialog has closed. */
  onSaved?: (contact: Contact) => void
}

/**
 * The form for a contact, new or edited. It holds the fields until Save, refuses a contact with
 * no name, an address that is not one, and an address another contact has, and says so under
 * the field. Its parent gives it a new `key` each time it opens, so it starts from the contact.
 */
export function ContactDialog({ contact, open, onOpenChange, onSaved }: ContactDialogProps) {
  const { state, dispatch, newId } = useMail()
  const words = CONTACTS.form
  const [draft, setDraft] = useState(() => draftOf(contact))
  const [faults, setFaults] = useState<Faults>({})
  const nameField = useRef<HTMLInputElement>(null)
  const emailField = useRef<HTMLInputElement>(null)

  const set = <Key extends keyof Draft>(key: Key, value: Draft[Key]) => {
    setDraft((held) => ({ ...held, [key]: value }))
    if (key === 'name' || key === 'email') {
      setFaults((held) => ({ ...held, [key]: undefined }))
    }
  }

  const check = (): Faults => {
    const email = draft.email.trim()
    const owner = state.contacts.find(
      (held) => held.id !== contact?.id && held.email.toLowerCase() === email.toLowerCase(),
    )
    return {
      name: draft.name.trim() === '' ? words.errors.name : undefined,
      email:
        email === ''
          ? words.errors.email
          : !isAddress(email)
            ? words.errors.invalid(email)
            : owner !== undefined
              ? words.errors.taken(owner.name)
              : undefined,
    }
  }

  const save = () => {
    const found = check()
    if (found.name !== undefined || found.email !== undefined) {
      setFaults(found)
      ;(found.name !== undefined ? nameField : emailField).current?.focus()
      return
    }
    const fields = {
      name: draft.name.trim(),
      email: draft.email.trim(),
      company: draft.company.trim(),
      role: draft.role.trim(),
      phone: draft.phone.trim(),
      kind: draft.kind,
    }
    const saved: Contact =
      contact === null
        ? { id: newId('contact'), notes: '', favourite: false, ...fields }
        : { ...contact, ...fields }
    dispatch({ type: 'saveContact', contact: saved })
    toast.success(
      contact === null ? CONTACTS.done.created(saved.name) : CONTACTS.done.saved(saved.name),
    )
    onOpenChange(false)
    onSaved?.(saved)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={contact === null ? words.newTitle : words.editTitle(contact.name)}
      description={contact === null ? words.newDescription : words.editDescription}
      closeLabel={words.close}
      footer={
        <>
          <Button
            variant="outline"
            tone="neutral"
            label={words.cancel}
            onClick={() => onOpenChange(false)}
          />
          <Button
            icon="confirm"
            label={contact === null ? words.create : words.save}
            onClick={save}
          />
        </>
      }
    >
      <Stack gap={4}>
        <FormField label={words.name} error={faults.name} required>
          <Input
            controlRef={nameField}
            value={draft.name}
            onChange={(value) => set('name', value)}
            placeholder={words.namePlaceholder}
            autoComplete="off"
          />
        </FormField>
        <FormField label={words.email} error={faults.email} required>
          <Input
            controlRef={emailField}
            type="email"
            value={draft.email}
            onChange={(value) => set('email', value)}
            placeholder={words.emailPlaceholder}
            autoComplete="off"
          />
        </FormField>
        <Grid columns={2} gap={4}>
          <FormField label={words.company}>
            <Input
              value={draft.company}
              onChange={(value) => set('company', value)}
              placeholder={words.companyPlaceholder}
            />
          </FormField>
          <FormField label={words.role}>
            <Input
              value={draft.role}
              onChange={(value) => set('role', value)}
              placeholder={words.rolePlaceholder}
            />
          </FormField>
        </Grid>
        <Grid columns={2} gap={4}>
          <FormField label={words.phone}>
            <Input
              type="tel"
              value={draft.phone}
              onChange={(value) => set('phone', value)}
              placeholder={words.phonePlaceholder}
            />
          </FormField>
          <FormField label={words.kind}>
            <RadioGroup
              orientation="horizontal"
              value={draft.kind}
              onChange={(value) => set('kind', value as ContactKind)}
              options={KINDS.map((kind) => ({ value: kind, label: CONTACTS.kinds[kind] }))}
            />
          </FormField>
        </Grid>
      </Stack>
    </Dialog>
  )
}
