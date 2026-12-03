import { useMemo, useState } from 'react'

import {
  Badge,
  Button,
  Code,
  FilterBar,
  Link,
  ListPage,
  SearchInput,
  Select,
  Skeleton,
  Stack,
  Table,
  Text,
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
  const header = (key: SortKey, label: string, numeric = false) => (
    <Table.Header
      sortable
      numeric={numeric}
      sortDirection={sort.key === key ? sort.direction : undefined}
      onSort={() =>
        setSort({
          key,
          // A number column starts with its largest, a text column with its first.
          direction:
            sort.key === key
              ? sort.direction === 'asc'
                ? 'desc'
                : 'asc'
              : numeric
                ? 'desc'
                : 'asc',
        })
      }
    >
      {label}
    </Table.Header>
  )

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
      emptyState={{
        icon: 'search',
        title: words.emptyTitle,
        description: words.emptyBody,
        action: <Button variant="soft" label={words.clear} onClick={clear} />,
      }}
    >
      <Table label={words.title} caption={words.title}>
        <Table.Head>
          <Table.Row>
            {header('name', words.columns.name)}
            {header('health', words.columns.health)}
            <Table.Header>{words.columns.version}</Table.Header>
            {header('requests', words.columns.requests, true)}
            {header('errors', words.columns.errors, true)}
            {header('p95', words.columns.p95, true)}
            {header('team', words.columns.team)}
          </Table.Row>
        </Table.Head>
        <Table.Body>
          {rows.map(({ service, sample, health: state, version }) => (
            <Table.Row key={service.id}>
              <Table.Cell>
                <Stack gap={1}>
                  <Link href={paths.service(service.id)}>{service.name}</Link>
                  <Text size="sm" tone="secondary">
                    {service.summary}
                  </Text>
                </Stack>
              </Table.Cell>
              <Table.Cell>
                {loading ? (
                  <Skeleton shape="text" width="full" label={words.loading} />
                ) : (
                  <Badge tone={HEALTH_TONE[state]}>{HEALTH_LABEL[state]}</Badge>
                )}
              </Table.Cell>
              <Table.Cell>
                {version === null ? WORDS.common.none : <Code>{version}</Code>}
              </Table.Cell>
              <Table.Cell numeric>{loading ? '' : rate(sample.rps)}</Table.Cell>
              <Table.Cell numeric>{loading ? '' : percent(sample.errorRate)}</Table.Cell>
              <Table.Cell numeric>{loading ? '' : millis(sample.p95)}</Table.Cell>
              <Table.Cell>{service.team}</Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </ListPage>
  )
}
