/**
 * The trips, upcoming or past. The container hands in the list, which is skeletons while it loads.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import {
  Button,
  ListPage,
  SegmentedControl,
  type EmptyStateProps,
  type SegmentedControlOption,
} from '@polymorph/react-ui'
import type { ReactNode } from 'react'

export interface TripsViewProps {
  title: string
  description: string
  filterLabel: string
  filters: SegmentedControlOption[]
  filter: string
  onFilterChange: (value: string) => void
  refreshLabel: string
  refreshing: boolean
  onRefresh: () => void
  empty: boolean
  emptyState: EmptyStateProps
  /** The Grid of trip Cards, or its skeletons: a spec has no loop and no condition. The body is bare, so the Cards sit on the page. */
  list: ReactNode
}

export function TripsView({
  title,
  description,
  filterLabel,
  filters,
  filter,
  onFilterChange,
  refreshLabel,
  refreshing,
  onRefresh,
  empty,
  emptyState,
  list,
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
          loading={refreshing}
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
      {list}
    </ListPage>
  )
}
