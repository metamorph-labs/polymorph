/**
 * Search over the stays: the field, the dates and guests, the three filters, and the results the container hands in.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import {
  Button,
  DateRangePicker,
  FilterBar,
  FormField,
  MultiSelect,
  NumberInput,
  Popover,
  SearchInput,
  SearchPage,
  Select,
  Slider,
  Stack,
  type DateRange,
  type EmptyStateProps,
  type FilterResultCount,
  type MultiSelectOption,
  type SelectOption,
} from '@polymorph/react-ui'
import type { Words } from '../../data/types'
import type { CalendarDate } from '@internationalized/date'
import type { ReactNode } from 'react'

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
  /** The result cards: a spec has no loop. */
  results: ReactNode
  /** The filters control's words, with the count of filters in use when there is one. */
  filtersLabel: string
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
  results,
  filtersLabel,
}: ExploreViewProps) {
  return (
    <SearchPage
      title={title}
      description={description}
      searchLabel={words.searchLabel}
      search={
        <SearchInput
          aria-label={words.searchLabel}
          placeholder={words.searchPlaceholder}
          value={query}
          onChange={onQueryChange}
        />
      }
      filters={
        <FilterBar isFiltered={filtered} onClear={onClear} resultCount={resultCount}>
          <Popover
            label={filtersLabel}
            align="start"
            trigger={<Button variant="outline" tone="neutral" icon="filter" label={filtersLabel} />}
          >
            <Stack gap={4} p={4}>
              <FormField label={words.datesLabel}>
                <DateRangePicker
                  value={dates}
                  onChange={onDatesChange}
                  minValue={firstDay}
                  clearable
                />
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
                <NumberInput
                  aria-label={words.guestsLabel}
                  value={guests}
                  onChange={onGuestsChange}
                  min={1}
                  max={8}
                  step={1}
                />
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
            </Stack>
          </Popover>
        </FilterBar>
      }
      empty={empty}
      emptyState={emptyState}
    >
      {results}
    </SearchPage>
  )
}
