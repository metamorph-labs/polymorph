'use client'

import { useEffect, useRef, type ReactNode } from 'react'

import {
  attachSwipeActions,
  chooseListItem,
  currentListItem,
  dataFlag,
  Icon,
  listActionMenus,
  listActions,
  listItems,
  memberAttr,
  runListAction,
  swipeTrayActions,
  useAgentMember,
  type IconRole,
} from '@polymorph/react'
import { Button } from '../controls/Button'
import { routeClick } from '../controls/navigate'
import { Menu } from '../overlays/Menu'
import styles from '@polymorph/recipes/structure/list.module.css'

/**
 * List's root and its item. Both need a browser's React: the root registers
 * with the agent registry, and the item routes a link's click. `List.tsx` is
 * the member: it attaches the parts to the root in a module a server can
 * evaluate.
 */

export interface ListProps {
  /** Names the list for a reader: "Notifications", not "List". */
  label: string
  /** `List.Item`s. */
  children?: ReactNode
}

export function ListRoot({ label, children }: ListProps) {
  // The spec's `agent` fence. The items are the application's children, so the
  // list reads them from its own `<ul>` in the document, by the class of the
  // link or button that takes an item's press, and `choose` presses that
  // element, so `onSelect`, `onNavigate` or the browser takes it as a person's
  // press. Each item's actions are the ones it handed the engine's swipe, and
  // `run` calls one's own `onSelect`. The menu each row draws for its actions
  // offers the same actions, so the list withholds it.
  const list = useRef<HTMLUListElement>(null)
  useAgentMember({
    member: 'List',
    element: () => list.current,
    state: () => ({
      items: listItems(list.current, styles.primary),
      actions: listActions(list.current),
      current: currentListItem(list.current, styles.primary),
    }),
    actions: {
      choose: {
        argument: 'id',
        among: 'items',
        run: (id) => chooseListItem(list.current, styles.primary, id),
      },
      run: { argument: 'id', among: 'actions', run: (id) => runListAction(list.current, id) },
    },
    withholds: () => listActionMenus(list.current),
  })

  return (
    // The role is written because a browser drops a list's semantics when its
    // markers are removed, and this list draws none.
    <ul ref={list} className={styles.list} role="list" aria-label={label} {...memberAttr('List')}>
      {children}
    </ul>
  )
}

/**
 * One action on a row: Toolbar's command without `pressed`, and Menu's command entry with an
 * `id`, so one list serves a List.Item, a Toolbar and a Menu.
 */
export interface ListItemAction {
  /** Stable across renders; an agent runs an action by it. */
  id: string
  /** The words of its menu entry and of its button in the swipe. */
  label: string
  /** Drawn in the menu entry, and above the label in the swipe. */
  icon?: IconRole
  /** `danger` for an action that destroys something. */
  tone?: 'neutral' | 'danger'
  /** Listed in the menu, disabled, and left out of the swipe. */
  disabled?: boolean
  onSelect: () => void
}

const defaultActionsLabel = (title: string) => `More actions for ${title}`

export interface ListItemProps {
  /** The item's name, and the accessible name of its link or button. */
  title: string
  /** One supporting line under the title. It wraps and is never clipped. */
  description?: string
  /** A short trailing fact the application has already formatted: a time, a count. */
  meta?: string
  /** The item navigates: the title is a link whose target covers the row. */
  href?: string
  /**
   * The app's router, on an item with an `href`, as on Link (`link.md` §Routing): a click
   * that would navigate this tab calls it in place of the browser.
   */
  onNavigate?: (href: string) => void
  /**
   * The item is picked. Without an `href` the title is a button whose target covers the
   * row. With one it is also called on every click of the link, one that opens a new tab
   * included, so a router uses `onNavigate` there.
   */
  onSelect?: () => void
  /**
   * The item whose page or detail is open. At most one per list. It has no effect on
   * an item that is only read, which has no link or button to say it to a screen reader.
   */
  current?: boolean
  /** One mark before the text: an Avatar, an Icon or an Image. Not a control. */
  leading?: ReactNode
  /**
   * One governed member after the text: a Badge, a Button, a Menu or a Switch. A control
   * takes its own press. A press on anything else in it is a press on the row.
   */
  trailing?: ReactNode
  /**
   * The actions at the row's start edge. A swipe toward the row's end shows them on a touch
   * screen, and the row's menu lists them.
   */
  leadingActions?: ListItemAction[]
  /**
   * The actions at the row's end edge. A swipe toward the row's start shows them on a touch
   * screen, and the row's menu lists them after the leading ones.
   */
  trailingActions?: ListItemAction[]
  /**
   * The accessible name of the control that opens the row's menu of actions, from the row's
   * title.
   */
  actionsLabel?: (title: string) => string
}

/** One edge's tray: the buttons a swipe shows there, hidden from the accessibility tree. */
function Tray({ edge, actions }: { edge: 'leading' | 'trailing'; actions: ListItemAction[] }) {
  if (actions.length === 0) return null
  return (
    // Hidden from assistive technology and never a tab stop: the row's menu offers every
    // action by name (`list.md`, Actions on a row).
    <span className={styles.tray} data-swipe-tray={edge} aria-hidden="true">
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          tabIndex={-1}
          className={styles.action}
          data-tone={action.tone ?? 'neutral'}
          onClick={action.onSelect}
        >
          {action.icon === undefined ? null : <Icon name={action.icon} size="md" />}
          <span>{action.label}</span>
        </button>
      ))}
    </span>
  )
}

export function ListItem({
  title,
  description,
  meta,
  href,
  onNavigate,
  onSelect,
  current = false,
  leading,
  trailing,
  leadingActions,
  trailingActions,
  actionsLabel = defaultActionsLabel,
}: ListItemProps) {
  const route = href === undefined ? undefined : routeClick(href, onNavigate)
  const interactive = href !== undefined || onSelect !== undefined
  const actions = [...(leadingActions ?? []), ...(trailingActions ?? [])]
  const hasActions = actions.length > 0

  // The engine's swipe reads the row's actions when it needs them, from the latest render.
  const row = useRef<HTMLLIElement>(null)
  const latest = useRef({ title, leadingActions, trailingActions })
  useEffect(() => {
    // Updated in an effect, not during render. The swipe and an agent read it after a commit.
    latest.current = { title, leadingActions, trailingActions }
  })
  useEffect(() => {
    if (!hasActions) return undefined
    return attachSwipeActions(row.current, {
      title: () => latest.current.title,
      leading: () => latest.current.leadingActions,
      trailing: () => latest.current.trailingActions,
    })
  }, [hasActions])

  // The title is the one element that takes the row's press. Its `::after`
  // covers the row, so the row is one tab stop with one name.
  const heading =
    href !== undefined ? (
      <a
        className={`${styles.title} ${styles.primary}`}
        href={href}
        aria-current={current ? 'page' : undefined}
        onClick={(event) => {
          onSelect?.()
          route?.(event)
        }}
      >
        {title}
      </a>
    ) : onSelect !== undefined ? (
      <button
        type="button"
        className={`${styles.title} ${styles.primary}`}
        aria-current={current ? 'true' : undefined}
        onClick={onSelect}
      >
        {title}
      </button>
    ) : (
      <span className={styles.title}>{title}</span>
    )

  return (
    <li
      ref={row}
      className={styles.item}
      {...dataFlag('interactive', interactive)}
      // Only with the link or the button that carries `aria-current`: the fill
      // must not say to the eye what nothing says to a screen reader.
      {...dataFlag('current', current && interactive)}
      {...dataFlag('actions', hasActions)}
    >
      {leading === undefined ? null : <span className={styles.leading}>{leading}</span>}
      <span className={styles.text}>
        {heading}
        {description === undefined ? null : (
          <span className={styles.description}>{description}</span>
        )}
      </span>
      {/* One box for the meta, the trailing part and the menu of actions, so they wrap to the next line together. */}
      {meta === undefined && trailing === undefined && !hasActions ? null : (
        <span className={styles.end}>
          {meta === undefined ? null : <span className={styles.meta}>{meta}</span>}
          {/* After the title in the document, so it is drawn above the title's stretched target. */}
          {trailing === undefined ? null : <span className={styles.trailing}>{trailing}</span>}
          {hasActions ? (
            <span className={styles.more} data-list-part="more">
              <Menu
                align="end"
                items={actions}
                trigger={
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    iconOnly
                    icon="overflow"
                    label={actionsLabel(title)}
                  />
                }
              />
            </span>
          ) : null}
        </span>
      )}
      {/* After the content, so an open tray is drawn above the title's stretched target. */}
      {hasActions ? <Tray edge="leading" actions={swipeTrayActions(leadingActions)} /> : null}
      {hasActions ? <Tray edge="trailing" actions={swipeTrayActions(trailingActions)} /> : null}
    </li>
  )
}
