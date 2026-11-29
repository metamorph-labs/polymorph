import {
  Button,
  Card,
  Carousel,
  Grid,
  Image,
  Inline,
  Link,
  Rating,
  Stack,
  Text,
} from '@polymorph/react-ui'

import type { Stay } from '../data/types'
import { fromRange, ratingText, toDay, toRange } from '../format'
import { sceneImage } from '../logic/scene'
import {
  filterStays,
  filtersInUse,
  isFiltered,
  NO_FILTERS,
  PRICE_RANGE,
  PRICE_STEP,
  type SearchFilters,
} from '../logic/search'
import { paths, useNavigate } from '../router'
import { useApp } from '../state/store'
import { EXTRA } from '../words'
import { ExploreView } from './emitted/ExploreView'

/** The ratings the filter offers, lowest first. */
const RATINGS = [4, 4.5, 4.8]

interface StayCardProps {
  stay: Stay
}

/** One result: the stay's pictures, its name as the way in, where it is, its rating and price. */
function StayCard({ stay }: StayCardProps) {
  const { data, money } = useApp()
  const navigate = useNavigate()
  const words = EXTRA.explore
  return (
    <Card as="article">
      <Stack gap={3}>
        <Carousel
          label={words.photosOf(stay.name)}
          previousLabel={words.previousPhoto}
          nextLabel={words.nextPhoto}
          slides={stay.scenes.map((scene) => ({
            id: scene.subject,
            label: scene.subject,
            content: (
              <Image
                src={sceneImage(scene)}
                alt={words.photo(scene.subject, stay.name)}
                aspectRatio={16 / 10}
              />
            ),
          }))}
        />
        <Stack gap={1}>
          <Link href={paths.stay(stay.id)} variant="standalone" onNavigate={navigate}>
            {stay.name}
          </Link>
          <Text tone="secondary" size="sm">
            {words.place(stay.kind, stay.city, stay.country)}
          </Text>
        </Stack>
        <Inline gap={2} align="center" wrap>
          <Rating label={words.ratingOf(stay.name)} value={stay.rating} readOnly size="sm" />
          <Text size="sm" tone="secondary">
            {words.ratingCount(ratingText(stay.rating), stay.reviewCount)}
          </Text>
        </Inline>
        <Text>{`${money(stay.pricePerNightGBP)} ${data.words.explore.perNight}`}</Text>
      </Stack>
    </Card>
  )
}

/** Explore: the search over the stays. The search is kept in the app's state, so it is still there on the way back from a stay. */
export function ExplorePage() {
  const { data, state, dispatch, money } = useApp()
  const words = data.words.explore
  const filters = state.search
  const set = (change: Partial<SearchFilters>) =>
    dispatch({ type: 'search', filters: { ...filters, ...change } })
  const clear = () => dispatch({ type: 'search', filters: NO_FILTERS })
  const stays = filterStays(data.stays, filters)

  return (
    <ExploreView
      words={words}
      title={data.words.tabs[0] ?? ''}
      description={EXTRA.explore.description}
      query={filters.query}
      onQueryChange={(query) => set({ query })}
      dates={toRange(filters.dates)}
      onDatesChange={(dates) => set({ dates: fromRange(dates) })}
      firstDay={toDay(data.today)}
      guests={filters.guests}
      onGuestsChange={(guests) => set({ guests: guests ?? NO_FILTERS.guests })}
      price={filters.price}
      priceMin={PRICE_RANGE[0]}
      priceMax={PRICE_RANGE[1]}
      priceStep={PRICE_STEP}
      formatPrice={money}
      onPriceChange={(price) => set({ price })}
      rating={filters.minRating === null ? null : String(filters.minRating)}
      ratingOptions={RATINGS.map((rating) => ({
        value: String(rating),
        label: EXTRA.explore.ratingAtLeast(ratingText(rating)),
      }))}
      anyRating={EXTRA.explore.anyRating}
      onRatingChange={(rating) => set({ minRating: rating === null ? null : Number(rating) })}
      amenities={filters.amenities}
      amenityOptions={data.amenities.map((amenity) => ({ value: amenity, label: amenity }))}
      anyAmenity={EXTRA.explore.anyAmenity}
      onAmenitiesChange={(amenities) => set({ amenities })}
      filtersLabel={EXTRA.explore.filters(filtersInUse(filters))}
      filtered={isFiltered(filters)}
      onClear={clear}
      resultCount={{ shown: stays.length, total: data.stays.length }}
      empty={stays.length === 0}
      emptyState={{
        icon: 'search',
        title: words.emptyTitle,
        description: words.emptyBody,
        action: <Button variant="soft" label={words.clearFilters} onClick={clear} />,
      }}
      results={
        <Grid columns={3} gap={5}>
          {stays.map((stay) => (
            <StayCard key={stay.id} stay={stay} />
          ))}
        </Grid>
      }
    />
  )
}
