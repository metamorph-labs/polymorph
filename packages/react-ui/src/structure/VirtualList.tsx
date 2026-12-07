'use client'

import { memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import {
  chooseVirtualRow,
  dataFlag,
  firstVirtualRange,
  memberAttr,
  readVirtualList,
  updateVirtualWindow,
  useAgentMember,
  virtualListChoices,
  virtualListRecords,
  virtualRows,
  virtualWindow,
  type VirtualRange,
} from '@polymorph/react'
import styles from '@polymorph/recipes/structure/virtual-list.module.css'

import { routeClick } from '../controls/navigate'
import { EmptyState, type EmptyStateProps } from './EmptyState'
import { Skeleton } from './Skeleton'

/**
 * A long list of items of one kind that draws only the rows in view
 * (`design/components/virtual-list.md`). An inbox, an activity feed, a log of
 * records and search results that keep loading are such lists.
 *
 * It is not List, which draws every item it is given and takes its items as
 * children. A VirtualList takes its items as data, owns its scroll region, and
 * draws the rows in view and a few past each edge, by the engine's
 * `virtualWindow`. A row reads as a List item: the same fields, the same
 * recipe and the same press. It is not DataTable, which compares fields in
 * columns and pages its rows.
 */

/** One row: a List item's fields, as data. */
export interface VirtualListItem {
  /** Unique in the list and the same on every render: the row's key, and what `onSelect` reports. */
  id: string
  /** The row's name, and the accessible name of its link or button. */
  title: string
  /** One supporting line under the title, two lines at most on the web. */
  description?: string
  /** A short trailing fact the application has already formatted: a time, a count. */
  meta?: string
  /** The row navigates: the title is a link whose target covers the row. */
  href?: string
  /** The row whose page or detail is open. At most one per list. */
  current?: boolean
}

/**
 * The words the member writes itself, localized by passing them (WCAG 3.1.2).
 */
export interface VirtualListMessages {
  /** What the list says while more rows are loading. */
  loading: string
}

const DEFAULT_MESSAGES: VirtualListMessages = { loading: 'Loading' }

export interface VirtualListProps {
  /** Names the list for a reader: "Inbox", not "List". */
  label: string
  /** The rows, in order. The list draws the ones in view. */
  items: VirtualListItem[]
  /**
   * A row is picked: called with its id. Every row without an `href` is then a
   * button, and a row with one also calls it on every click of its link.
   */
  onSelect?: (id: string) => void
  /** The app's router, for the rows with an `href` (`link.md` §Routing). */
  onNavigate?: (href: string) => void
  /** One mark before a row's text, such as an Avatar or an Icon. Not a control. */
  leading?: (item: VirtualListItem) => ReactNode
  /** There are more rows than `items` holds. */
  hasMore?: boolean
  /** More rows are loading: placeholder rows follow the last row. With no rows, they are the list. */
  loading?: boolean
  /** Asks for more rows, once the last row is drawn, while `hasMore` and not `loading`. */
  onLoadMore?: () => void
  /** What the list shows with no rows and nothing loading; `null` where the page owns the empty case. */
  emptyState: EmptyStateProps | null
  /** Omit for the generic English default; localized hosts pass their own. */
  messages?: VirtualListMessages
}

interface RowProps {
  item: VirtualListItem
  index: number
  size: number
  picks: boolean
  onSelect: ((id: string) => void) | undefined
  onNavigate: ((href: string) => void) | undefined
  leading: ((item: VirtualListItem) => ReactNode) | undefined
}

/**
 * One row, as `List.Item` draws one. It is memoised, so a scroll that moves
 * the range renders only the rows that arrive, and a row that stays is not
 * rendered again.
 */
const Row = memo(function Row({
  item,
  index,
  size,
  picks,
  onSelect,
  onNavigate,
  leading,
}: RowProps) {
  const { id, title, description, meta, href } = item
  const interactive = href !== undefined || picks
  const current = item.current === true && interactive

  // The title is the one element that takes the row's press. Its `::after`
  // covers the row, so the row is one tab stop with one name.
  const heading =
    href !== undefined ? (
      <a
        className={`${styles.title} ${styles.primary}`}
        href={href}
        aria-current={current ? 'page' : undefined}
        onClick={(event) => {
          onSelect?.(id)
          routeClick(href, onNavigate)(event)
        }}
      >
        {title}
      </a>
    ) : picks ? (
      <button
        type="button"
        className={`${styles.title} ${styles.primary}`}
        aria-current={current ? 'true' : undefined}
        onClick={() => onSelect?.(id)}
      >
        {title}
      </button>
    ) : (
      <span className={styles.title}>{title}</span>
    )

  return (
    <li
      className={styles.item}
      // The row's place among every row, drawn or not, which is also how the
      // window finds the row it places.
      aria-setsize={size}
      aria-posinset={index + 1}
      {...dataFlag('interactive', interactive)}
      {...dataFlag('current', current)}
    >
      {leading === undefined ? null : <span className={styles.leading}>{leading(item)}</span>}
      <span className={styles.text}>
        {heading}
        {description === undefined ? null : (
          <span className={styles.description}>{description}</span>
        )}
      </span>
      {meta === undefined ? null : (
        <span className={styles.end}>
          <span className={styles.meta}>{meta}</span>
        </span>
      )}
    </li>
  )
})

/** Three rows of placeholder lines, a title's and a description's, where rows are loading. */
function Placeholders() {
  return (
    <div className={styles.placeholders} aria-hidden="true">
      {[0, 1, 2].map((at) => (
        <div key={at} className={styles.placeholder}>
          <Skeleton textStep="sm" width="half" />
          <Skeleton textStep="xs" width="threeQuarters" />
        </div>
      ))}
    </div>
  )
}

export function VirtualList({
  label,
  items,
  onSelect,
  onNavigate,
  leading,
  hasMore = false,
  loading = false,
  onLoadMore,
  emptyState,
  messages = DEFAULT_MESSAGES,
}: VirtualListProps) {
  const viewport = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [range, setRange] = useState<VirtualRange>(() => firstVirtualRange(items.length))

  const empty = !loading && items.length === 0
  const drawsEmpty = empty && emptyState !== null

  // The list asks for more through the latest handler, while there is more and none is loading.
  const more = hasMore && !loading && onLoadMore !== undefined
  const ask = useRef(onLoadMore)
  const latest = useRef({ items, more })

  // The engine's window decides which rows are drawn and places them. It is
  // told of every change of the items before the browser paints, so a row
  // added above the view moves nothing in it.
  useLayoutEffect(() => {
    ask.current = onLoadMore
    latest.current = { items, more }
    updateVirtualWindow(list.current, { items, more })
  }, [items, more, onLoadMore])

  // It is attached whenever the region is drawn, with the latest items.
  useEffect(() => {
    if (drawsEmpty) return undefined
    return virtualWindow(
      viewport.current,
      list.current,
      { ...latest.current, onMore: () => ask.current?.() },
      setRange,
    )
  }, [drawsEmpty])

  const picks = onSelect !== undefined
  // An unknown total is `-1` (WAI-ARIA), while there is more to load.
  const size = hasMore ? -1 : items.length
  const rows = virtualRows(items, range)

  // The spec's `agent` fence. The items are data, so an agent reads rows that
  // are not drawn: a window of them from the first row in view. `read` scrolls
  // the list as a person does, so the window and the rows drawn follow, and
  // `choose` scrolls a row in and presses its link or button.
  useAgentMember({
    member: 'VirtualList',
    element: () => list.current,
    state: () => ({
      rows: virtualListRecords(items, range.position),
      items: virtualListChoices(items, range.position, picks),
      current: items.find((item) => item.current === true)?.id ?? null,
      position: range.position,
      count: items.length,
      more: hasMore,
      loading,
    }),
    actions: {
      read: {
        argument: 'number',
        run: (position) => readVirtualList(list.current, items.length, position),
      },
      choose: {
        argument: 'id',
        run: (id) => chooseVirtualRow(list.current, items, id, styles.primary),
      },
    },
  })

  return (
    <div
      className={styles.root}
      data-position={range.position}
      {...dataFlag('loading', loading)}
      {...dataFlag('empty', drawsEmpty)}
      {...memberAttr('VirtualList')}
    >
      {drawsEmpty ? (
        <EmptyState {...emptyState} />
      ) : (
        <div
          ref={viewport}
          className={styles.viewport}
          // ScrollArea's rule: a scroll region must be reachable by keyboard,
          // so while it scrolls it is a tab stop, a region named by the label.
          tabIndex={range.overflowing ? 0 : undefined}
          role={range.overflowing ? 'region' : undefined}
          aria-label={range.overflowing ? label : undefined}
        >
          {/* The role is written because a browser drops a list's semantics
              when its markers are removed. */}
          <ul
            ref={list}
            className={styles.rows}
            role="list"
            aria-label={label}
            aria-busy={loading ? true : undefined}
          >
            {rows.map(({ item, index }) => (
              <Row
                key={item.id}
                item={item}
                index={index}
                size={size}
                picks={picks}
                onSelect={onSelect}
                onNavigate={onNavigate}
                leading={leading}
              />
            ))}
          </ul>
          {loading ? <Placeholders /> : null}
          {/* Always in the tree, so it announces when loading starts. */}
          <span className={styles.status} role="status">
            {loading ? messages.loading : ''}
          </span>
        </div>
      )}
    </div>
  )
}
