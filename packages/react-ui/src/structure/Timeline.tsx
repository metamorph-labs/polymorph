import { Icon, type IconRole, dataFlag, memberAttr } from '@polymorph/react'
import styles from '@polymorph/recipes/structure/timeline.module.css'
import { TimelineRoot, TimelineTitle } from './timeline-parts'

/**
 * A vertical sequence of dated events (`design/components/timeline.md`).
 *
 * Timeline shows *what already happened*; Stepper shows a flow still under way.
 * Nothing here is active or upcoming. An event is read, or it opens its own
 * detail: with `href` or `onSelect` its title is the link or the button, and
 * that element's target covers the row, as List.Item's does.
 *
 * The member has no client directive, so a Timeline of read events is a
 * server component: no hook, no handler, nothing that needs a browser. Only an
 * interactive event's title and the list around it are the client part
 * (`timeline-parts.tsx`): the title routes its click, and the list registers
 * with the agent registry. The rows stay this module's, so a server renders
 * them. A server component can pass events that carry an `href`; `onSelect`
 * and `onNavigate` are functions, which only a client component can pass.
 *
 * The title carries the meaning. A status-coloured dot is unreadable to many
 * readers, so the marker column is hidden from the accessibility tree and the
 * tone only emphasises words already on the page.
 */

export type TimelineTone = 'neutral' | 'accent' | 'info' | 'success' | 'warning' | 'danger'

export interface TimelineEvent {
  /** What happened, in the product's words; this carries the meaning, never the mark. */
  title: string
  /** Already formatted by the application; Timeline shows the time but does not format it. */
  time: string
  /** The body: a reply's first line, the reason for a change. */
  detail?: string
  /** A semantic icon role for the mark; when omitted, a plain dot is drawn. */
  icon?: IconRole
  /** Emphasis only; `neutral` is the default tone and sets no attribute. */
  tone?: TimelineTone
  /** The event opens its detail: the title is a link whose target covers the row. */
  href?: string
  /**
   * The event is picked. Without an `href` the title is a button whose target covers the
   * row. With one it is also called on every click of the link, one that opens a new tab
   * included, so a router uses the Timeline's `onNavigate` there.
   */
  onSelect?: () => void
  /**
   * The event whose detail is open. At most one per Timeline. It has no effect on an
   * event that is only read, which has no link or button to say it to a screen reader.
   */
  current?: boolean
}

export interface TimelineProps {
  /** Events in reading order; Timeline never sorts them. */
  events: TimelineEvent[]
  /** The list's accessible name, such as "Ticket history" rather than "Timeline". */
  label: string
  /**
   * The app's router, for every event with an `href`, as on Link (`link.md` §Routing): a
   * click that would navigate this tab calls it in place of the browser.
   */
  onNavigate?: (href: string) => void
}

/** Whether an event is a control: it opens its detail or is picked. */
const opens = (event: TimelineEvent): boolean =>
  event.href !== undefined || event.onSelect !== undefined

export function Timeline({ events, label, onNavigate }: TimelineProps) {
  // The empty case belongs to EmptyState and the page. An empty list that
  // announced itself would be making a decision that belongs to the page.
  if (events.length === 0) return null

  const rows = events.map((event, index) => {
    const interactive = opens(event)
    return (
      <li
        // Keyed by position, an event's only identity here. Rows hold no state,
        // so the key only saves React rebuilding nodes, and an append-only record
        // never reorders what it drew.
        key={index}
        className={styles.event}
        // Rest state is the absence of the attribute: neutral sets nothing.
        data-tone={event.tone === undefined || event.tone === 'neutral' ? undefined : event.tone}
        {...dataFlag('interactive', interactive)}
        // Only with the link or the button that carries `aria-current`: the fill
        // must not say to the eye what nothing says to a screen reader.
        {...dataFlag('current', event.current === true && interactive)}
      >
        {/* The whole column is decorative. CSS draws the rule on this element,
            so it fills the remaining height and reaches the next mark whatever
            the text height beside it. */}
        <span className={styles.marker} aria-hidden="true">
          <span className={styles.mark} data-mark={event.icon === undefined ? 'dot' : 'icon'}>
            {event.icon === undefined ? null : <Icon name={event.icon} size="sm" />}
          </span>
        </span>

        <span className={styles.copy}>
          {interactive ? (
            // The router is handed on as `navigate`, so this module attaches no handler.
            <TimelineTitle event={event} navigate={onNavigate} />
          ) : (
            <span className={styles.title}>{event.title}</span>
          )}
          {/* The time qualifies the title, so it comes directly after it. The
              detail comes last, so a reader scanning the column can skip it. */}
          <span className={styles.time}>{event.time}</span>
          {event.detail === undefined ? null : (
            <span className={styles.detail}>{event.detail}</span>
          )}
        </span>
      </li>
    )
  })

  if (events.some(opens)) return <TimelineRoot label={label}>{rows}</TimelineRoot>
  return (
    <ol className={styles.root} aria-label={label} {...memberAttr('Timeline')}>
      {rows}
    </ol>
  )
}
