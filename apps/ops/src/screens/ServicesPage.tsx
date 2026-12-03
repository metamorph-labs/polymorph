import { useMemo, useState } from 'react'

import {
  Badge,
  Button,
  Code,
  DataTable,
  FilterBar,
  Link,
  ListPage,
  SearchInput,
  Select,
  Skeleton,
  type EmptyStateProps,
} from '@polymorph/react-ui'

import { SERVICES } from '../data/catalog'
import type { Tier } from '../data/types'
import { millis, percent, rate } from '../format'
import { currentDeploy } from '../logic/deploys'
import { healthOf, sampleAt, type Health } from '../logic/metrics'
import { paths } from '../router'
import { useApp, useFirstLoad, useLive, useRefresh } from '../state/store'
import { ENV_LABEL, HEALTH_LABEL, SERVICES_PAGE, TIER_LABEL, WORDS } from '../words'
import { HEALTH_TONE } from './parts'

type SortKey = 'name' | 'health' | 'requests' | 'errors' | 'p95' | 'team'
type Sort = { key: SortKey; direction: 'asc' | 'desc' }

const HEALTH_ORDER: Record<Health, number> = { down: 0, degraded: 1, healthy: 2 }
const TEAMS = [...new Set(SERVICES.map((service) => service.team))].sort()
const HEALTHS: readonly Health[] = ['healthy', 'degraded', 'down']
const TIERS: readonly Tier[] = ['critical', 'standard', 'internal']

/** The services in the environment the frame names: searched, filtered and sorted. */
export function ServicesPage() {
  const { state } = useApp()
  const { now, effects } = useLive()
  const loading = useFirstLoad('services')
  const { refreshing, refresh } = useRefresh()
  const [query, setQuery] = useState('')
  const [team, setTeam] = useState<string | null>(null)
  const [health, setHealth] = useState<string | null>(null)
  const [tier, setTier] = useState<string | null>(null)
  const [sort, setSort] = useState<Sort>({ key: 'health', direction: 'asc' })
  const env = state.env
  const beat = Math.floor(now / 5000) * 5000
  const words = SERVICES_PAGE

  const rows = useMemo(() => {
    const text = query.trim().toLowerCase()
    const sign = sort.direction === 'asc' ? 1 : -1
    return SERVICES.map((service) => {
      const sample = sampleAt(service, env, beat, effects)
      return {
        service,
        sample,
        health: healthOf(service, sample),
        version: currentDeploy(state.deploys, service.id, env, beat)?.version ?? null,
      }
    })
      .filter(
        (row) =>
          (team === null || row.service.team === team) &&
          (health === null || row.health === health) &&
          (tier === null || row.service.tier === tier) &&
          (text === '' ||
            [row.service.name, row.service.team, row.service.language, row.service.summary].some(
              (field) => field.toLowerCase().includes(text),
            )),
      )
      .sort((one, other) => {
        const by: Record<SortKey, number> = {
          name: one.service.name.localeCompare(other.service.name),
          health: HEALTH_ORDER[one.health] - HEALTH_ORDER[other.health],
          requests: one.sample.rps - other.sample.rps,
          errors: one.sample.errorRate - other.sample.errorRate,
          p95: one.sample.p95 - other.sample.p95,
          team: one.service.team.localeCompare(other.service.team),
        }
        return sign * by[sort.key] || one.service.name.localeCompare(other.service.name)
      })
  }, [query, team, health, tier, sort, env, beat, effects, state.deploys])

  const filtered = query !== '' || team !== null || health !== null || tier !== null
  const clear = () => {
    setQuery('')
    setTeam(null)
    setHealth(null)
    setTier(null)
  }
  const emptyState: EmptyStateProps = {
    icon: 'search',
    title: words.emptyTitle,
    description: words.emptyBody,
    action: <Button variant="soft" label={words.clear} onClick={clear} />,
  }

  return (
    <ListPage
      title={words.title}
      description={words.description(SERVICES.length, ENV_LABEL[env])}
      onRefresh={refresh}
      refreshing={refreshing}
      refreshLabel={WORDS.common.refresh}
      actions={
        <Link href={paths.newDeploy()} variant="button" buttonVariant="solid">
          {words.deploy}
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
          resultCount={{ shown: rows.length, total: SERVICES.length }}
          messages={{
            clear: words.clear,
            resultCount: ({ shown, total }) => words.results(shown, total ?? shown),
          }}
        >
          <Select
            size="sm"
            aria-label={words.team}
            emptyOption={words.anyTeam}
            options={TEAMS.map((name) => ({ value: name, label: name }))}
            value={team}
            onChange={setTeam}
          />
          <Select
            size="sm"
            aria-label={words.health}
            emptyOption={words.anyHealth}
            options={HEALTHS.map((value) => ({ value, label: HEALTH_LABEL[value] }))}
            value={health}
            onChange={setHealth}
          />
          <Select
            size="sm"
            aria-label={words.tier}
            emptyOption={words.anyTier}
            options={TIERS.map((value) => ({ value, label: TIER_LABEL[value] }))}
            value={tier}
            onChange={setTier}
          />
        </FilterBar>
      }
      empty={rows.length === 0}
      emptyState={emptyState}
    >
      <DataTable
        label={words.title}
        data={rows}
        getRowId={({ service }) => service.id}
        getRowName={({ service }) => service.name}
        sort={sort}
        onSortChange={(next) => setSort(next as Sort)}
        emptyState={emptyState}
        columns={[
          {
            key: 'name',
            header: words.columns.name,
            sortable: true,
            width: 'fill',
            cell: ({ service }) => <Link href={paths.service(service.id)}>{service.name}</Link>,
          },
          {
            key: 'health',
            header: words.columns.health,
            sortable: true,
            cell: ({ health: state }) =>
              loading ? (
                <Skeleton shape="text" width="full" label={words.loading} />
              ) : (
                <Badge tone={HEALTH_TONE[state]}>{HEALTH_LABEL[state]}</Badge>
              ),
          },
          {
            key: 'version',
            header: words.columns.version,
            hideOrder: 2,
            cell: ({ version }) => (version === null ? WORDS.common.none : <Code>{version}</Code>),
          },
          {
            key: 'requests',
            header: words.columns.requests,
            numeric: true,
            sortable: true,
            hideOrder: 3,
            cell: ({ sample }) => (loading ? '' : rate(sample.rps)),
          },
          {
            key: 'errors',
            header: words.columns.errors,
            numeric: true,
            sortable: true,
            cell: ({ sample }) => (loading ? '' : percent(sample.errorRate)),
          },
          {
            key: 'p95',
            header: words.columns.p95,
            numeric: true,
            sortable: true,
            hideOrder: 4,
            cell: ({ sample }) => (loading ? '' : millis(sample.p95)),
          },
          {
            key: 'team',
            header: words.columns.team,
            sortable: true,
            hideOrder: 1,
            cell: ({ service }) => service.team,
          },
        ]}
      />
    </ListPage>
  )
}
