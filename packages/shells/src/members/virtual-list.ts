import {
  cond,
  describeMember,
  each,
  el,
  flag,
  fx,
  identity,
  js,
  lit,
  member,
  render,
  renders,
  run,
  text,
  when,
  type Node,
} from '../dsl'
import { NAVIGATES_HERE, routeTo } from './link'

const SENDERS = ['Ada Okafor', 'Bao Tran', 'Carmen Ruiz', 'Dev Patel', 'Elif Sahin', 'Femi Adeyemi']

const SUBJECTS = [
  'Invoice 4821 is overdue',
  'Your export is ready to download',
  'Re: the quarterly review, with the numbers from finance and two questions about the forecast',
  'Shift swap for Saturday',
  'Welcome to the team',
  'Build 812 failed on main',
  'Contract renewal: three changes to the terms we agreed in March',
]

/**
 * An inbox of `count` messages, as React's fixture makes it: row `at` has a
 * sender, a subject and how long ago it arrived. The rows are made by a rule,
 * so ten thousand of them are one expression in every framework's fixture.
 */
const inbox = (count: number, extra = '') =>
  js(
    `Array.from({ length: ${count} }, (_, at) => ({ id: \`m\${at}\`, title: (${JSON.stringify(SENDERS)}[at % ${SENDERS.length}] ?? ''), description: ${JSON.stringify(SUBJECTS)}[at % ${SUBJECTS.length}] ?? '', meta: \`\${(at % 59) + 1}m\`${extra} }))`,
  )

/** Records of an audit log, which are only read. */
const AUDIT = js(
  `Array.from({ length: 500 }, (_, at) => ({ id: \`a\${at}\`, title: \`Role changed for \${${JSON.stringify(SENDERS)}[at % ${SENDERS.length}]}\`, description: at % 2 === 0 ? 'Member to owner, by an administrator' : 'Owner to member', meta: \`14:\${String(at % 60).padStart(2, '0')}\` }))`,
)

/** Rows whose heights differ: no description, one line, and a title that wraps. */
const UNEVEN = js(
  `Array.from({ length: 1000 }, (_, at) => ({ id: \`u\${at}\`, title: at % 5 === 0 ? \`export-2026-eu-west-1-production-customer-support-archive-part-\${at}-of-1000\` : \`Result \${at + 1}\`, ...(at % 3 === 0 ? {} : { description: ${JSON.stringify(SUBJECTS)}[at % ${SUBJECTS.length}] ?? '' }) }))`,
)

const noop = js('() => {}')

const avatar = renders(['item: { title: string }'], fx('Avatar', { name: js('item.title') }))

const EMPTY = { title: 'No messages', description: 'Messages you receive will appear here.' }

/** One row of placeholder lines, a title's and a description's. */
const placeholder: Node = el('div', { class: ['placeholder'] }, [
  member('Skeleton', { textStep: lit('sm'), width: lit('half') }),
  member('Skeleton', { textStep: lit('xs'), width: lit('threeQuarters') }),
])

/**
 * One row, as List's item draws one. Its place among every row is
 * `aria-posinset`, which the window also finds it by.
 */
const row: Node = el(
  'li',
  {
    part: 'row',
    class: ['item'],
    attrs: {
      'aria-setsize': 'size',
      'aria-posinset': 'row.index + 1',
      'data-interactive': flag('row.item.href !== undefined || picks'),
      'data-current': flag('row.item.current === true && (row.item.href !== undefined || picks)'),
    },
  },
  [
    cond('slots.leading', [el('span', { class: ['leading'] }, [render('leadingNode(row.item)')])]),
    el('span', { class: ['text'] }, [
      cond(
        'row.item.href !== undefined',
        [
          el(
            'a',
            {
              part: 'link',
              class: ['title', 'primary'],
              attrs: {
                href: 'row.item.href',
                'aria-current': when('row.item.current === true', lit('page')),
              },
              on: { click: run('follow($event, row.item.id, row.item.href)') },
            },
            [text('row.item.title')],
          ),
        ],
        'picks',
        [
          el(
            'button',
            {
              part: 'button',
              class: ['title', 'primary'],
              attrs: {
                type: lit('button'),
                'aria-current': when('row.item.current === true', lit('true')),
              },
              on: { click: run("emit('select', row.item.id)") },
            },
            [text('row.item.title')],
          ),
        ],
        [el('span', { class: ['title'] }, [text('row.item.title')])],
      ),
      cond('row.item.description !== undefined', [
        el('span', { class: ['description'] }, [text('row.item.description')]),
      ]),
    ]),
    cond('row.item.meta !== undefined', [
      el('span', { class: ['end'] }, [el('span', { class: ['meta'] }, [text('row.item.meta')])]),
    ]),
  ],
)

/**
 * VirtualList (`design/components/virtual-list.md`): a long list of items of
 * one kind that draws only the rows in view, with List's rows.
 *
 * The engine's `virtualWindow` decides the range of rows to draw, measures each
 * row once it is drawn and places it, and keeps the first row in view still
 * while rows above it change height. The member renders `virtualRows`, the
 * range and the row that holds focus, keyed by each item's id, so a row that
 * stays keeps its element. The window is attached whenever the region is
 * drawn, and told of every change of the items after the document updates.
 *
 * It asks for more once its last row is drawn, while `hasMore` and nothing is
 * loading, once for each length of `items`. With no rows and nothing loading it
 * draws its EmptyState, or the empty list where `emptyState` is `null`.
 */
export default describeMember({
  member: 'VirtualList',
  dir: 'structure',
  recipe: 'structure/virtual-list',
  types: {
    // One row: a List item's fields, as data.
    VirtualListItem: `{
      /** Unique in the list and the same on every render: the row's key, and what \`select\` reports. */
      id: string
      /** The row's name, and the accessible name of its link or button. */
      title: string
      /** One supporting line under the title, two lines at most. */
      description?: string
      /** A short trailing fact the application has already formatted: a time, a count. */
      meta?: string
      /** The row navigates: the title is a link whose target covers the row. */
      href?: string
      /** The row whose page or detail is open. At most one per list. */
      current?: boolean
    }`,
    // The words the member writes itself, localized by passing them.
    VirtualListMessages: `{
      /** What the list says while more rows are loading. */
      loading: string
    }`,
  },
  uses: ['EmptyStateProps'],
  defaults: {
    hasMore: 'false',
    loading: 'false',
    messages: "() => ({ loading: 'Loading' })",
  },
  state: { range: 'firstVirtualRange(items.length)' },
  derived: {
    drawsEmpty: '!loading && items.length === 0 && emptyState !== null',
    // The list asks for more while there is more, none is loading and the caller listens.
    more: 'hasMore === true && loading !== true && listening.loadMore === true',
    picks: 'listening.select === true',
    // An unknown total is `-1` (WAI-ARIA), while there is more to load.
    size: 'hasMore ? -1 : items.length',
    rows: 'virtualRows(items, range)',
    leadingNode: '(item: VirtualListItem) => slotNode(slots.leading, item)',
    navigatesHere: NAVIGATES_HERE,
    // A link's click reports the row, then routes as List's item does (`link.md` §Routing).
    follow: `(event: MouseEvent, id: string, href: string | undefined): void => { emit('select', id); if (href === undefined || !navigatesHere(event)) return; ${routeTo('href')} }`,
  },
  effects: [
    {
      // Attached whenever the region is drawn: at mount, and when the empty state gives way.
      watch: 'drawsEmpty',
      run: "drawsEmpty ? () => {} : virtualWindow(viewport, list, { items, more, onMore: () => emit('loadMore') }, (next) => { range = next })",
      release: 'ran()',
    },
    {
      watch: '[items, more]',
      mount: false,
      run: 'updateVirtualWindow(list, { items, more })',
    },
  ],
  // The spec's `agent` fence. The items are data, so an agent reads a window of rows from the
  // first row in view whether or not they are drawn; `read` scrolls the list as a person does,
  // and `choose` scrolls a row in and presses its link or button.
  agent: {
    on: 'list',
    state: {
      rows: 'virtualListRecords(items, range.position)',
      items: 'virtualListChoices(items, range.position, picks)',
      current: 'items.find((item) => item.current === true)?.id ?? null',
      position: 'range.position',
      count: 'items.length',
      more: 'hasMore',
      loading: 'loading',
    },
    actions: {
      read: { argument: 'number', run: 'readVirtualList(list, items.length, value)' },
      choose: { argument: 'id', run: 'chooseVirtualRow(list, items, value, styles.primary)' },
    },
  },
  template: el(
    'div',
    {
      part: 'root',
      class: ['root'],
      attrs: {
        'data-position': 'range.position',
        'data-loading': flag('loading'),
        'data-empty': flag('drawsEmpty'),
        ...identity('VirtualList'),
      },
    },
    [
      cond(
        'drawsEmpty',
        [
          // `drawsEmpty` holds only with an `emptyState`; the reads are optional because a
          // template's condition does not narrow the prop's type.
          member(
            'EmptyState',
            {
              icon: 'emptyState?.icon',
              title: "emptyState?.title ?? ''",
              headingLevel: 'emptyState?.headingLevel',
              description: 'emptyState?.description',
            },
            {
              slots: {
                action: [render('emptyState?.action')],
                secondaryAction: [render('emptyState?.secondaryAction')],
              },
              slotWhen: {
                action: 'emptyState?.action !== undefined',
                secondaryAction: 'emptyState?.secondaryAction !== undefined',
              },
            },
          ),
        ],
        [
          // ScrollArea's rule: a tab stop while it scrolls, a region named by the label.
          el(
            'div',
            {
              part: 'viewport',
              class: ['viewport'],
              ref: 'viewport',
              attrs: {
                tabindex: when('range.overflowing', lit('0')),
                role: when('range.overflowing', lit('region')),
                'aria-label': when('range.overflowing', 'label'),
              },
            },
            [
              // The role is written because a browser drops a list's semantics when its markers
              // are removed.
              el(
                'ul',
                {
                  part: 'list',
                  class: ['rows'],
                  ref: 'list',
                  attrs: {
                    role: lit('list'),
                    'aria-label': 'label',
                    'aria-busy': when('loading', 'true'),
                  },
                },
                [each('rows', 'row', 'row.item.id', [row])],
              ),
              cond('loading', [
                el('div', { class: ['placeholders'], attrs: { 'aria-hidden': lit('true') } }, [
                  placeholder,
                  placeholder,
                  placeholder,
                ]),
              ]),
              // Always in the document, so it announces when loading starts.
              el('span', { class: ['status'], attrs: { role: lit('status') } }, [
                cond('loading', [text('messages.loading')]),
              ]),
            ],
          ),
        ],
      ),
    ],
  ),
  states: [
    {
      name: 'an inbox — ten thousand rows that are picked, in a box',
      many: {
        within: { element: 'div', class: ['harness'] },
        each: [
          {
            props: {
              label: 'Inbox',
              items: inbox(10_000),
              onSelect: noop,
              leading: avatar,
              emptyState: EMPTY,
            },
          },
        ],
      },
    },
    {
      name: 'rows that navigate — the current one is marked',
      many: {
        within: { element: 'div', class: ['harness'] },
        each: [
          {
            props: {
              label: 'Messages',
              items: inbox(200, ', href: `#m${at}`, current: at === 0'),
              emptyState: EMPTY,
            },
          },
        ],
      },
    },
    {
      name: 'rows that are read — a log of records',
      many: {
        within: { element: 'div', class: ['harness'] },
        each: [{ props: { label: 'Audit log', items: AUDIT, emptyState: null } }],
      },
    },
    {
      name: 'rows of unequal height — measured as they are drawn',
      many: {
        within: { element: 'div', class: ['harness'] },
        each: [
          {
            props: {
              label: 'Search results',
              items: UNEVEN,
              onSelect: noop,
              emptyState: null,
            },
          },
        ],
      },
    },
    {
      name: 'loading more — placeholder rows after the last row',
      many: {
        within: { element: 'div', class: ['harness'] },
        each: [
          {
            props: {
              label: 'Inbox',
              items: inbox(6),
              onSelect: noop,
              hasMore: true,
              loading: true,
              onLoadMore: noop,
              emptyState: EMPTY,
            },
          },
        ],
      },
      expect: { 'data-loading': '', 'data-empty': null },
    },
    {
      name: 'loading — no rows yet',
      many: {
        within: { element: 'div', class: ['harness'] },
        each: [
          {
            props: { label: 'Inbox', items: [], hasMore: true, loading: true, emptyState: EMPTY },
          },
        ],
      },
      expect: { 'data-loading': '', 'data-empty': null },
    },
    {
      name: 'empty — nothing to show',
      many: {
        within: { element: 'div', class: ['harness'] },
        each: [{ props: { label: 'Inbox', items: [], emptyState: EMPTY } }],
      },
      expect: { 'data-empty': '', 'data-loading': null },
    },
    {
      name: 'narrow — a phone’s column',
      many: {
        within: { element: 'div', class: ['harnessNarrow'] },
        each: [
          {
            props: {
              label: 'Inbox',
              items: inbox(10_000),
              onSelect: noop,
              leading: avatar,
              emptyState: EMPTY,
            },
          },
        ],
      },
    },
  ],
})
