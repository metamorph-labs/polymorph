import { Button, Image, type CarouselSlide } from '@polymorph/react-ui'

import type { Stay } from '../data/types'
import { fromRange, ratingText, toDay, toRange } from '../format'
import { picturesOf } from '../art/pictures'
import {
  filterStays,
  filtersInUse,
  isFiltered,
  NO_FILTERS,
  PRICE_RANGE,
  PRICE_STEP,
  type SearchFilters,
} from '../logic/search'
import { paths } from '../router'
import { useApp } from '../state/store'
import { EXTRA } from '../words'
import { ExploreView } from './emitted/ExploreView'

/** The ratings the filter offers, lowest first. */
const RATINGS = [4.5, 4.8]

/** One result as its card draws it: the stay's pictures, its name, where it is, its rating and price. */
export interface StayResult {
  id: string
  href: string
  name: string
  place: string
  photosLabel: string
  slides: CarouselSlide[]
  ratingLabel: string
  rating: number
  ratingText: string
  price: string
}

function resultOf(stay: Stay, money: (amountGBP: number) => string, perNight: string): StayResult {
  const words = EXTRA.explore
  return {
    id: stay.id,
    href: paths.stay(stay.id),
    name: stay.name,
    place: words.place(stay.kind, stay.city, stay.country),
    photosLabel: words.photosOf(stay.name),
    slides: picturesOf(stay.id).map((picture) => ({
      id: picture.subject,
      label: picture.subject,
      content: <Image src={picture.src} alt={picture.alt} aspectRatio={3 / 2} />,
    })),
    ratingLabel: words.ratingOf(stay.name),
    rating: stay.rating,
    ratingText: words.ratingCount(ratingText(stay.rating), stay.reviewCount),
    price: `${money(stay.pricePerNightGBP)} ${perNight}`,
  }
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
      stays={stays.map((stay) => resultOf(stay, money, words.perNight))}
      previousPhoto={EXTRA.explore.previousPhoto}
      nextPhoto={EXTRA.explore.nextPhoto}
      empty={stays.length === 0}
      emptyState={{
        icon: 'search',
        title: words.emptyTitle,
        description: words.emptyBody,
        action: <Button variant="soft" label={words.clearFilters} onClick={clear} />,
      }}
    />
  )
}
