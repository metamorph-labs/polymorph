import { useEffect, useState } from 'react'

import {
  Badge,
  Inline,
  Link,
  List,
  RelativeTime,
  Skeleton,
  Stack,
  Text,
  type BadgeProps,
} from '@polymorph/react-ui'

import type { TripStatus } from '../data/types'
import { tripsFor, type TripFilter } from '../logic/trips'
import { paths, useNavigate } from '../router'
import { useApp } from '../state/store'
import { EXTRA } from '../words'
import { TripsView } from './emitted/TripsView'

/** The tone each status wears. The word carries the meaning, and the tone repeats it. */
export const STATUS_TONE: Record<TripStatus, NonNullable<BadgeProps['tone']>> = {
  confirmed: 'success',
  pending: 'info',
  delayed: 'warning',
  completed: 'neutral',
  cancelled: 'danger',
}

const FILTERS: readonly TripFilter[] = ['upcoming', 'past']

export interface TripsPageProps {
  /** How long the list pretends to load, in milliseconds. A test passes 0. */
  loadMs?: number
}

/**
 * The trips, upcoming or past. Nothing is fetched, so the wait is a timer: it shows the skeletons
 * the list has while it loads, on arrival and on each refresh.
 */
export function TripsPage({ loadMs = 700 }: TripsPageProps) {
  const { data, state } = useApp()
  const navigate = useNavigate()
  const words = data.words.trips
  const extra = EXTRA.trips
  const [filter, setFilter] = useState<TripFilter>('upcoming')
  const [load, setLoad] = useState(0)
  // The number of the load that has finished. The list is loading while it is behind `load`.
  const [loaded, setLoaded] = useState(-1)
  const loading = loadMs > 0 && loaded !== load

  useEffect(() => {
    if (loadMs <= 0) return undefined
    const timer = setTimeout(() => setLoaded(load), loadMs)
    return () => clearTimeout(timer)
  }, [load, loadMs])

  const trips = tripsFor(state.trips, filter, data.today)
  const filterName = words.filters[FILTERS.indexOf(filter)] ?? ''

  return (
    <TripsView
      title={data.words.tabs[1] ?? ''}
      description={extra.description}
      filterLabel={extra.filterLabel}
      filters={FILTERS.map((value, index) => ({ value, label: words.filters[index] ?? '' }))}
      filter={filter}
      onFilterChange={(value) => setFilter(value as TripFilter)}
      refreshLabel={extra.refresh}
      refreshing={loading}
      onRefresh={() => setLoad((count) => count + 1)}
      empty={!loading && trips.length === 0}
      emptyState={
        filter === 'upcoming'
          ? {
              icon: 'calendar',
              title: words.emptyUpcomingTitle,
              description: words.emptyUpcomingBody,
              action: (
                <Link
                  href={paths.explore}
                  variant="button"
                  buttonVariant="soft"
                  onNavigate={navigate}
                >
                  {words.findStay}
                </Link>
              ),
            }
          : { icon: 'calendar', title: words.emptyPastTitle, description: words.emptyPastBody }
      }
      list={
        loading ? (
          <Stack gap={5} py={2}>
            {[0, 1, 2].map((row) => (
              <Stack key={row} gap={2}>
                <Skeleton label={row === 0 ? extra.loading : undefined} textStep="md" width={8} />
                <Skeleton textStep="sm" width="full" />
              </Stack>
            ))}
          </Stack>
        ) : (
          <List label={extra.listLabel(filterName)}>
            {trips.map((trip) => {
              const stay = data.stays.find((candidate) => candidate.id === trip.stayId)
              return (
                <List.Item
                  key={trip.id}
                  title={trip.title}
                  description={[stay?.name, extra.nights(trip.nights), extra.guests(trip.guests)]
                    .filter(Boolean)
                    .join(' · ')}
                  href={paths.itinerary(trip.id)}
                  onNavigate={navigate}
                  trailing={
                    <Inline gap={3} align="center">
                      <Text size="sm" tone="secondary">
                        <RelativeTime value={trip.start} mode="relative" />
                      </Text>
                      <Badge tone={STATUS_TONE[trip.status]}>{words.statuses[trip.status]}</Badge>
                    </Inline>
                  }
                />
              )
            })}
          </List>
        )
      }
    />
  )
}
