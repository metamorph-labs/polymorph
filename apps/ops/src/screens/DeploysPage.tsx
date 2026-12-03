import { useMemo, useState } from 'react'

import {
  Badge,
  Button,
  DataTable,
  FilterBar,
  Link,
  ListPage,
  Pagination,
  Progress,
  SearchInput,
  Select,
  Stack,
  type EmptyStateProps,
} from '@polymorph/react-ui'

import { SERVICES } from '../data/catalog'
import { ago, count, span } from '../format'
import { readDeploy, type DeployStatus } from '../logic/deploys'
import { paths } from '../router'
import { useApp, useLive, useRefresh } from '../state/store'
import { DEPLOY_STATUS, DEPLOYS, ENV_LABEL, STRATEGY_LABEL, WORDS } from '../words'
import { DEPLOY_TONE } from './parts'

const PAGE_SIZE = 15
const STATUSES: readonly DeployStatus[] = [
  'running',
  'paused',
  'succeeded',
  'failed',
  'rolled-back',
]

/** Every deploy to the environment the frame names, newest first, a page at a time. */
export function DeploysPage() {
  const { state, nameOf, service } = useApp()
  const { now } = useLive()
  const { refreshing, refresh } = useRefresh()
  const [query, setQuery] = useState('')
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const env = state.env
  const words = DEPLOYS

  const all = useMemo(
    () =>
      state.deploys
        .filter((deploy) => deploy.env === env)
        .sort((one, other) => other.startedAt - one.startedAt),
    [state.deploys, env],
  )
  const rows = useMemo(() => {
    const text = query.trim().toLowerCase()
    return all
      .map((deploy) => ({ deploy, reading: readDeploy(deploy, now) }))
      .filter(
        ({ deploy, reading }) =>
          (serviceId === null || deploy.serviceId === serviceId) &&
          (status === null || reading.status === status) &&
          (text === '' ||
            [deploy.id, deploy.version, deploy.note, nameOf(deploy.byId)].some((field) =>
              field.toLowerCase().includes(text),
            )),
      )
  }, [all, now, query, serviceId, status, nameOf])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  // A filter that shortens the list leaves no page past its end.
  const current = Math.min(page, pageCount)
  const shown = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const filtered = query !== '' || serviceId !== null || status !== null
  const clear = () => {
    setQuery('')
    setServiceId(null)
    setStatus(null)
    setPage(1)
  }
  const serviceName = (id: string) => service(id)?.name ?? id
  const emptyState: EmptyStateProps = {
    icon: 'delivery',
    title: words.emptyTitle,
    description: words.emptyBody,
    action: <Button variant="soft" label={words.clear} onClick={clear} />,
  }

  return (
    <ListPage
      title={words.title}
      description={words.description(count(all.length), ENV_LABEL[env])}
      onRefresh={refresh}
      refreshing={refreshing}
      refreshLabel={WORDS.common.refresh}
      actions={
        <Link href={paths.newDeploy()} variant="button" buttonVariant="solid">
          {words.start}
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
              onChange={(value) => {
                setQuery(value)
                setPage(1)
              }}
            />
          }
          isFiltered={filtered}
          onClear={clear}
          resultCount={{ shown: rows.length, total: all.length }}
          messages={{
            clear: words.clear,
            resultCount: ({ shown: some, total }) => words.results(some, total ?? some),
          }}
        >
          <Select
            size="sm"
            aria-label={words.service}
            emptyOption={words.anyService}
            options={SERVICES.map((each) => ({ value: each.id, label: each.name }))}
            value={serviceId}
            onChange={(value) => {
              setServiceId(value)
              setPage(1)
            }}
          />
          <Select
            size="sm"
            aria-label={words.status}
            emptyOption={words.anyStatus}
            options={STATUSES.map((value) => ({ value, label: DEPLOY_STATUS[value] }))}
            value={status}
            onChange={(value) => {
              setStatus(value)
              setPage(1)
            }}
          />
        </FilterBar>
      }
      empty={rows.length === 0}
      emptyState={emptyState}
    >
      <Stack gap={4}>
        <DataTable
          label={words.title}
          data={shown}
          getRowId={({ deploy }) => deploy.id}
          emptyState={emptyState}
          columns={[
            {
              key: 'deploy',
              header: words.columns.deploy,
              width: 'fill',
              cell: ({ deploy }) => (
                <Link href={paths.deploy(deploy.id)}>{`${deploy.id} · ${deploy.version}`}</Link>
              ),
            },
            {
              key: 'service',
              header: words.columns.service,
              cell: ({ deploy }) => (
                <Link href={paths.service(deploy.serviceId)}>{serviceName(deploy.serviceId)}</Link>
              ),
            },
            {
              key: 'status',
              header: words.columns.status,
              cell: ({ deploy, reading }) => (
                <Stack gap={2}>
                  <Badge tone={DEPLOY_TONE[reading.status]}>{DEPLOY_STATUS[reading.status]}</Badge>
                  {reading.status === 'running' || reading.status === 'paused' ? (
                    <Progress
                      value={reading.percent}
                      label={words.progress(serviceName(deploy.serviceId), deploy.version)}
                    />
                  ) : null}
                </Stack>
              ),
            },
            {
              key: 'strategy',
              header: words.columns.strategy,
              hideOrder: 2,
              cell: ({ deploy }) => STRATEGY_LABEL[deploy.strategy],
            },
            {
              key: 'by',
              header: words.columns.by,
              hideOrder: 3,
              cell: ({ deploy }) => nameOf(deploy.byId),
            },
            {
              key: 'started',
              header: words.columns.started,
              numeric: true,
              hideOrder: 4,
              cell: ({ deploy }) => ago(deploy.startedAt, now),
            },
            {
              key: 'took',
              header: words.columns.took,
              numeric: true,
              hideOrder: 1,
              cell: ({ reading }) => span(reading.elapsedMs),
            },
          ]}
        />
        {pageCount > 1 ? (
          <Pagination
            page={current}
            pageCount={pageCount}
            onPageChange={setPage}
            label={words.pages}
          />
        ) : null}
      </Stack>
    </ListPage>
  )
}
