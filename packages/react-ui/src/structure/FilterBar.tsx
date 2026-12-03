'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import { Button } from '../controls/Button'
import { Inline } from '../layout/Inline'
import { Popover } from '../overlays/Popover'
import { memberAttr, useAgentMember } from '@polymorph/react'
import styles from '@polymorph/recipes/structure/filter-bar.module.css'

/**
 * Search and filters with a clear button and result count (`design/components/filter-bar.md`).
 *
 * A member under the promotion rule: Relay's hand-built filter rows had the same
 * shape twice. Over an `Inline` it adds a clear button that exists *exactly*
 * while something is filtered, and a politely announced result count, which
 * `list-page.md` leaves to whatever owns the filters.
 */

export interface FilterResultCount {
  shown: number
  /**
   * Omitted when unknown: a cursor-paged list holds one window, and an invented
   * total would be a number nobody counted.
   */
  total?: number
}

/**
 * Every string the bar writes, localized by passing them (WCAG 3.1.2). Each
 * key is optional, and a key left out keeps its English default.
 */
export interface FilterBarMessages {
  /** The clear control's label. Default: `Clear filters`. */
  clear?: string
  /** The result count. Default: `4 of 27 results`, or `4 results` with no total. */
  resultCount?: (count: FilterResultCount) => string
  /** The fold control's label and the panel's name. Default: `Filters`. */
  filters?: string
}

const DEFAULT_MESSAGES: Required<FilterBarMessages> = {
  clear: 'Clear filters',
  resultCount: ({ shown, total }) =>
    total === undefined ? `${shown} results` : `${shown} of ${total} results`,
  filters: 'Filters',
}

/** The app's messages over the defaults; a key left out or set to `undefined` keeps its default. */
function withDefaults(messages: FilterBarMessages | undefined): Required<FilterBarMessages> {
  if (messages === undefined) return DEFAULT_MESSAGES
  const given = Object.fromEntries(
    Object.entries(messages).filter(([, words]) => words !== undefined),
  ) as FilterBarMessages
  return { ...DEFAULT_MESSAGES, ...given }
}

/**
 * The bar's width in rem below which `fold="narrow"` folds, the same line
 * below which each cluster takes its own line. A rem literal: a breakpoint is
 * geometry, not theme (`docs/layout.md`).
 */
const FOLD_BELOW_REM = 36

export interface FilterBarProps {
  /** A `SearchInput`, `sm` by convention. */
  search?: ReactNode
  /** Filter controls, each an `sm` `Select` with an `emptyOption`. */
  children?: ReactNode
  /** The only input that shows or hides the clear button. */
  isFiltered: boolean
  onClear: () => void
  resultCount?: FilterResultCount
  /**
   * Where the filters sit: omitted, in the row at every width; `'narrow'`,
   * behind one control below a `36rem` bar; `'always'`, behind it at every
   * width. The search, the clear control and the count stay in the row.
   */
  fold?: 'narrow' | 'always'
  /** Omit for the generic English defaults; a key left out keeps its default. */
  messages?: FilterBarMessages
}

export function FilterBar({
  search,
  children,
  isFiltered,
  onClear,
  resultCount,
  fold,
  messages,
}: FilterBarProps) {
  const say = withDefaults(messages)
  const root = useRef<HTMLDivElement>(null)
  const clear = useRef<HTMLSpanElement>(null)
  const [narrow, setNarrow] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const folded = fold === 'always' || (fold === 'narrow' && narrow)

  // A layout effect, so the first paint already has the right arrangement. The
  // bar measures itself because it must know where to render the filters, which
  // a container query cannot tell it. A server renders the row.
  useLayoutEffect(() => {
    const node = root.current
    if (fold !== 'narrow' || node === null || typeof ResizeObserver === 'undefined') return
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    const measure = () => {
      const below = node.getBoundingClientRect().width < FOLD_BELOW_REM * rem
      setNarrow(below)
      // The panel's open state belongs to the folded arrangement. Widening
      // unmounts the panel, and narrowing again must not show it open when
      // nobody pressed anything.
      if (!below) setPanelOpen(false)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [fold])

  // The spec's `agent` fence. The clear Button is the bar's own part, so it is withheld and
  // `clear` stands in its place. The search and the filters are the application's members, and
  // the fold control is a Button an agent presses to open the panel, as a person does.
  useAgentMember({
    member: 'FilterBar',
    element: () => root.current,
    state: () => ({
      filtered: isFiltered,
      folded,
      'result-count': resultCount === undefined ? '' : say.resultCount(resultCount),
    }),
    actions: {
      clear: () => {
        if (!isFiltered) throw new Error('Nothing is filtered, so there is nothing to clear.')
        onClear()
      },
    },
    withholds: () => clear.current,
  })

  return (
    <div
      ref={root}
      className={styles.bar}
      data-filtered={isFiltered ? '' : undefined}
      data-folded={folded ? '' : undefined}
      {...memberAttr('FilterBar')}
    >
      <Inline gap={3} align="center" wrap>
        {search === undefined ? null : <span className={styles.search}>{search}</span>}
        {folded ? (
          // One control for every filter. The clear control beside it says that
          // something is filtered.
          <span className={styles.fold}>
            <Popover
              label={say.filters}
              presentation="sheet"
              open={panelOpen}
              onOpenChange={setPanelOpen}
              trigger={
                <Button
                  variant="outline"
                  tone="neutral"
                  size="sm"
                  icon="filter"
                  label={say.filters}
                />
              }
            >
              <div className={styles.panel}>{children}</div>
            </Popover>
          </span>
        ) : fold === 'narrow' ? (
          // Wide enough for the row: the filters share it as compact fields, each
          // with a width of its own (the recipe's `.filters`).
          <div className={styles.filters}>{children}</div>
        ) : (
          children
        )}

        {/* Only while there is something to clear. A permanent clear button
            would suggest that filters are set when none are. */}
        {isFiltered ? (
          // Wrapped so the entrance animation targets this button and not every
          // button in the row, since a Select trigger is also a button.
          <span ref={clear} className={styles.clear}>
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              icon="clear"
              label={say.clear}
              onClick={onClear}
            />
          </span>
        ) : null}

        {resultCount === undefined ? null : (
          /*
           * Polite, and announced once per settled change: the live region
           * holds only the count, which changes only with the numbers.
           */
          <span className={styles.count} aria-live="polite">
            {say.resultCount(resultCount)}
          </span>
        )}
      </Inline>
    </div>
  )
}
