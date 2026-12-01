'use client'

import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from 'react'

import { memberAttr } from '@polymorph/react'
import { Inline } from '../layout/Inline'
import { EmptyState, type EmptyStateProps } from '../structure/EmptyState'
import { PageHeader } from '../structure/PageHeader'
import { withRefresh } from '../structure/page-header-parts'
import styles from '@polymorph/recipes/archetypes/search-page.module.css'

/**
 * The page for a query and its results (`design/archetypes/search-page.md`).
 *
 * Its subject is a query: the field, the filters under it, and what the query
 * found. It is not ListPage, whose subject is a set of records in one panelled
 * table and whose filters narrow what is already listed. It draws nothing
 * below the field until it is asked, and its results are groups of different
 * kinds that flow down the page.
 *
 * `emptyState` is required, as ListPage's is, so the page cannot be built
 * without deciding what it says when a query finds nothing.
 *
 * It owns the `--pm-page-*` scope, declared on its root (red rule 6).
 */

export interface SearchPageProps {
  title: string
  description?: string
  /** Vocabulary controls, including the page's one primary action. */
  actions?: ReactNode
  /** The way back's name, handed to the PageHeader, which draws it with `onBack`. */
  backLabel?: string
  /** Returns to where the page was reached from, drawn with `backLabel`. */
  onBack?: () => void
  /** The query field: a SearchInput, or a FormField with an Input whose `trailing` is a submit Button. */
  search: ReactNode
  /**
   * The search landmark's name. A shell often has a search of its own, and
   * two landmarks of one kind are told apart only by their names.
   */
  searchLabel: string
  /**
   * Makes the landmark a real `<form>`, so Enter in the field submits. Without
   * it the application searches as the reader types.
   */
  onSubmit?: () => void
  /** A FilterBar, or `sm` controls, under the field. */
  filters?: ReactNode
  /** The query found nothing: the results region holds the empty state. */
  empty?: boolean
  /** The empty state, required so the page always says what it shows when a query finds nothing. */
  emptyState: EmptyStateProps
  /** A search is running: the results region is busy, and the last results stay in it. */
  pending?: boolean
  /** Groups of results, each a Heading, a List and a CursorPagination. None before a query. */
  children?: ReactNode
  /**
   * Keeps the search landmark, the field with its filters, in view while the results scroll
   * under it. Default `false`: the landmark scrolls with the page.
   */
  stickySearch?: boolean
  /**
   * Loads the results, running the query again again (`design/archetypes/list-page.md`, Refreshing). With it the
   * page draws its Refresh control at the end of the header's actions.
   */
  onRefresh?: () => void
  /** A refresh is running: the Refresh control is busy, and the page keeps what it draws. */
  refreshing?: boolean
  /** The Refresh control's name. Default `'Refresh'`. */
  refreshLabel?: string
}

export function SearchPage({
  title,
  description,
  actions,
  backLabel,
  onBack,
  search,
  searchLabel,
  onSubmit,
  filters,
  empty = false,
  emptyState,
  pending = false,
  children,
  stickySearch = false,
  onRefresh,
  refreshing = false,
  refreshLabel = 'Refresh',
}: SearchPageProps) {
  // The block's height, which the results' scroll margin reads, so a result
  // focused from above is scrolled into view below the block that stays in
  // view, not under it. Data, not a decision: it is measured.
  const searchRef = useRef<HTMLElement | null>(null)
  const [block, setBlock] = useState(0)
  // The landmark is a form or a div, so the measured element changes with it.
  const submits = onSubmit !== undefined
  useLayoutEffect(() => {
    const element = searchRef.current
    if (!stickySearch || element === null) return
    const measure = () => setBlock(element.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [stickySearch, submits])

  // The page owns the submit, so the browser never navigates. `noValidate`
  // below leaves an empty query to the application, which draws its own
  // message where it wants one.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit?.()
  }

  const query = (
    <>
      {search}
      {filters === undefined ? null : (
        <Inline gap={3} wrap>
          {filters}
        </Inline>
      )}
    </>
  )

  return (
    <div
      className={styles.page}
      data-empty={empty ? '' : undefined}
      data-pending={pending ? '' : undefined}
      data-sticky-search={stickySearch ? '' : undefined}
      // The measured block, which the recipe's scroll margin reads.
      style={
        stickySearch ? ({ '--pm-page-search-block': `${block}px` } as CSSProperties) : undefined
      }
      {...memberAttr('SearchPage')}
    >
      <PageHeader
        title={title}
        backLabel={backLabel}
        onBack={onBack}
        description={description}
        actions={withRefresh(actions, onRefresh, refreshing, refreshLabel)}
      />

      {/* The same landmark either way. Only a page that submits is a form,
          because a form without a submit would still navigate on Enter. */}
      {onSubmit === undefined ? (
        <div
          ref={(node) => {
            searchRef.current = node
          }}
          role="search"
          aria-label={searchLabel}
          className={styles.search}
          data-search-page-part="search"
        >
          {query}
        </div>
      ) : (
        <form
          ref={(node) => {
            searchRef.current = node
          }}
          role="search"
          aria-label={searchLabel}
          className={styles.search}
          data-search-page-part="search"
          onSubmit={submit}
          noValidate
        >
          {query}
        </form>
      )}

      {/* The swap moves no focus and plays no motion: the reader's place is
          the field, and a page that searches as the reader types would
          animate on every keystroke. */}
      <div
        className={styles.results}
        aria-busy={pending ? true : undefined}
        data-search-page-part="results"
      >
        {empty ? <EmptyState {...emptyState} /> : children}
      </div>
    </div>
  )
}
