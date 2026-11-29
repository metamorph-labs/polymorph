import { useEffect, useState } from 'react'

import {
  Badge,
  Card,
  Heading,
  Grid,
  Image,
  Inline,
  Link,
  RelativeTime,
  Skeleton,
  Stack,
  Text,
  type BadgeProps,
} from '@polymorph/react-ui'

import type { TripStatus } from '../data/types'
import { dayText } from '../format'
import { picturesOf } from '../art/pictures'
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
          <Stack p={4}>
            <Grid columns={3} gap={5}>
              {[0, 1, 2].map((tile) => (
                <Stack key={tile} gap={3}>
                  <Skeleton label={tile === 0 ? extra.loading : undefined} shape="rect" size={10} />
                  <Skeleton textStep="md" width={8} />
                  <Skeleton textStep="sm" width="full" />
                </Stack>
              ))}
            </Grid>
          </Stack>
        ) : (
          // The padding is a Stack's: a Grid with padding of its own grows wider than the list
          // page's surface on a phone.
          <Stack p={4}>
            <Grid columns={3} gap={5}>
              {trips.map((trip) => {
                const stay = data.stays.find((candidate) => candidate.id === trip.stayId)
                const picture = stay === undefined ? undefined : picturesOf(stay.id)[0]
                return (
                  // The whole card opens the trip: Card's own link covers it and carries the name.
                  <Card
                    key={trip.id}
                    as="article"
                    href={paths.itinerary(trip.id)}
                    label={trip.title}
                    onNavigate={navigate}
                  >
                    <Stack gap={3}>
                      {picture === undefined ? null : (
                        <Image src={picture.src} alt={picture.alt} aspectRatio={3 / 2} />
                      )}
                      <Stack gap={2}>
                        <Heading level={2}>{trip.title}</Heading>
                        <Inline>
                          <Badge tone={STATUS_TONE[trip.status]}>
                            {words.statuses[trip.status]}
                          </Badge>
                        </Inline>
                      </Stack>
                      <Stack gap={1}>
                        {/* A trip made by a booking is titled with these words already. */}
                        {stay === undefined ||
                        extra.stayIn(stay.name, stay.city) === trip.title ? null : (
                          <Text>{extra.stayIn(stay.name, stay.city)}</Text>
                        )}
                        <Text size="sm" tone="secondary">
                          {EXTRA.itinerary.dates(dayText(trip.start), dayText(trip.end))}
                        </Text>
                        <Text size="sm" tone="secondary">
                          {`${extra.nights(trip.nights)}, ${extra.guests(trip.guests)}`}
                        </Text>
                        <Text size="sm" tone="secondary">
                          <RelativeTime value={trip.start} mode="relative" format="long" />
                        </Text>
                      </Stack>
                    </Stack>
                  </Card>
                )
              })}
            </Grid>
          </Stack>
        )
      }
    />
  )
}
