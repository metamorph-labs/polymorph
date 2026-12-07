'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import {
  agentPress,
  focusAfterListRemoval,
  Icon,
  memberAttr,
  useAgentMember,
  type IconRole,
  type PressedRemoval,
} from '@polymorph/react'
import styles from '@polymorph/recipes/overlays/notification-center.module.css'
import { Button } from '../controls/Button'
import { Avatar } from '../structure/Avatar'
import { Badge } from '../structure/Badge'
import { EmptyState } from '../structure/EmptyState'
import { Heading } from '../structure/Heading'
import { List } from '../structure/List'
import { Skeleton } from '../structure/Skeleton'
import { Popover, PopoverPanelMember } from './Popover'

/**
 * The bell in a product's top bar, which lists its notifications
 * (`design/components/notification-center.md`). It is an icon-only Button that says how many
 * notifications are unread and opens a panel listing the notifications the product keeps.
 *
 * It is not Toast. A toast reports the outcome of the person's own action and leaves by itself;
 * a notification reports something that happened elsewhere and stays until it is read. The
 * panel is Popover's and its rows are List's, so the surface, the focus contract and the row's
 * single press come from those members.
 */

/** Who a notification is from: Avatar's name and picture. */
export interface NotificationAvatar {
  /** The person or workspace; Avatar's initials and accessible name. */
  name: string
  /** Their picture. */
  src?: string
}

/** One notification, as plain data with a stable id. */
export interface NotificationItem {
  /** Unique in the list; `onRead` and `onSelect` report it. */
  id: string
  /** What happened: "Ada mentioned you in Billing". */
  title: string
  /** One supporting line under the title. */
  description?: string
  /** When it happened, already formatted by the app (`relativeTimePhrase`), as List's meta is. */
  time?: string
  /** The person has read it. */
  read: boolean
  /** Who it is from; drawn in place of `icon` when both are given. */
  avatar?: NotificationAvatar
  /** What it is about, for a notification from the product itself. */
  icon?: IconRole
  /** Where it opens: the row is a link. */
  href?: string
}

/**
 * Every word the member writes, localized by passing them. Pass all keys or none, so one panel
 * never mixes two languages.
 */
export interface NotificationCenterMessages {
  /** The trigger's name while something is unread, and what a rise announces: "Notifications, 3 unread". */
  unread: (label: string, count: number) => string
  /** The unread dot's words, read in each unread row. */
  unreadMark: string
  /** A row's control that marks it read. */
  markRead: string
  /** The header's command that marks every notification read. */
  markAllRead: string
  /** The empty panel's title. */
  empty: string
  /** What the panel says while its first window loads. */
  loading: string
  /** The command under the list that asks for the next window. */
  more: string
}

const DEFAULT_MESSAGES: NotificationCenterMessages = {
  unread: (label, count) => `${label}, ${count} unread`,
  unreadMark: 'Unread',
  markRead: 'Mark as read',
  markAllRead: 'Mark all as read',
  empty: 'No notifications',
  loading: 'Loading notifications',
  more: 'Load more',
}

export interface NotificationCenterProps {
  /** Names the trigger, the panel, its heading and its list: "Notifications". */
  label: string
  /** The notifications, newest first, as the product loaded them. */
  items: NotificationItem[]
  /**
   * The unread count the product knows, when it is more than it has loaded. Without it the
   * count is the number of items that are not `read`.
   */
  unreadCount?: number
  /** A person marks one read: each unread row offers the control. */
  onRead?: (id: string) => void
  /** A person marks every one read: the header offers the command while something is unread. */
  onReadAll?: () => void
  /** A person opens one. A row without `href` is a button when this is given. */
  onSelect?: (id: string) => void
  /** The app's router, for a row with `href` (`link.md` §Routing). */
  onNavigate?: (href: string) => void
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** A window is loading: the first one, or the next one under the list. */
  loading?: boolean
  /** The product has more notifications than `items` holds. */
  hasMore?: boolean
  /** A person asks for the next window, which the app appends to `items`. */
  onLoadMore?: () => void
  /** Every word the member writes, all keys or none. */
  messages?: NotificationCenterMessages
}

/** A row's title: the link or the button List draws in the row's text column. */
const TITLE = ':scope > span > a, :scope > span > button'

/** A row's read control: the Button in the row's trailing box. */
const READ = ':scope > span > span button'

/** The three rows that hold the list's place while its first window loads. */
const PLACEHOLDER_ROWS = [0, 1, 2]

export function NotificationCenter({
  label,
  items,
  unreadCount,
  onRead,
  onReadAll,
  onSelect,
  onNavigate,
  open,
  defaultOpen,
  onOpenChange,
  loading = false,
  hasMore = false,
  onLoadMore,
  messages = DEFAULT_MESSAGES,
}: NotificationCenterProps) {
  const [own, setOwn] = useState(defaultOpen ?? false)
  const current = open ?? own
  const setOpen = (next: boolean) => {
    setOwn(next)
    onOpenChange?.(next)
  }

  const unread = items.filter((item) => !item.read)
  const count = unreadCount ?? unread.length
  const readAllShown = onReadAll !== undefined && count > 0
  const moreShown = hasMore && items.length > 0

  const rootRef = useRef<HTMLSpanElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  // The Popover is this member's part: it registers nothing, and hands its panel back.
  const panelRef = useRef<HTMLElement | null>(null)
  const holdPanel = useCallback((panel: HTMLElement | null) => {
    panelRef.current = panel
  }, [])

  /** The row of the notification with this id, by its place in `items`. */
  const rowOf = (id: string | undefined): Element | undefined => {
    const list = bodyRef.current?.querySelector(':scope > ul')
    const at = items.findIndex((item) => item.id === id)
    return at < 0 ? undefined : list?.children[at]
  }
  const titleOf = (row: Element | undefined): HTMLElement | null =>
    row?.querySelector<HTMLElement>(TITLE) ?? null

  /*
   * Focus after a row is read (`focusAfterListRemoval`). The app marks it read in its own time,
   * so the pressed control is remembered by its notification's id and its place among the unread
   * ones. Once the row is read, focus moves to the read control of the unread row in its place,
   * else of the one before it, else to the row's own title, else to the panel.
   */
  const pressed = useRef<PressedRemoval | null>(null)
  const unreadIds = unread.map((item) => item.id)
  useLayoutEffect(() => {
    const removal = pressed.current
    pressed.current = focusAfterListRemoval(
      removal,
      unreadIds,
      (at) => rowOf(unreadIds[at])?.querySelector<HTMLElement>(READ),
      titleOf(rowOf(removal?.id)) ?? panelRef.current,
    )
  })

  /*
   * The read-all command and the more command leave the panel once nothing is unread and once
   * nothing is left to load. Focus that was on one then goes to a row's title: the first row's
   * for read-all, the first new row's for more, else the panel.
   */
  const handOn = useRef<{ command: 'all' | 'more'; at: number } | null>(null)
  useLayoutEffect(() => {
    const held = handOn.current
    if (held === null) return
    const shown = held.command === 'all' ? readAllShown : moreShown
    if (shown && current) return
    handOn.current = null
    const active = document.activeElement
    if (!current || (active !== null && active !== document.body)) return
    const rows = bodyRef.current?.querySelector(':scope > ul')?.children
    const row = rows?.[Math.min(held.at, rows.length - 1)]
    ;(titleOf(row) ?? panelRef.current)?.focus()
  })

  /*
   * A new arrival is announced politely, and focus stays where it is. A rise that arrives as a
   * load ends is the window the person asked for. A fall empties the region, so the same
   * sentence said again later is a change the region announces.
   */
  const [said, setSaid] = useState('')
  const seen = useRef({ count, loading })
  useEffect(() => {
    const before = seen.current
    seen.current = { count, loading }
    if (count > before.count && !before.loading) setSaid(messages.unread(label, count))
    else if (count < before.count) setSaid('')
  }, [count, loading, label, messages])

  function markRead(id: string): void {
    pressed.current = { id, at: unreadIds.indexOf(id) }
    onRead?.(id)
  }

  function choose(id: string): void {
    onSelect?.(id)
    setOpen(false)
  }

  // The spec's `agent` fence. The trigger, the panel's Buttons, its List and the Popover are this
  // member's parts: the member withholds them and is listed in their place. Reading calls the
  // handlers a person's controls call, and is refused where a person has no control for it.
  // `choose` presses the row's title, which exists only while the panel is open.
  useAgentMember({
    member: 'NotificationCenter',
    element: () => rootRef.current?.querySelector('button') ?? null,
    state: () => ({
      open: current,
      'unread-count': count,
      items: items.map((item) => ({
        id: item.id,
        label: item.title,
        ...(item.href === undefined && onSelect === undefined ? { disabled: true } : {}),
      })),
      unread: unread.map((item) => ({ id: item.id, label: item.title })),
    }),
    actions: {
      open: () => current || setOpen(true),
      close: () => current && setOpen(false),
      read: {
        argument: 'id',
        among: 'unread',
        run: (id) => {
          if (onRead === undefined)
            throw new Error('This notification center offers no read control.')
          onRead(id)
        },
      },
      'read-all': () => {
        if (onReadAll === undefined)
          throw new Error('This notification center offers no read-all command.')
        if (count === 0) throw new Error('No notification is unread.')
        onReadAll()
      },
      choose: {
        argument: 'id',
        among: 'items',
        run: (id) => {
          if (!current) throw new Error('The notifications are closed; open them first.')
          agentPress(titleOf(rowOf(id)))
        },
      },
    },
    withholds: () => [rootRef.current, panelRef.current],
  })

  const trigger = (
    <Button
      variant="ghost"
      tone="neutral"
      iconOnly
      icon="notification"
      label={label}
      count={{ value: count, label: messages.unread(label, count) }}
    />
  )

  return (
    <span ref={rootRef} className={styles.root} {...memberAttr('NotificationCenter')}>
      <PopoverPanelMember panel={holdPanel}>
        <Popover label={label} trigger={trigger} align="end" open={current} onOpenChange={setOpen}>
          <div className={styles.content}>
            <div className={styles.header}>
              <Heading level={2} size="md">
                {label}
              </Heading>
              {readAllShown ? (
                <Button
                  variant="ghost"
                  size="sm"
                  label={messages.markAllRead}
                  onClick={() => {
                    handOn.current = { command: 'all', at: 0 }
                    onReadAll()
                  }}
                />
              ) : null}
            </div>
            <div ref={bodyRef} className={styles.body} aria-busy={loading || undefined}>
              {items.length > 0 ? (
                <List label={label}>
                  {items.map((item) => (
                    <List.Item
                      key={item.id}
                      title={item.title}
                      description={item.description}
                      meta={item.time}
                      href={item.href}
                      onNavigate={onNavigate}
                      onSelect={
                        item.href !== undefined || onSelect !== undefined
                          ? () => choose(item.id)
                          : undefined
                      }
                      leading={<Mark item={item} words={messages.unreadMark} />}
                      trailing={
                        onRead === undefined ? undefined : item.read ? (
                          <span className={styles.readSpace} />
                        ) : (
                          <Button
                            variant="ghost"
                            tone="neutral"
                            size="sm"
                            iconOnly
                            icon="confirm"
                            label={messages.markRead}
                            onClick={() => markRead(item.id)}
                          />
                        )
                      }
                    />
                  ))}
                </List>
              ) : loading ? (
                // A labelled status, as a labelled Skeleton is: the rows hold the list's place.
                <div className={styles.placeholder} role="status" aria-label={messages.loading}>
                  {PLACEHOLDER_ROWS.map((row) => (
                    <div key={row} className={styles.placeholderRow}>
                      <Skeleton shape="circle" size={7} />
                      <div className={styles.placeholderText}>
                        <Skeleton textStep="sm" />
                        <Skeleton textStep="xs" width="twoThirds" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon="notification" headingLevel={3} title={messages.empty} />
              )}
              {moreShown ? (
                <div className={styles.more}>
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    label={messages.more}
                    loading={loading}
                    onClick={() => {
                      handOn.current = { command: 'more', at: items.length }
                      onLoadMore?.()
                    }}
                  />
                </div>
              ) : null}
            </div>
          </div>
        </Popover>
      </PopoverPanelMember>
      <span className={styles.status} role="status">
        {said}
      </span>
    </span>
  )
}

/**
 * A row's leading mark: the unread dot, or its empty slot on a read row so every row's avatar
 * stands in one column, then the avatar or the icon well.
 */
function Mark({ item, words }: { item: NotificationItem; words: string }) {
  return (
    <span className={styles.mark}>
      <span className={styles.dot}>
        {item.read ? null : (
          <Badge dot tone="accent">
            {words}
          </Badge>
        )}
      </span>
      {item.avatar !== undefined ? (
        <Avatar name={item.avatar.name} src={item.avatar.src} />
      ) : item.icon !== undefined ? (
        <span className={styles.well}>
          <Icon name={item.icon} size="md" />
        </span>
      ) : null}
    </span>
  )
}
