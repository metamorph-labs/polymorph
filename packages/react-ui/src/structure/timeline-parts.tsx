'use client'

import { useRef, type ReactNode } from 'react'

import {
  chooseListItem,
  currentListItem,
  listItems,
  memberAttr,
  useAgentMember,
} from '@polymorph/react'
import { routeClick } from '../controls/navigate'
import styles from '@polymorph/recipes/structure/timeline.module.css'
import type { TimelineEvent } from './Timeline'

/**
 * The parts of a Timeline with an event that opens its detail or is picked.
 * Both need a browser's React: the list registers with the agent registry, and
 * an event's link routes its click. `Timeline.tsx` is the member: it renders
 * the rows, and these only for such a Timeline, so a Timeline of read events
 * stays a server component.
 */

export function TimelineRoot({ label, children }: { label: string; children: ReactNode }) {
  // The spec's `agent` fence. The list reads its choices from its own `<ol>` in
  // the document, by the class of the link or button that takes an event's
  // press, with List's functions, and `choose` presses that element, so
  // `onSelect`, the routing seam or the browser takes it as a person's press.
  const list = useRef<HTMLOListElement>(null)
  useAgentMember({
    member: 'Timeline',
    element: () => list.current,
    state: () => ({
      items: listItems(list.current, styles.primary),
      current: currentListItem(list.current, styles.primary),
    }),
    actions: {
      choose: { argument: 'id', run: (id) => chooseListItem(list.current, styles.primary, id) },
    },
  })

  return (
    <ol ref={list} className={styles.root} aria-label={label} {...memberAttr('Timeline')}>
      {children}
    </ol>
  )
}

/**
 * The title of an interactive event: the one element that takes the row's
 * press. Its `::after` covers the row, so the event is one tab stop with one
 * name. `navigate` is the Timeline's `onNavigate`.
 */
export function TimelineTitle({
  event,
  navigate,
}: {
  event: TimelineEvent
  navigate: ((href: string) => void) | undefined
}) {
  const current = event.current === true
  if (event.href !== undefined) {
    const route = routeClick(event.href, navigate)
    return (
      <a
        className={`${styles.title} ${styles.primary}`}
        href={event.href}
        aria-current={current ? 'page' : undefined}
        onClick={(click) => {
          event.onSelect?.()
          route(click)
        }}
      >
        {event.title}
      </a>
    )
  }
  return (
    <button
      type="button"
      className={`${styles.title} ${styles.primary}`}
      aria-current={current ? 'true' : undefined}
      onClick={event.onSelect}
    >
      {event.title}
    </button>
  )
}
