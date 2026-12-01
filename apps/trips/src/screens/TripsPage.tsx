import { useEffect, useState } from 'react'

import { Link, type BadgeProps } from '@polymorph/react-ui'

import type { Stay, Trip, TripStatus } from '../data/types'
import { dayText } from '../format'
import { picturesOf } from '../art/pictures'
import { tripsFor, type TripFilter } from '../logic/trips'
import { paths } from '../router'
import { useApp } from '../state/store'
import { EXTRA } from '../words'
import { TripsView } from './emitted/TripsView'

export const STATUS_TONE: Record<TripStatus, NonNullable<BadgeProps['tone']>> = {
  confirmed: 'success',
  pending: 'info',
  delayed: 'warning',
  completed: 'neutral',
  cancelled: 'danger',
}

const FILTERS: readonly TripFilter[] = ['upcoming', 'past']

/** One trip as its card draws it. The whole card opens the trip: Card's own link covers it. */
export interface TripCard {
  id: string
  href: string
  title: string
  pictured: boolean
  pictureSrc: string
  pictureAlt: string
  statusTone: NonNullable<BadgeProps['tone']>
  status: string
  /** False for a trip made by a booking, which is titled with the stay line's words already. */
  showsStay: boolean
  stayLine: string
  dates: string
  nightsAndGuests: string
  start: string
}

function cardOf(trip: Trip, stay: Stay | undefined, status: string): TripCard {
  const extra = EXTRA.trips
  const picture = stay === undefined ? undefined : picturesOf(stay.id)[0]
  const stayLine = stay === undefined ? '' : extra.stayIn(stay.name, stay.city)
  return {
    id: trip.id,
    href: paths.itinerary(trip.id),
    title: trip.title,
    pictured: picture !== undefined,
    pictureSrc: picture?.src ?? '',
    pictureAlt: picture?.alt ?? '',
    statusTone: STATUS_TONE[trip.status],
    status,
    showsStay: stayLine !== '' && stayLine !== trip.title,
    stayLine,
    dates: EXTRA.itinerary.dates(dayText(trip.start), dayText(trip.end)),
    nightsAndGuests: `${extra.nights(trip.nights)}, ${extra.guests(trip.guests)}`,
    start: trip.start,
  }
}

export interface TripsPageProps {
  /** How long the list pretends to load, in milliseconds. A test passes 0. */
  loadMs?: number
}

/**
 * The trips, upcoming or past. Nothing is fetched, so the wait is a timer. On arrival the list
 * shows the skeletons it has while it loads; a refresh keeps the trips it shows, and the page's
 * Refresh control is busy until it ends.
 */
export function TripsPage({ loadMs = 700 }: TripsPageProps) {
  const { data, state } = useApp()
  const words = data.words.trips
  const extra = EXTRA.trips
  const [filter, setFilter] = useState<TripFilter>('upcoming')
  const [load, setLoad] = useState(0)
  // The number of the load that has finished. The first load has not finished while it is -1,
  // and a refresh runs while it is behind `load`.
  const [loaded, setLoaded] = useState(-1)
  const loading = loadMs > 0 && loaded < 0
  const refreshing = loadMs > 0 && loaded >= 0 && loaded !== load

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
      onRefresh={() => setLoad((count) => count + 1)}
      refreshing={refreshing}
      empty={!loading && trips.length === 0}
      emptyState={
        filter === 'upcoming'
          ? {
              icon: 'calendar',
              title: words.emptyUpcomingTitle,
              description: words.emptyUpcomingBody,
              action: (
                <Link href={paths.explore} variant="button" buttonVariant="soft">
                  {words.findStay}
                </Link>
              ),
            }
          : { icon: 'calendar', title: words.emptyPastTitle, description: words.emptyPastBody }
      }
      loading={loading}
      loadingLabel={extra.loading}
      trips={trips.map((trip) =>
        cardOf(
          trip,
          data.stays.find((candidate) => candidate.id === trip.stayId),
          words.statuses[trip.status],
        ),
      )}
    />
  )
}
