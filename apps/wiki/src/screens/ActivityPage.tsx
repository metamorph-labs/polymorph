import { useState } from 'react'

import {
  Avatar,
  Badge,
  DataTable,
  FilterBar,
  Inline,
  Link,
  ListPage,
  Pagination,
  RelativeTime,
  Select,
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
        <FilterBar
          isFiltered={filtered}
          onClear={() => navigate(paths.activity, { replace: true })}
          resultCount={{ shown: matching.length, total: all.length }}
          messages={{
            clear: ACTIVITY.filters.reset,
            resultCount: ({ shown, total }) => ACTIVITY.count(shown, total ?? shown),
          }}
        >
          <Select
            aria-label={ACTIVITY.filters.kind}
            size="sm"
            emptyOption={ACTIVITY.filters.all}
            value={KINDS.includes(kind as EventKind) ? kind : null}
            options={KINDS.map((value) => ({ value, label: ACTIVITY.filters.options[value] }))}
            onChange={(next) => set('kind', next)}
          />
          <Select
            aria-label={ACTIVITY.filters.space}
            size="sm"
            emptyOption={ACTIVITY.filters.anySpace}
            value={spaceId}
            options={state.spaces.map((space) => ({ value: space.id, label: space.name }))}
            onChange={(next) => set('space', next)}
          />
          <Select
            aria-label={ACTIVITY.filters.person}
            size="sm"
            emptyOption={ACTIVITY.filters.anyone}
            value={personId}
            options={people.map((person) => ({ value: person.id, label: person.name }))}
            onChange={(next) => set('by', next)}
          />
        </FilterBar>
      }
      empty={matching.length === 0}
      emptyState={{ icon: 'time', ...ACTIVITY.empty }}
    >
      <DataTable
        label={ACTIVITY.caption}
        data={shown.items}
        getRowId={(event) => event.id}
        emptyState={{ icon: 'time', ...ACTIVITY.empty }}
        pagination={
          shown.pageCount > 1 ? (
            <Pagination
              label={ACTIVITY.pages}
              page={shown.page}
              pageCount={shown.pageCount}
              getPageHref={pageHref}
              onPageChange={(next) => navigate(pageHref(next))}
            />
          ) : undefined
        }
        columns={[
          {
            key: 'when',
            header: ACTIVITY.columns.when,
            cell: (event) => <RelativeTime value={event.at} format="narrow" />,
          },
          {
            key: 'who',
            header: ACTIVITY.columns.who,
            hideOrder: 3,
            cell: (event) => (
              <Inline gap={2} align="center">
                <Avatar name={personOf(state, event.by).name} size="sm" />
                <PersonLink id={event.by} />
              </Inline>
            ),
          },
          {
            key: 'what',
            header: ACTIVITY.columns.what,
            hideOrder: 2,
            cell: (event) => <Badge tone={TONES[event.kind]}>{ACTIVITY.kinds[event.kind]}</Badge>,
          },
          {
            key: 'page',
            header: ACTIVITY.columns.page,
            width: 'fill',
            cell: (event) => (
              <Link href={paths.page(event.pageId)}>
                {pageOf(state, event.pageId)?.title ?? ''}
              </Link>
            ),
          },
          {
            key: 'detail',
            header: ACTIVITY.columns.detail,
            width: 'lg',
            hideOrder: 1,
            cell: (event) =>
              event.kind === 'edited' && event.version !== undefined ? (
                <Link href={paths.history(event.pageId, event.version)}>{event.detail}</Link>
              ) : (
                <Text size="sm" tone="secondary" lines={2}>
                  {event.detail}
                </Text>
              ),
          },
        ]}
      />
    </ListPage>
  )
}
