import { useMemo, useState } from 'react'

import {
  Badge,
  Button,
  DataTable,
  FilterBar,
  Link,
  ListPage,
  SearchInput,
  SegmentedControl,
  Select,
  type EmptyStateProps,
} from '@polymorph/react-ui'

import type { Severity } from '../data/types'
import { ago, span } from '../format'
import { paths } from '../router'
import { openIncidents } from '../state/state'
import { useApp, useLive, useRefresh } from '../state/store'
import { INCIDENT_STATUS, INCIDENTS, SEVERITY_LABEL, WORDS } from '../words'
import { INCIDENT_TONE, SEVERITY_TONE } from './parts'

type Show = 'all' | 'open' | 'resolved'
const SEVERITIES: readonly Severity[] = ['sev1', 'sev2', 'sev3']

/** Every incident, open ones first, with the filters that find one. */
export function IncidentsPage() {
  const { state, nameOf, service } = useApp()
  const { now } = useLive()
  const { refreshing, refresh } = useRefresh()
  const [query, setQuery] = useState('')
  const [show, setShow] = useState<Show>('all')
  const [severity, setSeverity] = useState<string | null>(null)
  const words = INCIDENTS

  const all = useMemo(
    () =>
      [...state.incidents].sort(
        (one, other) =>
          Number(one.resolvedAt !== null) - Number(other.resolvedAt !== null) ||
          other.startedAt - one.startedAt,
      ),
    [state.incidents],
  )
  const names = (ids: readonly string[]) => ids.map((id) => service(id)?.name ?? id).join(', ')
  const text = query.trim().toLowerCase()
  const rows = all.filter(
    (incident) =>
      (show === 'all' || (show === 'open') === (incident.resolvedAt === null)) &&
      (severity === null || incident.severity === severity) &&
      (text === '' ||
        [incident.id, incident.title, names(incident.serviceIds)].some((field) =>
          field.toLowerCase().includes(text),
        )),
  )
  const filtered = query !== '' || show !== 'all' || severity !== null
  const clear = () => {
    setQuery('')
    setShow('all')
    setSeverity(null)
  }
  const open = openIncidents(state.incidents).length
  const noneOpen = show === 'open' && query === '' && severity === null

  const emptyState: EmptyStateProps = noneOpen
    ? {
        icon: 'success',
        title: words.noneOpenTitle,
        description: words.noneOpenBody,
        action: <Button variant="soft" label={words.filters.all} onClick={clear} />,
      }
    : {
        icon: 'warning',
        title: words.emptyTitle,
        description: words.emptyBody,
        action: <Button variant="soft" label={words.clear} onClick={clear} />,
      }

  return (
    <ListPage
      title={words.title}
      description={words.description(open)}
      onRefresh={refresh}
      refreshing={refreshing}
      refreshLabel={WORDS.common.refresh}
      actions={
        <Link href={paths.newIncident} variant="button" buttonVariant="solid">
          {words.declare}
        </Link>
      }
      filters={
        <FilterBar
          search={
            <SearchInput
              size="sm"
              aria-label={words.search}
              placeholder={words.searchPlaceholder}
              value={query}
              onChange={setQuery}
            />
          }
          isFiltered={filtered}
          onClear={clear}
          resultCount={{ shown: rows.length, total: all.length }}
          messages={{
            clear: words.clear,
            resultCount: ({ shown, total }) => words.results(shown, total ?? shown),
          }}
        >
          <SegmentedControl
            size="sm"
            label={words.show}
            options={(['all', 'open', 'resolved'] as const).map((value) => ({
              value,
              label: words.filters[value],
            }))}
            value={show}
            onChange={(value) => setShow(value as Show)}
          />
          <Select
            size="sm"
            aria-label={words.severity}
            emptyOption={words.anySeverity}
            options={SEVERITIES.map((value) => ({ value, label: SEVERITY_LABEL[value] }))}
            value={severity}
            onChange={setSeverity}
          />
        </FilterBar>
      }
      empty={rows.length === 0}
      emptyState={emptyState}
    >
      <DataTable
        label={words.title}
        data={rows}
        getRowId={(incident) => incident.id}
        emptyState={emptyState}
        columns={[
          {
            key: 'incident',
            header: words.columns.incident,
            width: 'fill',
            cell: (incident) => (
              <Link href={paths.incident(incident.id)}>{`${incident.id} · ${incident.title}`}</Link>
            ),
          },
          {
            key: 'severity',
            header: words.columns.severity,
            cell: (incident) => (
              <Badge tone={SEVERITY_TONE[incident.severity]}>
                {SEVERITY_LABEL[incident.severity]}
              </Badge>
            ),
          },
          {
            key: 'status',
            header: words.columns.status,
            cell: (incident) => (
              <Badge tone={INCIDENT_TONE[incident.status]}>
                {INCIDENT_STATUS[incident.status]}
              </Badge>
            ),
          },
          {
            key: 'services',
            header: words.columns.services,
            width: 'md',
            hideOrder: 3,
            cell: (incident) => names(incident.serviceIds),
          },
          {
            key: 'commander',
            header: words.columns.commander,
            hideOrder: 2,
            cell: (incident) => nameOf(incident.commanderId),
          },
          {
            key: 'started',
            header: words.columns.started,
            numeric: true,
            hideOrder: 4,
            cell: (incident) => ago(incident.startedAt, now),
          },
          {
            key: 'lasted',
            header: words.columns.lasted,
            numeric: true,
            hideOrder: 1,
            cell: (incident) =>
              incident.resolvedAt === null
                ? `${span(now - incident.startedAt)}, ${words.ongoing}`
                : span(incident.resolvedAt - incident.startedAt),
          },
        ]}
      />
    </ListPage>
  )
}
