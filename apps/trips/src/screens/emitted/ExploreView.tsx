/**
 * Search over the stays: the field, the filters that fold behind one control on a narrow page, and a card for each stay.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import {
  Card,
  Carousel,
  DateRangePicker,
  FilterBar,
  FormField,
  Grid,
  Heading,
  Inline,
  MultiSelect,
  NumberInput,
  Rating,
  SearchInput,
  SearchPage,
  Select,
  Slider,
  Stack,
  Text,
  type DateRange,
  type EmptyStateProps,
  type FilterResultCount,
  type MultiSelectOption,
  type SelectOption,
} from '@polymorph/react-ui'
import type { Words } from '../../data/types'
import type { StayResult } from '../ExplorePage'
import type { CalendarDate } from '@internationalized/date'

export interface ExploreViewProps {
  /** The screen's words, from the data file. */
  words: Words['explore']
  title: string
  description: string
  query: string
  onQueryChange: (value: string) => void
  dates: DateRange | null
  onDatesChange: (value: DateRange | null) => void
  firstDay: CalendarDate
  guests: number
  onGuestsChange: (value: number | null) => void
  price: [number, number]
  priceMin: number
  priceMax: number
  priceStep: number
  formatPrice: (value: number) => string
  onPriceChange: (value: [number, number]) => void
  rating: string | null
  ratingOptions: SelectOption[]
  anyRating: string
  onRatingChange: (value: string | null) => void
  amenities: string[]
  amenityOptions: MultiSelectOption[]
  anyAmenity: string
  onAmenitiesChange: (values: string[]) => void
  filtered: boolean
  onClear: () => void
  resultCount: FilterResultCount
  empty: boolean
  emptyState: EmptyStateProps
  /** The fold control's words, with the count of filters in use when there is one. */
  filtersLabel: string
  /** The stays the search keeps, in the order the data file lists them. */
  stays: StayResult[]
  previousPhoto: string
  nextPhoto: string
}

export function ExploreView({
  words,
  title,
  description,
  query,
  onQueryChange,
  dates,
  onDatesChange,
  firstDay,
  guests,
  onGuestsChange,
  price,
  priceMin,
  priceMax,
  priceStep,
  formatPrice,
  onPriceChange,
  rating,
  ratingOptions,
  anyRating,
  onRatingChange,
  amenities,
  amenityOptions,
  anyAmenity,
  onAmenitiesChange,
  filtered,
  onClear,
  resultCount,
  empty,
  emptyState,
  filtersLabel,
  stays,
  previousPhoto,
  nextPhoto,
}: ExploreViewProps) {
  return (
    <SearchPage
      title={title}
      description={description}
      searchLabel={words.searchLabel}
      stickySearch
      search={
        <SearchInput
          aria-label={words.searchLabel}
          placeholder={words.searchPlaceholder}
          value={query}
          onChange={onQueryChange}
        />
      }
      filters={
        <FilterBar
          isFiltered={filtered}
          onClear={onClear}
          resultCount={resultCount}
          fold="narrow"
          messages={{
            filters: filtersLabel,
          }}
        >
          <FormField label={words.datesLabel}>
            <DateRangePicker value={dates} onChange={onDatesChange} minValue={firstDay} clearable />
          </FormField>
          <FormField label={words.filters.price}>
            <Slider
              range
              min={priceMin}
              max={priceMax}
              step={priceStep}
              value={price}
              onChange={onPriceChange}
              formatValue={formatPrice}
              showValue
            />
          </FormField>
          <FormField label={words.guestsLabel}>
            <NumberInput value={guests} onChange={onGuestsChange} min={1} max={8} step={1} />
          </FormField>
          <FormField label={words.filters.rating}>
            <Select
              options={ratingOptions}
              emptyOption={anyRating}
              value={rating}
              onChange={onRatingChange}
            />
          </FormField>
          <FormField label={words.filters.amenities}>
            <MultiSelect
              options={amenityOptions}
              placeholder={anyAmenity}
              value={amenities}
              onChange={onAmenitiesChange}
            />
          </FormField>
        </FilterBar>
      }
      empty={empty}
      emptyState={emptyState}
    >
      <Grid columns={3} gap={5}>
        {stays.map((stay) => (
          <Card
            key={stay.id}
            as="article"
            href={stay.href}
            label={stay.name}
            media={
              <Carousel
                label={stay.photosLabel}
                previousLabel={previousPhoto}
                nextLabel={nextPhoto}
                slides={stay.slides}
              />
            }
          >
            <Stack gap={3}>
              <Stack gap={1}>
                <Heading level={2}>{stay.name}</Heading>
                <Text tone="secondary" size="sm">
                  {stay.place}
                </Text>
              </Stack>
              <Inline gap={2} align="center" wrap>
                <Rating label={stay.ratingLabel} value={stay.rating} readOnly size="sm" />
                <Text size="sm" tone="secondary">
                  {stay.ratingText}
                </Text>
              </Inline>
              <Text>{stay.price}</Text>
            </Stack>
          </Card>
        ))}
      </Grid>
    </SearchPage>
  )
}
