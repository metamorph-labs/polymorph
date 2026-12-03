import { useEffect, useMemo, useState } from 'react'

import {
  Badge,
  Button,
  Kbd,
  List,
  LogView,
  MasterDetailPage,
  Menu,
  SearchInput,
  SegmentedControl,
  Stack,
  Text,
  EmptyState,
  type LogLine,
} from '@polymorph/react-ui'

import { SERVICES } from '../data/catalog'
import type { EnvId } from '../data/types'
import { count } from '../format'
import {
  countByService,
  filterLogs,
  logsBetween,
  type LogEntry,
  type LogLevel,
} from '../logic/logs'
import { navigate, paths } from '../router'
import { useApp, useLive } from '../state/store'
import { ENV_LABEL, LOGS } from '../words'
import { NotFound } from './NotFound'
import { useClockText } from './parts'

/** How far back the tail starts, and how many lines it holds before it drops the oldest. */
const BACKLOG_MS = 20 * 60_000
const MAX_LINES = 4000

interface Tail {
  env: EnvId
  /** The moment the tail has read up to. */
  to: number
  entries: LogEntry[]
}

/**
 * The lines held for an environment: twenty minutes on arrival, then each second's lines as the
 * clock reaches them. While `paused`, nothing is read, and resuming reads what was held back.
 */
function useTail(env: EnvId, paused: boolean): LogEntry[] {
  const { now, effects } = useLive()
  const [tail, setTail] = useState<Tail>(() => ({
    env,
    to: now,
    entries: logsBetween(env, now - BACKLOG_MS, now, effects),
  }))

  useEffect(() => {
    if (paused) return
    setTail((held) => {
      if (held.env !== env || now - held.to > BACKLOG_MS) {
        return { env, to: now, entries: logsBetween(env, now - BACKLOG_MS, now, effects) }
      }
      if (now <= held.to) return held
      const entries = [...held.entries, ...logsBetween(env, held.to, now, effects)]
      return { env, to: now, entries: entries.slice(-MAX_LINES) }
    })
  }, [env, now, effects, paused])

  return tail.env === env ? tail.entries : []
}

export interface LogsPageProps {
  /** A service's id, `all`, or null while no stream is picked. */
  stream: string | null
}

/**
 * The streams beside the tail of the picked one. The filter is the page's choice of lines, and
 * the pause is the page not reading the stream: LogView draws what it is given and follows the
 * newest line only while the reader is at the end.
 */
const SEARCH_ID = 'log-search'

export function LogsPage({ stream }: LogsPageProps) {
  const { state, dispatch } = useApp()
  const clock = useClockText()
  const [paused, setPaused] = useState(false)
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState<LogLevel | 'all'>('all')
  const [times, setTimes] = useState(true)
  const env = state.env
  const entries = useTail(env, paused)
  const wrap = state.settings.wrapLogs

  // On a wide page the tail of every service is open on arrival. On a phone the streams are.
  useEffect(() => {
    if (stream === null && window.matchMedia('(min-width: 48rem)').matches) {
      navigate(paths.stream('all'), { replace: true })
    }
  }, [stream])

  // The key the search field shows. It is left alone while a person types in any field.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (
        target !== null &&
        (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      )
        return
      const field = document.getElementById(SEARCH_ID)
      if (field === null) return
      event.preventDefault()
      field.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const matching = useMemo(
    () => filterLogs(entries, { serviceId: null, level, query }),
    [entries, level, query],
  )
  const counts = useMemo(() => countByService(matching), [matching])
  const service = SERVICES.find((candidate) => candidate.id === stream)
  const shown = useMemo(
    () =>
      service === undefined ? matching : matching.filter((entry) => entry.serviceId === service.id),
    [matching, service],
  )
  const lines = useMemo<LogLine[]>(
    () =>
      shown.map((entry) => ({
        id: entry.id,
        text: entry.text,
        level: entry.level ?? undefined,
        time: times ? clock.log(entry.at) : undefined,
        source:
          service === undefined
            ? SERVICES.find((candidate) => candidate.id === entry.serviceId)?.name
            : undefined,
      })),
    [shown, times, clock, service],
  )

  if (stream !== null && stream !== 'all' && service === undefined) {
    return (
      <NotFound
        title={LOGS.unknownTitle}
        body={LOGS.unknownBody}
        href={paths.logs}
        action={LOGS.back}
      />
    )
  }

  const streamName = service?.name ?? LOGS.all
  const filtered = query !== '' || level !== 'all'
  const totalErrors = [...counts.values()].reduce((sum, each) => sum + each.errors, 0)
  const errorBadge = (errors: number) =>
    errors === 0 ? undefined : <Badge tone="danger">{LOGS.errors(errors)}</Badge>

  return (
    <MasterDetailPage
      title={LOGS.title}
      description={LOGS.description(ENV_LABEL[env], count(entries.length))}
      listLabel={LOGS.streams}
      backLabel={LOGS.back}
      onBack={() => navigate(paths.logs)}
      emptyState={{ icon: 'terminal', title: LOGS.emptyTitle, description: LOGS.emptyBody }}
      actions={
        <>
          <Menu
            align="end"
            trigger={
              <Button variant="ghost" tone="neutral" icon="settings" iconOnly label={LOGS.view} />
            }
            items={[
              {
                kind: 'checkbox',
                label: LOGS.wrap,
                checked: wrap,
                onCheckedChange: (on) => dispatch({ type: 'settings', patch: { wrapLogs: on } }),
              },
              { kind: 'checkbox', label: LOGS.times, checked: times, onCheckedChange: setTimes },
            ]}
          />
          <Button
            variant="outline"
            tone="neutral"
            icon={paused ? 'run' : 'pause'}
            label={paused ? LOGS.resume : LOGS.pause}
            onClick={() => {
              setPaused(!paused)
            }}
          />
        </>
      }
      list={
        <Stack gap={4} p={4}>
          <SearchInput
            size="sm"
            aria-label={LOGS.search}
            placeholder={LOGS.searchPlaceholder}
            id={SEARCH_ID}
            shortcut="/"
            value={query}
            onChange={setQuery}
          />
          <SegmentedControl
            size="sm"
            label={LOGS.level}
            options={[
              { value: 'all', label: LOGS.levels.all },
              { value: 'warning', label: LOGS.levels.warning },
              { value: 'error', label: LOGS.levels.error },
            ]}
            value={level}
            onChange={(value) => setLevel(value as LogLevel | 'all')}
          />
          <List label={LOGS.streams}>
            <List.Item
              title={LOGS.all}
              description={LOGS.lines(count(matching.length))}
              href={paths.stream('all')}
              current={stream === 'all'}
              trailing={errorBadge(totalErrors)}
            />
            {SERVICES.map((each) => {
              const held = counts.get(each.id) ?? { lines: 0, errors: 0 }
              return (
                <List.Item
                  key={each.id}
                  title={each.name}
                  description={LOGS.lines(count(held.lines))}
                  href={paths.stream(each.id)}
                  current={stream === each.id}
                  trailing={errorBadge(held.errors)}
                />
              )
            })}
          </List>
          <Text size="sm" tone="secondary">
            <Kbd>/</Kbd> {LOGS.hint.search} · <Kbd>End</Kbd> {LOGS.hint.end}
          </Text>
        </Stack>
      }
      detail={
        stream === null ? undefined : lines.length === 0 && filtered ? (
          <EmptyState
            icon="filter"
            title={LOGS.noneTitle}
            description={LOGS.noneBody(streamName)}
            action={
              <Button
                variant="soft"
                label={LOGS.clear}
                onClick={() => {
                  setQuery('')
                  setLevel('all')
                }}
              />
            }
          />
        ) : (
          <LogView
            label={LOGS.logLabel(streamName)}
            lines={lines}
            streaming={!paused && state.live}
            wrap={wrap}
            messages={{ jumpToLatest: LOGS.jump, info: 'info', warning: 'warning', error: 'error' }}
          />
        )
      }
    />
  )
}
