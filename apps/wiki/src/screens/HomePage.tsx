import { useState } from 'react'

import {
  Avatar,
  Badge,
  Button,
  Dashboard,
  EmptyState,
  Inline,
  Link,
  List,
  Skeleton,
  Stack,
  Text,
  toast,
} from '@polymorph/react-ui'

import type { Page } from '../data/types'
import { events, since, type WikiEvent } from '../logic/activity'
import { isLive } from '../logic/tree'
import { When } from '../parts/When'
import { navigate, paths } from '../router'
import { accountOf, isOpen, pageOf, personOf, useWiki, type WikiState } from '../state/store'
import { HOME } from '../words'

const RECENT = 8
const BRIEF = 72
const DAY_MS = 86_400_000

function greeting(now: string, name: string): string {
  const hour = new Date(now).getHours()
  const first = name.split(' ')[0] ?? name
  if (hour < 12) return HOME.morning(first)
  return hour < 18 ? HOME.afternoon(first) : HOME.evening(first)
}

/** How many pages changed on each of the last fourteen days, oldest first. */
function perDay(list: WikiEvent[], now: string): number[] {
  const end = new Date(now).getTime()
  const days = Array.from({ length: 14 }, () => 0)
  for (const event of list) {
    if (event.kind !== 'created' && event.kind !== 'edited') continue
    const age = Math.floor((end - new Date(event.at).getTime()) / DAY_MS)
    if (age >= 0 && age < 14) days[13 - age] = (days[13 - age] ?? 0) + 1
  }
  return days
}

/** A change's note or a comment's opening, short enough for one row of the list. */
const brief = (text: string) => (text.length > BRIEF ? `${text.slice(0, BRIEF).trimEnd()}…` : text)

function eventLine(state: WikiState, event: WikiEvent): string {
  const name = personOf(state, event.by).name.split(' ')[0] ?? ''
  switch (event.kind) {
    case 'created':
      return HOME.changed.created(name)
    case 'edited':
      return HOME.changed.edited(name, brief(event.detail))
    case 'commented':
      return HOME.changed.commented(name, brief(event.detail))
    case 'resolved':
      return HOME.changed.resolved(name)
  }
}

function Rows({ count }: { count: number }) {
  return (
    <Stack gap={4}>
      {Array.from({ length: count }, (_, index) => (
        <Inline key={index} gap={3} align="center">
          <Skeleton shape="circle" size={6} />
          <Stack gap={2}>
            <Skeleton width="half" />
            <Skeleton width="threeQuarters" textStep="sm" />
          </Stack>
        </Inline>
      ))}
    </Stack>
  )
}

const pageRow = (state: WikiState, page: Page) => (
  <List.Item
    key={page.id}
    title={page.title}
    description={state.spaces.find((space) => space.id === page.spaceId)?.name}
    href={paths.page(page.id)}
    trailing={<When at={page.updatedAt} />}
  />
)

/**
 * Home: what changed in the wiki, the pages the person follows and stars, and what they are
 * still writing. The first load of a sitting is slow once, and the page holds its shape while it
 * waits.
 */
export function HomePage() {
  const { state, now } = useWiki()
  const [refreshing, setRefreshing] = useState(false)
  const account = accountOf(state)
  const me = personOf(state, state.me ?? '')
  const at = now()
  const loading = !state.loaded

  const live = state.pages.filter(isLive)
  const liveIds = new Set(live.map((page) => page.id))
  const all = events(live, state.threads)
  const week = since(all, at, 7).filter(
    (event) => event.kind === 'created' || event.kind === 'edited',
  )
  const open = state.threads.filter((thread) => isOpen(thread) && liveIds.has(thread.pageId))
  const mine = open.filter((thread) => account.following.includes(thread.pageId)).length
  const months = account.preferences.reviewMonths
  const due = live.filter(
    (page) => new Date(at).getTime() - new Date(page.reviewedAt).getTime() > months * 30.4 * DAY_MS,
  )

  // One line for each page, the latest thing that happened to it.
  const seen = new Set<string>()
  const recent = all.filter((event) => {
    if (seen.has(event.pageId)) return false
    seen.add(event.pageId)
    return true
  })

  const pagesOf = (ids: string[]) =>
    ids
      .map((id) => pageOf(state, id))
      .filter((page): page is Page => page !== undefined && isLive(page))
  const followed = pagesOf(account.following).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const starred = pagesOf(account.starred)
  const drafts = Object.entries(account.drafts)

  const refresh = () => {
    setRefreshing(true)
    window.setTimeout(() => {
      setRefreshing(false)
      toast({ title: HOME.upToDate, durationMs: 3000 })
    }, 700)
  }

  return (
    <Dashboard
      title={greeting(at, me.name)}
      description={HOME.description}
      actions={<Button icon="add" label={HOME.newPage} onClick={() => navigate(paths.create())} />}
      onRefresh={refresh}
      refreshing={refreshing}
      refreshLabel={HOME.refresh}
      stats={[
        {
          label: HOME.stats.pages,
          value: String(live.length),
          numeric: true,
          icon: 'document',
          description: HOME.stats.pagesNote(state.spaces.length),
          loading,
          loadingLabel: HOME.stats.loading,
        },
        {
          label: HOME.stats.week,
          value: String(week.length),
          numeric: true,
          icon: 'edit',
          spark: perDay(all, at),
          sparkLabel: HOME.stats.weekSpark,
          description: HOME.stats.weekNote,
          loading,
          loadingLabel: HOME.stats.loading,
        },
        {
          label: HOME.stats.comments,
          value: String(open.length),
          numeric: true,
          icon: 'comment',
          description: HOME.stats.commentsNote(mine),
          loading,
          loadingLabel: HOME.stats.loading,
        },
        {
          label: HOME.stats.review,
          value: String(due.length),
          numeric: true,
          icon: 'time',
          description: HOME.stats.reviewNote,
          loading,
          loadingLabel: HOME.stats.loading,
        },
      ]}
      primary={
        <Stack gap={6}>
          {loading || followed.length > 0 || starred.length > 0 ? null : <FirstPages />}
          {drafts.length === 0 || loading ? null : (
            <Dashboard.Panel title={HOME.drafts.title}>
              <List label={HOME.drafts.label}>
                {drafts.map(([key, draft]) => {
                  const page = pageOf(state, key)
                  return (
                    <List.Item
                      key={key}
                      title={draft.title.trim() === '' ? HOME.drafts.untitled : draft.title}
                      description={page === undefined ? HOME.drafts.newPage : undefined}
                      href={page === undefined ? paths.create() : paths.edit(page.id)}
                      leading={<Badge tone="warning">{HOME.drafts.saved}</Badge>}
                      trailing={<When at={draft.savedAt} />}
                    />
                  )
                })}
              </List>
            </Dashboard.Panel>
          )}
          <Dashboard.Panel title={HOME.changed.title}>
            {loading ? (
              <Rows count={6} />
            ) : (
              <Stack gap={4}>
                <List label={HOME.changed.label}>
                  {recent.slice(0, RECENT).map((event) => (
                    <List.Item
                      key={event.id}
                      title={pageOf(state, event.pageId)?.title ?? ''}
                      description={eventLine(state, event)}
                      href={paths.page(event.pageId)}
                      leading={<Avatar name={personOf(state, event.by).name} size="sm" />}
                      trailing={<When at={event.at} />}
                    />
                  ))}
                </List>
                <Inline>
                  <Link href={paths.activity} variant="standalone">
                    {HOME.changed.all}
                  </Link>
                </Inline>
              </Stack>
            )}
          </Dashboard.Panel>
        </Stack>
      }
      secondary={
        <Stack gap={6}>
          <Dashboard.Panel title={HOME.following.title}>
            {loading ? (
              <Rows count={3} />
            ) : followed.length === 0 ? (
              <EmptyState
                icon="watch"
                headingLevel={3}
                title={HOME.following.emptyTitle}
                description={HOME.following.emptyBody}
                action={
                  <Link href={paths.space('handbook')} variant="button" buttonVariant="soft">
                    {HOME.following.emptyAction}
                  </Link>
                }
              />
            ) : (
              <List label={HOME.following.label}>
                {followed.map((page) => pageRow(state, page))}
              </List>
            )}
          </Dashboard.Panel>
          <Dashboard.Panel title={HOME.starred.title}>
            {loading ? (
              <Rows count={3} />
            ) : starred.length === 0 ? (
              <EmptyState
                icon="favorite"
                headingLevel={3}
                title={HOME.starred.emptyTitle}
                description={HOME.starred.emptyBody}
              />
            ) : (
              <List label={HOME.starred.label}>{starred.map((page) => pageRow(state, page))}</List>
            )}
          </Dashboard.Panel>
          <Dashboard.Panel title={HOME.spaces.title}>
            <List label={HOME.spaces.label}>
              {state.spaces.map((space) => (
                <List.Item
                  key={space.id}
                  title={space.name}
                  description={space.summary}
                  href={paths.space(space.id)}
                  meta={HOME.spaces.pages(live.filter((page) => page.spaceId === space.id).length)}
                />
              ))}
            </List>
          </Dashboard.Panel>
        </Stack>
      }
    />
  )
}

/** The first pages to read, for someone who follows nothing yet. */
function FirstPages() {
  const { state } = useWiki()
  const pages = ['hb-first-week', 'hb-how', 'hb-writing']
    .map((id) => pageOf(state, id))
    .filter((page): page is Page => page !== undefined && isLive(page))
  if (pages.length === 0) return null
  return (
    <Dashboard.Panel title={HOME.welcome.title}>
      <Stack gap={3}>
        <Text tone="secondary">{HOME.welcome.body}</Text>
        <List label={HOME.welcome.title}>{pages.map((page) => pageRow(state, page))}</List>
      </Stack>
    </Dashboard.Panel>
  )
}
