import { useMemo, useState } from 'react'

import {
  Avatar,
  Button,
  DataTable,
  FilterBar,
  Inline,
  Link,
  ListPage,
  Pagination,
  SearchInput,
  Select,
  Skeleton,
  Stack,
  type EmptyStateProps,
  Text,
  type SortDirection,
} from '@polymorph/react-ui'

import type { Appointment, Patient } from '../data/types'
import { fullName, phoneText } from '../format'
import { byTime, holdsTime } from '../logic/schedule'
import { addDays, ageOn } from '../logic/time'
import { navigate, paths } from '../router'
import { useApp, useLoaded } from '../state/store'
import { WORDS } from '../words'

const PER_PAGE = 20
const SHOWS = ['booked', 'allergies', 'recent', 'missed'] as const
type Show = (typeof SHOWS)[number]
type SortKey = 'name' | 'born' | 'next' | 'last'

interface Row {
  patient: Patient
  next: Appointment | undefined
  last: Appointment | undefined
  missed: boolean
}

/**
 * Everyone registered, searched, filtered, sorted and paged. The search reads names, phone
 * numbers, postcodes and patient numbers, so the desk finds a person by whatever the caller says.
 */
export function PatientsPage() {
  const app = useApp()
  const { state, can, format, today, now } = app
  const words = WORDS.patients
  const ready = useLoaded('patients')
  const [query, setQuery] = useState('')
  const [clinicId, setClinicId] = useState<string | null>(null)
  const [show, setShow] = useState<Show | null>(null)
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection }>({
    key: 'name',
    direction: 'asc',
  })
  const [page, setPage] = useState(1)

  const rows = useMemo<Row[]>(() => {
    const visits = new Map<string, Appointment[]>()
    for (const entry of state.appointments) {
      if (!holdsTime(entry)) continue
      const own = visits.get(entry.patientId)
      if (own === undefined) visits.set(entry.patientId, [entry])
      else own.push(entry)
    }
    const since = addDays(today, -60)
    return state.patients.map((patient) => {
      const own = (visits.get(patient.id) ?? []).sort(byTime)
      const upcoming = (entry: Appointment) =>
        entry.day > today || (entry.day === today && entry.start >= now.minute)
      return {
        patient,
        next: own.find(upcoming),
        last: own.filter((entry) => !upcoming(entry)).at(-1),
        missed: own.some((entry) => entry.status === 'no-show' && entry.day >= since),
      }
    })
  }, [state.appointments, state.patients, today, now.minute])

  const needle = query.trim().toLowerCase()
  const recentFrom = addDays(today, -90)
  const matching = rows.filter(({ patient, next, missed }) => {
    if (clinicId !== null && patient.clinicId !== clinicId) return false
    if (show === 'booked' && next === undefined) return false
    if (show === 'allergies' && patient.allergies === '') return false
    if (show === 'recent' && patient.registered < recentFrom) return false
    if (show === 'missed' && !missed) return false
    if (needle === '') return true
    return [fullName(patient), patient.preferred, patient.phone, patient.postcode, patient.id]
      .join(' ')
      .toLowerCase()
      .includes(needle)
  })

  const direction = sort.direction === 'asc' ? 1 : -1
  const whenOf = (visit: Appointment | undefined) =>
    visit === undefined ? null : `${visit.day}${String(visit.start).padStart(4, '0')}`
  const sorted = [...matching].sort((a, b) => {
    const left =
      sort.key === 'name'
        ? `${a.patient.last} ${a.patient.first}`
        : sort.key === 'born'
          ? a.patient.dob
          : whenOf(sort.key === 'next' ? a.next : a.last)
    const right =
      sort.key === 'name'
        ? `${b.patient.last} ${b.patient.first}`
        : sort.key === 'born'
          ? b.patient.dob
          : whenOf(sort.key === 'next' ? b.next : b.last)
    // A patient with no such visit sorts last in either direction.
    if (left === null || right === null) return left === right ? 0 : left === null ? 1 : -1
    return left.localeCompare(right) * direction
  })

  const pageCount = Math.max(1, Math.ceil(sorted.length / PER_PAGE))
  const shownPage = Math.min(page, pageCount)
  const shown = sorted.slice((shownPage - 1) * PER_PAGE, shownPage * PER_PAGE)
  const filtered = needle !== '' || clinicId !== null || show !== null
  const clear = () => {
    setQuery('')
    setClinicId(null)
    setShow(null)
    setPage(1)
  }
  const emptyState: EmptyStateProps =
    rows.length === 0
      ? { icon: 'team', title: words.noneTitle, description: words.noneBody }
      : {
          icon: 'search',
          title: words.emptyTitle,
          description: words.emptyBody,
          action: <Button variant="soft" label={words.emptyAction} onClick={clear} />,
        }
  const visitCell = (visit: Appointment | undefined) =>
    visit === undefined ? (
      <Text size="sm" tone="secondary">
        {words.none}
      </Text>
    ) : (
      words.visitCell(format.day(visit.day, today), format.time(visit.start))
    )

  return (
    <ListPage
      title={words.title}
      description={words.description(state.patients.length)}
      actions={
        can.records ? (
          <Button icon="add" label={words.register} onClick={() => navigate(paths.newPatient)} />
        ) : undefined
      }
      filters={
        <FilterBar
          isFiltered={filtered}
          onClear={clear}
          resultCount={{ shown: matching.length, total: rows.length }}
          messages={{
            clear: words.clear,
            filters: words.filters,
            resultCount: ({ shown: count, total }) => words.results(count, total ?? count),
          }}
          search={
            <SearchInput
              placeholder={words.search}
              value={query}
              onChange={(value) => {
                setQuery(value)
                setPage(1)
              }}
            />
          }
        >
          <Select
            aria-label={words.clinic}
            emptyOption={WORDS.common.allClinics}
            options={state.clinics.map((entry) => ({ value: entry.id, label: entry.name }))}
            value={clinicId}
            onChange={(value) => {
              setClinicId(value)
              setPage(1)
            }}
          />
          <Select
            aria-label={words.show}
            emptyOption={words.showAll}
            options={SHOWS.map((value) => ({ value, label: words.shows[value] }))}
            value={show}
            onChange={(value) => {
              setShow(value as Show | null)
              setPage(1)
            }}
          />
        </FilterBar>
      }
      empty={ready && matching.length === 0}
      emptyState={emptyState}
    >
      {!ready ? (
        <Stack gap={3} p={5}>
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} shape="rect" size={7} />
          ))}
        </Stack>
      ) : (
        <Stack gap={4}>
          <DataTable
            label={words.table}
            data={shown}
            getRowId={({ patient }) => patient.id}
            getRowName={({ patient }) => fullName(patient)}
            sort={sort}
            onSortChange={(next) => {
              setSort(next as typeof sort)
              setPage(1)
            }}
            emptyState={emptyState}
            columns={[
              {
                key: 'name',
                header: words.columns.name,
                sortable: true,
                width: 'fill',
                cell: ({ patient }) => (
                  <Inline gap={3} align="center" wrap={false}>
                    <Avatar name={fullName(patient)} size="md" />
                    <Stack gap={0}>
                      <Link href={paths.patient(patient.id)} variant="standalone">
                        {fullName(patient)}
                      </Link>
                      <Text size="sm" tone="secondary">
                        {words.number(patient.id)}
                      </Text>
                    </Stack>
                  </Inline>
                ),
              },
              {
                key: 'born',
                header: words.columns.born,
                sortable: true,
                hideOrder: 3,
                cell: ({ patient }) =>
                  words.bornCell(
                    format.date(patient.dob),
                    WORDS.common.age(ageOn(patient.dob, today)),
                  ),
              },
              {
                key: 'phone',
                header: words.columns.phone,
                hideOrder: 4,
                cell: ({ patient }) => phoneText(patient.phone),
              },
              {
                key: 'clinic',
                header: words.columns.clinic,
                hideOrder: 1,
                cell: ({ patient }) => app.clinic(patient.clinicId)?.name ?? WORDS.common.clinic,
              },
              {
                key: 'next',
                header: words.columns.next,
                sortable: true,
                cell: ({ next }) => visitCell(next),
              },
              {
                key: 'last',
                header: words.columns.last,
                sortable: true,
                hideOrder: 2,
                cell: ({ last }) => visitCell(last),
              },
            ]}
          />
          {pageCount > 1 ? (
            <Inline justify="end" p={3}>
              <Pagination
                label={words.pages}
                page={shownPage}
                pageCount={pageCount}
                onPageChange={setPage}
                messages={{
                  previous: words.previousPage,
                  next: words.nextPage,
                  page: words.page,
                }}
              />
            </Inline>
          ) : null}
        </Stack>
      )}
    </ListPage>
  )
}
