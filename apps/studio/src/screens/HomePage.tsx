import { useState } from 'react'

import {
  Badge,
  Carousel,
  Countdown,
  CursorPagination,
  Dashboard,
  EmptyState,
  Inline,
  Link,
  List,
  Meter,
  Progress,
  Skeleton,
  Stack,
  Text,
  Timeline,
} from '@polymorph/react-ui'

import { bytesText, countText, dayTimeText } from '../format'
import { nextRelease, progressOf } from '../logic/episodes'
import { PersonLink } from '../parts/Person'
import { PictureImage } from '../parts/Picture'
import { navigate, paths } from '../router'
import { ALLOWANCE, livePictures, personOf, storedBytes, useStudio } from '../state/store'
import { HOME, SHELL } from '../words'

/** How many of the newest pictures the carousel holds. */
const NEWEST = 8
/** How many acts the activity shows at a time. */
const ACTS = 8

/**
 * The studio at a glance: the library and the show in four numbers, the newest pictures, the
 * next episode to go out, what is still being made, and what the team did lately.
 */
export function HomePage() {
  const { state, now } = useStudio()
  const [shown, setShown] = useState(ACTS)
  const words = HOME
  const loading = !state.loaded
  const me = personOf(state, state.me ?? '')
  const live = livePictures(state)
  const newest = [...live].sort((a, b) => b.addedAt.localeCompare(a.addedAt)).slice(0, NEWEST)
  const published = state.episodes.filter((episode) => episode.state === 'published')
  const making = state.episodes
    .filter((episode) => episode.state !== 'published')
    .sort((a, b) => a.number - b.number)
  const scheduled = making.filter((episode) => episode.state === 'scheduled')
  const next = nextRelease(state.episodes, now())
  const held = storedBytes(state)
  const acts = state.activity.slice(0, shown)

  return (
    <Dashboard
      title={words.title(me.name.split(' ')[0] ?? me.name)}
      description={words.description}
      actions={
        <>
          <Link href={paths.newEpisode} variant="button" buttonVariant="outline">
            {words.newEpisode}
          </Link>
          <Link href={paths.add()} variant="button" buttonVariant="solid">
            {words.add}
          </Link>
        </>
      }
      stats={[
        {
          label: words.stats.pictures,
          value: countText(live.length),
          numeric: true,
          description: words.stats.picturesAbout(live.filter((picture) => picture.starred).length),
          loading,
          loadingLabel: words.loading,
        },
        {
          label: words.stats.albums,
          value: countText(state.albums.length),
          numeric: true,
          description: words.stats.albumsAbout(
            live.filter((picture) => picture.albumId === null).length,
          ),
          loading,
          loadingLabel: words.loading,
        },
        {
          label: words.stats.published,
          value: countText(published.length),
          numeric: true,
          description: words.stats.publishedAbout(
            countText(published.reduce((sum, episode) => sum + episode.plays, 0)),
          ),
          loading,
          loadingLabel: words.loading,
        },
        {
          label: words.stats.works,
          value: countText(making.length),
          numeric: true,
          description: words.stats.worksAbout(scheduled.length),
          loading,
          loadingLabel: words.loading,
        },
      ]}
      primary={
        <>
          <Dashboard.Panel title={words.recent.title}>
            {loading ? (
              <Skeleton shape="rect" aspectRatio={16 / 9} label={words.loading} />
            ) : newest.length === 0 ? (
              <EmptyState
                icon="upload"
                title={words.recent.emptyTitle}
                description={words.recent.emptyBody}
                headingLevel={3}
                action={
                  <Link href={paths.add()} variant="button" buttonVariant="soft">
                    {words.add}
                  </Link>
                }
              />
            ) : (
              <Stack gap={3}>
                <Carousel
                  label={words.recent.label}
                  previousLabel={words.recent.previous}
                  nextLabel={words.recent.next}
                  roleDescriptions={{ carousel: words.recent.carousel, slide: words.recent.slide }}
                  slides={newest.map((picture) => ({
                    id: picture.id,
                    label: picture.name,
                    content: (
                      <Stack gap={2}>
                        <PictureImage
                          picture={picture}
                          aspectRatio={16 / 9}
                          loadingLabel={words.loading}
                        />
                        <Inline gap={3} align="center" justify="between" wrap>
                          <Link href={paths.photo(picture.id)}>{picture.name}</Link>
                          <PersonLink id={picture.addedBy} />
                        </Inline>
                      </Stack>
                    ),
                  }))}
                />
                <Inline>
                  <Link href={paths.library()}>{words.recent.all}</Link>
                </Inline>
              </Stack>
            )}
          </Dashboard.Panel>
          <Dashboard.Panel title={words.activity.title}>
            {loading ? (
              <Stack gap={3}>
                <Skeleton label={words.loading} />
                <Skeleton />
                <Skeleton />
              </Stack>
            ) : acts.length === 0 ? (
              <EmptyState
                icon="time"
                title={words.activity.emptyTitle}
                description={words.activity.emptyBody}
                headingLevel={3}
              />
            ) : (
              <Stack gap={4}>
                <Timeline
                  label={words.activity.label}
                  onNavigate={navigate}
                  events={acts.map((act) => ({
                    title: words.activity.line(
                      personOf(state, act.by).name,
                      words.activity.verbs[act.verb],
                      act.subject,
                    ),
                    time: dayTimeText(act.at),
                    href: act.href ?? undefined,
                  }))}
                />
                <CursorPagination
                  mode="append"
                  label={words.activity.pagination}
                  hasPrevious={false}
                  hasNext={shown < state.activity.length}
                  onNext={() => setShown((count) => count + ACTS)}
                  messages={{
                    previous: words.activity.previous,
                    next: words.activity.next,
                    more: words.activity.more,
                    end: words.activity.end,
                  }}
                />
              </Stack>
            )}
          </Dashboard.Panel>
        </>
      }
      secondary={
        <>
          <Dashboard.Panel title={words.next.title}>
            {loading ? (
              <Skeleton label={words.loading} />
            ) : next === undefined || next.publishAt === null ? (
              <Stack gap={3} align="start">
                <Text tone="secondary">{words.next.none}</Text>
                <Link href={paths.episodes}>{words.next.plan}</Link>
              </Stack>
            ) : (
              <Stack gap={3} align="start">
                <Link href={paths.episode(next.id)}>
                  {SHELL.palette.episode(next.number, next.title)}
                </Link>
                <Countdown until={next.publishAt} label={words.next.countdown} largestUnit="day" />
                <Text size="sm" tone="secondary">
                  {words.next.goesOut(dayTimeText(next.publishAt))}
                </Text>
              </Stack>
            )}
          </Dashboard.Panel>
          <Dashboard.Panel title={words.works.title}>
            {loading ? (
              <Skeleton label={words.loading} />
            ) : making.length === 0 ? (
              <Text tone="secondary">{words.works.none}</Text>
            ) : (
              <List label={words.works.label}>
                {making.map((episode) => (
                  <List.Item
                    key={episode.id}
                    title={episode.title}
                    description={SHELL.palette.episode(
                      episode.number,
                      episode.state === 'scheduled' && episode.publishAt !== null
                        ? words.next.goesOut(dayTimeText(episode.publishAt))
                        : words.stats.works,
                    )}
                    href={paths.episode(episode.id)}
                    trailing={
                      <Progress
                        shape="ring"
                        size="sm"
                        value={progressOf(episode)}
                        label={words.works.ready(episode.title)}
                      />
                    }
                  />
                ))}
              </List>
            )}
          </Dashboard.Panel>
          <Dashboard.Panel title={words.storage.title}>
            <Stack gap={3} align="start">
              <Meter
                label={words.storage.label}
                value={held}
                max={ALLOWANCE}
                warning={ALLOWANCE * 0.7}
                danger={ALLOWANCE * 0.9}
                valueText={words.storage.value(bytesText(held), bytesText(ALLOWANCE))}
                messages={{ warning: words.storage.warning, danger: words.storage.danger }}
              />
              <Text size="sm" tone="secondary">
                {words.storage.about}
              </Text>
              <Link href={paths.settings('data')}>{words.storage.manage}</Link>
            </Stack>
          </Dashboard.Panel>
          <Dashboard.Panel title={words.team.title}>
            <Stack gap={3}>
              {state.people.map((person) => (
                <Inline key={person.id} gap={2} align="center" justify="between">
                  <PersonLink id={person.id} avatar />
                  {person.id === state.me ? (
                    <Badge tone="accent">{words.team.you}</Badge>
                  ) : (
                    <Text size="sm" tone="secondary">
                      {person.role}
                    </Text>
                  )}
                </Inline>
              ))}
            </Stack>
          </Dashboard.Panel>
        </>
      }
    />
  )
}
