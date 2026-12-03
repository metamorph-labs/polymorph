import { useEffect, useMemo, useState } from 'react'

import {
  Badge,
  Button,
  FilterBar,
  Link,
  ListPage,
  Pagination,
  Progress,
  SearchInput,
  Select,
  Stack,
  Table,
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
  useEffect(() => {
    if (page > pageCount) setPage(pageCount)
  }, [page, pageCount])
  const shown = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const filtered = query !== '' || serviceId !== null || status !== null
  const clear = () => {
    setQuery('')
    setServiceId(null)
    setStatus(null)
    setPage(1)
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
      emptyState={{
        icon: 'delivery',
        title: words.emptyTitle,
        description: words.emptyBody,
        action: <Button variant="soft" label={words.clear} onClick={clear} />,
      }}
    >
      <Stack gap={4}>
        <Table label={words.title} caption={words.title}>
          <Table.Head>
            <Table.Row>
              <Table.Header>{words.columns.deploy}</Table.Header>
              <Table.Header>{words.columns.service}</Table.Header>
              <Table.Header>{words.columns.status}</Table.Header>
              <Table.Header>{words.columns.strategy}</Table.Header>
              <Table.Header>{words.columns.by}</Table.Header>
              <Table.Header numeric>{words.columns.started}</Table.Header>
              <Table.Header numeric>{words.columns.took}</Table.Header>
            </Table.Row>
          </Table.Head>
          <Table.Body>
            {shown.map(({ deploy, reading }) => {
              const name = service(deploy.serviceId)?.name ?? deploy.serviceId
              const active = reading.status === 'running' || reading.status === 'paused'
              return (
                <Table.Row key={deploy.id}>
                  <Table.Cell>
                    <Link href={paths.deploy(deploy.id)}>{`${deploy.id} · ${deploy.version}`}</Link>
                  </Table.Cell>
                  <Table.Cell>
                    <Link href={paths.service(deploy.serviceId)}>{name}</Link>
                  </Table.Cell>
                  <Table.Cell>
                    <Stack gap={2}>
                      <Badge tone={DEPLOY_TONE[reading.status]}>
                        {DEPLOY_STATUS[reading.status]}
                      </Badge>
                      {active ? (
                        <Progress
                          value={reading.percent}
                          label={words.progress(name, deploy.version)}
                        />
                      ) : null}
                    </Stack>
                  </Table.Cell>
                  <Table.Cell>{STRATEGY_LABEL[deploy.strategy]}</Table.Cell>
                  <Table.Cell>{nameOf(deploy.byId)}</Table.Cell>
                  <Table.Cell numeric>{ago(deploy.startedAt, now)}</Table.Cell>
                  <Table.Cell numeric>{span(reading.elapsedMs)}</Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
        {pageCount > 1 ? (
          <Pagination
            page={page}
            pageCount={pageCount}
            onPageChange={setPage}
            label={words.pages}
          />
        ) : null}
      </Stack>
    </ListPage>
  )
}
