import { useState } from 'react'

import {
  Avatar,
  Badge,
  Button,
  Card,
  DataTable,
  FilterBar,
  Grid,
  Inline,
  Link,
  ListPage,
  Progress,
  SearchInput,
  SegmentedControl,
  Stack,
  Stat,
  Text,
  type DataTableSort,
} from '@polymorph/react-ui'

import type { Episode, EpisodeState } from '../data/types'
import { clockText, countText, dayTimeText } from '../format'
import { nextRelease, progressOf, secondsOf } from '../logic/episodes'
import { navigate, paths, useSearch, withParams } from '../router'
import { personOf, useStudio } from '../state/store'
import { EPISODES } from '../words'

const STATES: readonly EpisodeState[] = ['draft', 'scheduled', 'published']

const TONE = { draft: 'neutral', scheduled: 'info', published: 'success' } as const

/** An episode's state as a Badge. The word carries it; the tone is a second sign. */
export function StateBadge({ state }: { state: EpisodeState }) {
  return <Badge tone={TONE[state]}>{EPISODES.state[state]}</Badge>
}

/** When an episode goes or went out, as an instant, or null for a draft. */
export const releaseOf = (episode: Episode): string | null =>
  episode.state === 'published' ? episode.publishedAt : episode.publishAt

const fold = (text: string) => text.toLowerCase()

const ORDER: Record<string, (a: Episode, b: Episode) => number> = {
  number: (a, b) => a.number - b.number,
  title: (a, b) => a.title.localeCompare(b.title, 'en'),
  length: (a, b) => secondsOf(a) - secondsOf(b),
  when: (a, b) => (releaseOf(a) ?? '9').localeCompare(releaseOf(b) ?? '9'),
  plays: (a, b) => a.plays - b.plays,
  ready: (a, b) => progressOf(a) - progressOf(b),
}

/**
 * The show's episodes as a table: searched, narrowed to one state and sorted by any column.
 * The numbers above it follow the episodes as they change.
 */
export function EpisodesPage() {
  const { state, now } = useStudio()
  const params = new URLSearchParams(useSearch())
  const text = params.get('q') ?? ''
  const asked = params.get('state')
  const shownState = STATES.includes(asked as EpisodeState) ? (asked as EpisodeState) : null
  const [sort, setSort] = useState<DataTableSort>({ key: 'number', direction: 'desc' })
  const words = EPISODES

  const set = (values: Record<string, string | null>) =>
    navigate(withParams(values), { replace: true })
  const clear = () => navigate(paths.episodes, { replace: true })

  const found = state.episodes
    .filter((episode) => shownState === null || episode.state === shownState)
    .filter((episode) =>
      fold([episode.title, episode.summary, ...episode.guests].join(' ')).includes(
        fold(text.trim()),
      ),
    )
    .sort((a, b) => {
      const order = (ORDER[sort.key] ?? ORDER.number)?.(a, b) ?? 0
      return sort.direction === 'asc' ? order : -order
    })

  const published = state.episodes.filter((episode) => episode.state === 'published')
  const scheduled = state.episodes.filter((episode) => episode.state === 'scheduled')
  const drafts = state.episodes.filter((episode) => episode.state === 'draft')
  const plays = published.reduce((sum, episode) => sum + episode.plays, 0)
  const next = nextRelease(state.episodes, now())
  const latest = [...published].sort((a, b) =>
    (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''),
  )[0]
  const filtered = text.trim() !== '' || shownState !== null

  return (
    <ListPage
      title={words.title}
      description={words.description}
      actions={
        <Link href={paths.newEpisode} variant="button">
          {words.new}
        </Link>
      }
      summary={
        <Grid columns={4} gap={4}>
          <Card>
            <Stat
              label={words.stats.published}
              value={String(published.length)}
              description={latest === undefined ? undefined : words.stats.latest(latest.title)}
              loading={!state.loaded}
              loadingLabel={words.loading}
            />
          </Card>
          <Card>
            <Stat
              label={words.stats.scheduled}
              value={String(scheduled.length)}
              description={
                next?.publishAt === undefined || next.publishAt === null
                  ? words.stats.none
                  : words.stats.next(dayTimeText(next.publishAt))
              }
              loading={!state.loaded}
            />
          </Card>
          <Card>
            <Stat
              label={words.stats.drafts}
              value={String(drafts.length)}
              description={words.stats.inProgress}
              loading={!state.loaded}
            />
          </Card>
          <Card>
            <Stat
              label={words.stats.plays}
              value={countText(plays)}
              description={
                published.length === 0
                  ? undefined
                  : words.stats.perEpisode(countText(Math.round(plays / published.length)))
              }
              loading={!state.loaded}
            />
          </Card>
        </Grid>
      }
      filters={
        <FilterBar
          isFiltered={filtered}
          onClear={clear}
          resultCount={{ shown: found.length, total: state.episodes.length }}
          messages={{
            clear: words.filters.clear,
            filters: words.filters.title,
            resultCount: ({ shown }) => words.filters.results(shown),
          }}
          search={
            <SearchInput
              size="sm"
              aria-label={words.filters.searchLabel}
              placeholder={words.filters.search}
              value={text}
              onChange={(value) => set({ q: value })}
            />
          }
        >
          <SegmentedControl
            size="sm"
            label={words.filters.state}
            value={shownState ?? 'all'}
            onChange={(value) => set({ state: value === 'all' ? null : value })}
            options={[
              { value: 'all', label: words.filters.all },
              ...STATES.map((value) => ({ value, label: words.state[value] })),
            ]}
          />
        </FilterBar>
      }
      empty={false}
      emptyState={{ title: words.empty.title }}
    >
      <DataTable
        label={words.table.label}
        data={found}
        getRowId={(episode) => episode.id}
        getRowName={(episode) => words.table.rowName(episode.number, episode.title)}
        loading={!state.loaded}
        sort={sort}
        onSortChange={setSort}
        onRowClick={(episode) => navigate(paths.episode(episode.id))}
        emptyState={{
          icon: 'search',
          title: words.empty.title,
          description: words.empty.description,
          action: <Button variant="soft" label={words.empty.action} onClick={clear} />,
        }}
        columns={[
          {
            key: 'number',
            header: words.table.number,
            hideOrder: 7,
            sortable: true,
            numeric: true,
            cell: (episode) => String(episode.number),
          },
          {
            key: 'title',
            header: words.table.title,
            width: 'fill',
            sortable: true,
            cell: (episode) => (
              <Stack gap={1}>
                <Link href={paths.episode(episode.id)} variant="standalone">
                  {episode.title}
                </Link>
                {episode.summary === '' ? null : (
                  <Text size="sm" tone="secondary" lines={1}>
                    {episode.summary}
                  </Text>
                )}
              </Stack>
            ),
          },
          {
            key: 'state',
            header: words.table.state,
            hideOrder: 6,
            cell: (episode) => <StateBadge state={episode.state} />,
          },
          {
            key: 'length',
            header: words.table.length,
            hideOrder: 3,
            sortable: true,
            numeric: true,
            cell: (episode) =>
              secondsOf(episode) === 0 ? words.table.noAudio : clockText(secondsOf(episode)),
          },
          {
            key: 'when',
            header: words.table.when,
            hideOrder: 5,
            sortable: true,
            cell: (episode) => {
              const when = releaseOf(episode)
              return when === null ? (
                <Text size="sm" tone="secondary">
                  {words.table.noDate}
                </Text>
              ) : (
                dayTimeText(when)
              )
            },
          },
          {
            key: 'host',
            header: words.table.host,
            hideOrder: 1,
            cell: (episode) => (
              <Inline gap={2} align="center">
                <Avatar name={personOf(state, episode.hostId).name} size="sm" />
                <Text size="sm">{personOf(state, episode.hostId).name.split(' ')[0]}</Text>
              </Inline>
            ),
          },
          {
            key: 'ready',
            header: words.table.ready,
            hideOrder: 2,
            sortable: true,
            cell: (episode) => (
              <Progress
                shape="ring"
                size="sm"
                value={progressOf(episode)}
                label={words.table.readyOf(episode.title)}
              />
            ),
          },
          {
            key: 'plays',
            header: words.table.plays,
            hideOrder: 4,
            sortable: true,
            numeric: true,
            cell: (episode) => (episode.state === 'published' ? countText(episode.plays) : '–'),
          },
        ]}
      />
    </ListPage>
  )
}
