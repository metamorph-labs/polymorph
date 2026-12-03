import { useState } from 'react'

import {
  Avatar,
  Badge,
  Button,
  Inline,
  Link,
  ListPage,
  Pagination,
  RelativeTime,
  Select,
  Stack,
  Table,
  Text,
  toast,
} from '@polymorph/react-ui'

import { LOCALE } from '../format'
import { events, type EventKind } from '../logic/activity'
import { pageOf as pageOfList } from '../logic/search'
import { PersonLink } from '../parts/Person'
import { navigate, paths, useParam, withParam } from '../router'
import { pageOf, personOf, useWiki } from '../state/store'
import { ACTIVITY } from '../words'

const SIZE = 15
const KINDS: readonly EventKind[] = ['created', 'edited', 'commented', 'resolved']
const TONES = {
  created: 'success',
  edited: 'accent',
  commented: 'info',
  resolved: 'neutral',
} as const

/**
 * Every change in the wiki, newest first: who did what to which page. The filters and the page
 * of the list are in the address.
 */
export function ActivityPage() {
  const { state } = useWiki()
  const [refreshing, setRefreshing] = useState(false)
  const kind = useParam('kind')
  const spaceId = useParam('space')
  const personId = useParam('by')
  const page = Number(useParam('page') ?? '1')

  const all = events(state.pages, state.threads)
  const matching = all.filter((event) => {
    if (kind !== null && event.kind !== kind) return false
    if (personId !== null && event.by !== personId) return false
    if (spaceId !== null && pageOf(state, event.pageId)?.spaceId !== spaceId) return false
    return true
  })
  const shown = pageOfList(matching, Number.isInteger(page) ? page : 1, SIZE)
  const filtered = kind !== null || spaceId !== null || personId !== null
  const set = (name: string, value: string | null) => {
    navigate(withParam(name, value), { replace: true })
    if (page !== 1) navigate(withParam('page', null), { replace: true })
  }
  const pageHref = (next: number) => withParam('page', next === 1 ? null : String(next))
  const people = [...state.people].sort((a, b) => a.name.localeCompare(b.name, LOCALE))

  return (
    <ListPage
      title={ACTIVITY.title}
      description={ACTIVITY.description}
      onRefresh={() => {
        setRefreshing(true)
        window.setTimeout(() => {
          setRefreshing(false)
          toast({ title: ACTIVITY.upToDate, durationMs: 3000 })
        }, 700)
      }}
      refreshing={refreshing}
      refreshLabel={ACTIVITY.refresh}
      filters={
        <Inline gap={2} wrap align="center">
          <Select
            aria-label={ACTIVITY.filters.kind}
            size="sm"
            placeholder={ACTIVITY.filters.all}
            emptyOption={ACTIVITY.filters.all}
            value={KINDS.includes(kind as EventKind) ? kind : null}
            options={KINDS.map((value) => ({ value, label: ACTIVITY.filters.options[value] }))}
            onChange={(next) => set('kind', next)}
          />
          <Select
            aria-label={ACTIVITY.filters.space}
            size="sm"
            placeholder={ACTIVITY.filters.anySpace}
            emptyOption={ACTIVITY.filters.anySpace}
            value={spaceId}
            options={state.spaces.map((space) => ({ value: space.id, label: space.name }))}
            onChange={(next) => set('space', next)}
          />
          <Select
            aria-label={ACTIVITY.filters.person}
            size="sm"
            placeholder={ACTIVITY.filters.anyone}
            emptyOption={ACTIVITY.filters.anyone}
            value={personId}
            options={people.map((person) => ({ value: person.id, label: person.name }))}
            onChange={(next) => set('by', next)}
          />
          {filtered ? (
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              label={ACTIVITY.filters.reset}
              onClick={() => navigate(paths.activity, { replace: true })}
            />
          ) : null}
        </Inline>
      }
      summary={
        <Text size="sm" tone="secondary">
          {ACTIVITY.count(matching.length, all.length)}
        </Text>
      }
      empty={matching.length === 0}
      emptyState={{ icon: 'time', ...ACTIVITY.empty }}
    >
      <Stack gap={4}>
        <Table caption={ACTIVITY.caption}>
          <Table.Head>
            <Table.Row>
              <Table.Header>{ACTIVITY.columns.when}</Table.Header>
              <Table.Header>{ACTIVITY.columns.who}</Table.Header>
              <Table.Header>{ACTIVITY.columns.what}</Table.Header>
              <Table.Header>{ACTIVITY.columns.page}</Table.Header>
              <Table.Header>{ACTIVITY.columns.detail}</Table.Header>
            </Table.Row>
          </Table.Head>
          <Table.Body>
            {shown.items.map((event) => {
              const target = pageOf(state, event.pageId)
              return (
                <Table.Row key={event.id}>
                  <Table.Cell>
                    <RelativeTime value={event.at} format="narrow" />
                  </Table.Cell>
                  <Table.Cell>
                    <Inline gap={2} align="center">
                      <Avatar name={personOf(state, event.by).name} size="sm" />
                      <PersonLink id={event.by} />
                    </Inline>
                  </Table.Cell>
                  <Table.Cell>
                    <Badge tone={TONES[event.kind]}>{ACTIVITY.kinds[event.kind]}</Badge>
                  </Table.Cell>
                  <Table.Cell>
                    <Link href={paths.page(event.pageId)}>{target?.title ?? ''}</Link>
                  </Table.Cell>
                  <Table.Cell>
                    {event.kind === 'edited' && event.version !== undefined ? (
                      <Link href={paths.history(event.pageId, event.version)}>{event.detail}</Link>
                    ) : (
                      <Text size="sm" tone="secondary" lines={2}>
                        {event.detail}
                      </Text>
                    )}
                  </Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
        {shown.pageCount > 1 ? (
          <Pagination
            label={ACTIVITY.pages}
            page={shown.page}
            pageCount={shown.pageCount}
            getPageHref={pageHref}
            onPageChange={(next) => navigate(pageHref(next))}
          />
        ) : null}
      </Stack>
    </ListPage>
  )
}
