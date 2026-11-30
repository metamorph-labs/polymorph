/**
 * The trips, upcoming or past, each a card that opens its itinerary, and placeholders of the same shape while the list loads.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import {
  Badge,
  Button,
  Card,
  Grid,
  Heading,
  Image,
  Inline,
  ListPage,
  RelativeTime,
  SegmentedControl,
  Skeleton,
  Stack,
  Text,
  type EmptyStateProps,
  type SegmentedControlOption,
} from '@polymorph/react-ui'
import type { TripCard } from '../TripsPage'

export interface TripsViewProps {
  title: string
  description: string
  filterLabel: string
  filters: SegmentedControlOption[]
  filter: string
  onFilterChange: (value: string) => void
  refreshLabel: string
  onRefresh: () => void
  empty: boolean
  emptyState: EmptyStateProps
  /** Whether the list is loading. The refresh Button shows it too. */
  loading: boolean
  /** What the placeholders stand for, said once for the three. */
  loadingLabel: string
  /** The trips the filter keeps, in its order. */
  trips: TripCard[]
}

export function TripsView({
  title,
  description,
  filterLabel,
  filters,
  filter,
  onFilterChange,
  refreshLabel,
  onRefresh,
  empty,
  emptyState,
  loading,
  loadingLabel,
  trips,
}: TripsViewProps) {
  return (
    <ListPage
      title={title}
      description={description}
      actions={
        <Button
          variant="outline"
          tone="neutral"
          icon="refresh"
          label={refreshLabel}
          loading={loading}
          onClick={onRefresh}
        />
      }
      filters={
        <SegmentedControl
          size="sm"
          label={filterLabel}
          options={filters}
          value={filter}
          onChange={onFilterChange}
        />
      }
      empty={empty}
      emptyState={emptyState}
      body="bare"
    >
      {loading ? (
        <Grid columns={3} gap={5}>
          <Card media={<Skeleton shape="rect" aspectRatio={1.5} label={loadingLabel} />}>
            <Stack gap={3}>
              <Skeleton textStep="md" width="half" />
              <Skeleton textStep="sm" width="full" />
              <Skeleton textStep="sm" width="twoThirds" />
            </Stack>
          </Card>
          <Card media={<Skeleton shape="rect" aspectRatio={1.5} />}>
            <Stack gap={3}>
              <Skeleton textStep="md" width="half" />
              <Skeleton textStep="sm" width="full" />
              <Skeleton textStep="sm" width="twoThirds" />
            </Stack>
          </Card>
          <Card media={<Skeleton shape="rect" aspectRatio={1.5} />}>
            <Stack gap={3}>
              <Skeleton textStep="md" width="half" />
              <Skeleton textStep="sm" width="full" />
              <Skeleton textStep="sm" width="twoThirds" />
            </Stack>
          </Card>
        </Grid>
      ) : (
        <Grid columns={3} gap={5}>
          {trips.map((trip) => (
            <Card
              key={trip.id}
              as="article"
              href={trip.href}
              label={trip.title}
              media={
                trip.pictured ? (
                  <Image src={trip.pictureSrc} alt={trip.pictureAlt} aspectRatio={1.5} />
                ) : undefined
              }
            >
              <Stack gap={3}>
                <Stack gap={2}>
                  <Heading level={2}>{trip.title}</Heading>
                  <Inline>
                    <Badge tone={trip.statusTone}>{trip.status}</Badge>
                  </Inline>
                </Stack>
                <Stack gap={1}>
                  {trip.showsStay ? <Text>{trip.stayLine}</Text> : null}
                  <Text size="sm" tone="secondary">
                    {trip.dates}
                  </Text>
                  <Text size="sm" tone="secondary">
                    {trip.nightsAndGuests}
                  </Text>
                  <Text size="sm" tone="secondary">
                    <RelativeTime value={trip.start} mode="relative" format="long" />
                  </Text>
                </Stack>
              </Stack>
            </Card>
          ))}
        </Grid>
      )}
    </ListPage>
  )
}
