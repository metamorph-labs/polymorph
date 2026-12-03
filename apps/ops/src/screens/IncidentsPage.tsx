import { useMemo, useState } from 'react'

import {
  Badge,
  Button,
  FilterBar,
  Link,
  ListPage,
  SearchInput,
  SegmentedControl,
  Select,
  Table,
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
      emptyState={
        noneOpen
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
      }
    >
      <Table label={words.title} caption={words.title}>
        <Table.Head>
          <Table.Row>
            <Table.Header>{words.columns.incident}</Table.Header>
            <Table.Header>{words.columns.severity}</Table.Header>
            <Table.Header>{words.columns.status}</Table.Header>
            <Table.Header>{words.columns.services}</Table.Header>
            <Table.Header>{words.columns.commander}</Table.Header>
            <Table.Header numeric>{words.columns.started}</Table.Header>
            <Table.Header numeric>{words.columns.lasted}</Table.Header>
          </Table.Row>
        </Table.Head>
        <Table.Body>
          {rows.map((incident) => (
            <Table.Row key={incident.id}>
              <Table.Cell>
                <Link
                  href={paths.incident(incident.id)}
                >{`${incident.id} · ${incident.title}`}</Link>
              </Table.Cell>
              <Table.Cell>
                <Badge tone={SEVERITY_TONE[incident.severity]}>
                  {SEVERITY_LABEL[incident.severity]}
                </Badge>
              </Table.Cell>
              <Table.Cell>
                <Badge tone={INCIDENT_TONE[incident.status]}>
                  {INCIDENT_STATUS[incident.status]}
                </Badge>
              </Table.Cell>
              <Table.Cell>{names(incident.serviceIds)}</Table.Cell>
              <Table.Cell>{nameOf(incident.commanderId)}</Table.Cell>
              <Table.Cell numeric>{ago(incident.startedAt, now)}</Table.Cell>
              <Table.Cell numeric>
                {incident.resolvedAt === null
                  ? `${span(now - incident.startedAt)}, ${words.ongoing}`
                  : span(incident.resolvedAt - incident.startedAt)}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </ListPage>
  )
}
