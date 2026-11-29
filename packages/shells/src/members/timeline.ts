import {
  cond,
  describeMember,
  el,
  each,
  flag,
  identity,
  js,
  lit,
  member,
  run,
  text,
  when,
} from '../dsl'
import { NAVIGATES_HERE } from './link'

const noop = js('() => {}')

const HISTORY = [
  { title: 'Ticket opened', time: '3 days ago', icon: 'add', tone: 'info' },
  {
    title: 'Assigned to Ada Okonkwo',
    time: '2 days ago',
    detail: 'Moved out of the Platform queue.',
    icon: 'user',
  },
  {
    title: 'Escalated to urgent',
    time: '4 hours ago',
    detail: 'Second customer reported the same failure.',
    icon: 'warning',
    tone: 'danger',
  },
  { title: 'Replied to the customer', time: '20 minutes ago', icon: 'comment', tone: 'accent' },
]

/** The same events with no icon roles, for the plain-dot column. */
const DOTS = HISTORY.map(({ title, time }) => ({ title, time }))

const EVERY_TONE = ['neutral', 'accent', 'info', 'success', 'warning', 'danger'].map((tone) => ({
  title: `A ${tone} event`,
  time: 'just now',
  icon: 'tag',
  tone,
}))

/** The history with three events that open their detail, and the assignment read between them. */
const LINKED = HISTORY.map((event, at) =>
  at === 1 ? event : { ...event, href: `#event-${at + 1}` },
)

/** Three events that open their detail, the first of them open. */
const OPEN = HISTORY.slice(0, 3).map((event, at) => ({
  ...event,
  href: `#event-${at + 1}`,
  current: at === 0,
}))

/** Three events that are picked, the first of them current. */
const PICKED = HISTORY.slice(0, 3).map((event, at) => ({
  ...event,
  onSelect: noop,
  current: at === 0,
}))

/**
 * Timeline (`design/components/timeline.md`): a vertical sequence of dated
 * events, read in the order given. The title carries the meaning, so the
 * marker column is hidden from the accessibility tree and a tone only
 * emphasises words already on the page. An empty list renders nothing.
 *
 * An event with `href` or `onSelect` opens its detail or is picked: its title
 * is the link or the button, whose `::after` covers the event in the recipe,
 * as List.Item's does. A link's click that would navigate this tab goes to the
 * caller's `navigate` when it listens, and otherwise to the application's
 * navigation when one is given (`link.md` §Routing), as `AppShell.NavItem`'s
 * does.
 */
export default describeMember({
  member: 'Timeline',
  dir: 'structure',
  recipe: 'structure/timeline',
  types: {
    TimelineTone: "'neutral' | 'accent' | 'info' | 'success' | 'warning' | 'danger'",
    TimelineEvent:
      '{ title: string; time: string; detail?: string; icon?: IconRole; tone?: TimelineTone; href?: string; onSelect?: () => void; current?: boolean }',
  },
  derived: {
    // Whether an event is a control: it opens its detail or is picked.
    opens:
      '(entry: TimelineEvent): boolean => entry.href !== undefined || entry.onSelect !== undefined',
    navigatesHere: NAVIGATES_HERE,
    // The caller's `navigate` routes the click; without one, the application's navigation,
    // given once to the application provider, does (`appNavigation`), read when the click
    // comes; with neither, the browser follows the link.
    route:
      "(click: MouseEvent, href: string | undefined): void => { if (href === undefined || !navigatesHere(click)) return; if (listening.navigate) { click.preventDefault(); emit('navigate', href); return } if (appNavigation() === undefined) return; click.preventDefault(); appNavigation()?.(href) }",
  },
  // The spec's `agent` fence. The list reads its choices from its own `<ol>` in the document, by
  // the class of the link or button that takes an event's press, with List's functions, and
  // `choose` presses that element. Its element is the list only while it holds a choice, so a
  // Timeline of read events is not listed.
  agent: {
    on: 'list',
    element: 'events.some(opens) ? list : null',
    state: {
      items: 'listItems(list, styles.primary)',
      current: 'currentListItem(list, styles.primary)',
    },
    actions: {
      choose: { argument: 'id', run: 'chooseListItem(list, styles.primary, value)' },
    },
  },
  template: cond('events.length > 0', [
    el(
      'ol',
      {
        ref: 'list',
        class: ['root'],
        attrs: { 'aria-label': 'label', ...identity('Timeline') },
      },
      [
        // Keyed by position, an event's only identity: an append-only record never reorders.
        each(
          'events',
          'entry',
          'at',
          [
            el(
              'li',
              {
                part: 'event',
                class: ['event'],
                attrs: {
                  // Neutral is the rest state and sets no attribute.
                  'data-tone':
                    "entry.tone === undefined || entry.tone === 'neutral' ? undefined : entry.tone",
                  // The same attribute names List.Item uses; `data-current` only on an event with
                  // the link or the button that carries `aria-current`.
                  'data-interactive': flag('opens(entry)'),
                  'data-current': flag('entry.current === true && opens(entry)'),
                },
              },
              [
                // Decorative: the recipe draws the rule on this column to reach the next mark.
                el(
                  'span',
                  { part: 'marker', class: ['marker'], attrs: { 'aria-hidden': lit('true') } },
                  [
                    el(
                      'span',
                      {
                        part: 'mark',
                        class: ['mark'],
                        attrs: { 'data-mark': "entry.icon === undefined ? 'dot' : 'icon'" },
                      },
                      [
                        cond('entry.icon !== undefined', [
                          member('Icon', { name: 'entry.icon', size: lit('sm') }),
                        ]),
                      ],
                    ),
                  ],
                ),
                el('span', { part: 'copy', class: ['copy'] }, [
                  // The one element that takes the event's press, when it has one.
                  cond(
                    'entry.href !== undefined',
                    [
                      el(
                        'a',
                        {
                          part: 'link',
                          class: ['title', 'primary'],
                          attrs: {
                            href: 'entry.href',
                            'aria-current': when('entry.current === true', lit('page')),
                          },
                          on: { click: run('(entry.onSelect?.(), route($event, entry.href))') },
                        },
                        [text('entry.title')],
                      ),
                    ],
                    'entry.onSelect !== undefined',
                    [
                      el(
                        'button',
                        {
                          part: 'button',
                          class: ['title', 'primary'],
                          attrs: {
                            type: lit('button'),
                            'aria-current': when('entry.current === true', lit('true')),
                          },
                          on: { click: run('entry.onSelect?.()') },
                        },
                        [text('entry.title')],
                      ),
                    ],
                    [el('span', { part: 'title', class: ['title'] }, [text('entry.title')])],
                  ),
                  // The time qualifies the title, so it follows it; the detail comes last.
                  el('span', { part: 'time', class: ['time'] }, [text('entry.time')]),
                  cond('entry.detail !== undefined', [
                    el('span', { part: 'detail', class: ['detail'] }, [text('entry.detail')]),
                  ]),
                ]),
              ],
            ),
          ],
          'at',
        ),
      ],
    ),
  ]),
  states: [
    {
      name: 'a history — mixed marks and tones',
      props: { events: HISTORY, label: 'Ticket history' },
      expect: { 'aria-label': 'Ticket history' },
    },
    { name: 'dots only — no role on any event', props: { events: DOTS, label: 'Ticket history' } },
    {
      name: 'every tone',
      props: { events: EVERY_TONE, label: 'Every tone' },
      expect: { 'aria-label': 'Every tone' },
    },
    {
      name: 'detail — with and without',
      props: { events: HISTORY.slice(1, 3), label: 'Ticket history' },
    },
    {
      name: 'one event — nothing to join it to',
      props: { events: HISTORY.slice(0, 1), label: 'Ticket history' },
    },
    {
      name: 'empty — the page tells that story, not the list',
      props: { events: [], label: 'Ticket history' },
      rendersNothing: true,
    },
    {
      name: 'events that open their detail — a read event between them',
      props: { events: LINKED, label: 'Ticket history' },
    },
    {
      name: 'the event whose detail is open is current',
      props: { events: OPEN, label: 'Ticket history' },
    },
    {
      name: 'events that are picked — the first is current',
      props: { events: PICKED, label: 'Ticket history' },
    },
  ],
})
