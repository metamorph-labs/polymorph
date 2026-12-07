import {
  cond,
  describeMember,
  each,
  el,
  flag,
  identity,
  js,
  lit,
  member,
  run,
  text,
  when,
  type Node,
} from '../dsl'
import { NAVIGATES_HERE, routeTo } from './link'

const noop = js('() => {}')

/** Four notifications, newest first: a mention, an assignment, a finished export, a comment. */
const ITEMS = [
  {
    id: 'mention',
    title: 'Ada Okafor mentioned you in Billing',
    description: '“Can you check the March invoice before Friday?”',
    time: '2m',
    read: false,
    avatar: { name: 'Ada Okafor' },
    href: '/notifications/mention',
  },
  {
    id: 'assigned',
    title: 'Bao Tran assigned you a ticket',
    description: 'Invoice shows the wrong currency',
    time: '1h',
    read: false,
    avatar: { name: 'Bao Tran' },
    href: '/notifications/assigned',
  },
  {
    id: 'export',
    title: 'Your export is ready',
    description: 'tickets-march.csv, 2.4 MB',
    time: '3h',
    read: false,
    icon: 'download',
    href: '/notifications/export',
  },
  {
    id: 'comment',
    title: 'Carmen Ruiz replied to your comment',
    time: '1d',
    read: true,
    avatar: { name: 'Carmen Ruiz' },
    href: '/notifications/comment',
  },
]

/** The mention and the export unread, so the open panel shows read and unread rows together. */
const SOME_READ = ITEMS.map((item, at) => ({ ...item, read: at !== 0 && at !== 2 }))

const ALL_READ = ITEMS.map((item) => ({ ...item, read: true }))

/** The same notifications with no address: each row is picked. */
const PICKED = SOME_READ.map(({ href: _href, ...item }) => item)

/** The rows' links go to the app's router, so a press in the gallery or a law stays on the page. */
const HANDLERS = { onRead: noop, onReadAll: noop, onSelect: noop, onNavigate: noop }

/** A row's title: the link or the button List draws in the row's text column. */
const TITLE = ':scope > span > a, :scope > span > button'

/**
 * A row's leading mark: the unread dot, or its empty slot on a read row, then the avatar or the
 * icon well.
 */
const MARK: Node = el('span', { class: ['mark'] }, [
  el('span', { class: ['dot'] }, [
    cond('!item.read', [
      member(
        'Badge',
        { dot: 'true', tone: lit('accent') },
        { slots: { default: [text('messages.unreadMark')] } },
      ),
    ]),
  ]),
  cond(
    'item.avatar !== undefined',
    [member('Avatar', { name: "item.avatar?.name ?? ''", src: 'item.avatar?.src' })],
    'item.icon !== undefined',
    [el('span', { class: ['well'] }, [member('Icon', { name: 'item.icon', size: lit('md') })])],
  ),
])

/**
 * One row, as `List.Item` draws it, class for class: the React member composes `List.Item`, and
 * this draws its document with List's recipe, because the row's link, its button and its read
 * control are decided per item and List's part takes them as its caller's listeners.
 */
const ROW: Node = el(
  'li',
  {
    class: ['list.item'],
    attrs: { 'data-interactive': flag('item.href !== undefined || listening.select') },
  },
  [
    el('span', { class: ['list.leading'] }, [MARK]),
    el('span', { class: ['list.text'] }, [
      cond(
        'item.href !== undefined',
        [
          el(
            'a',
            {
              class: ['list.title', 'list.primary'],
              attrs: { href: 'item.href' },
              on: { click: run('openLink($event, item)') },
            },
            [text('item.title')],
          ),
        ],
        'listening.select',
        [
          el(
            'button',
            {
              class: ['list.title', 'list.primary'],
              attrs: { type: lit('button') },
              on: { click: run('choose(item.id)') },
            },
            [text('item.title')],
          ),
        ],
        [el('span', { class: ['list.title'] }, [text('item.title')])],
      ),
      cond('item.description !== undefined', [
        el('span', { class: ['list.description'] }, [text('item.description')]),
      ]),
    ]),
    // One box for the time and the read control, so they wrap to the next line together.
    cond('item.time !== undefined || listening.read', [
      el('span', { class: ['list.end'] }, [
        cond('item.time !== undefined', [
          el('span', { class: ['list.meta'] }, [text('item.time')]),
        ]),
        cond('listening.read', [
          el('span', { class: ['list.trailing'] }, [
            cond(
              'item.read',
              // A read row keeps the control's room, so every row's time stands in one column.
              [el('span', { class: ['readSpace'] })],
              [
                member(
                  'Button',
                  {
                    variant: lit('ghost'),
                    tone: lit('neutral'),
                    size: lit('sm'),
                    iconOnly: 'true',
                    icon: lit('confirm'),
                    label: 'messages.markRead',
                  },
                  { on: { click: run('markRead(item.id)') } },
                ),
              ],
            ),
          ]),
        ]),
      ]),
    ]),
  ],
)

/** The three rows that hold the list's place while its first window loads. */
const PLACEHOLDER: Node = el(
  'div',
  {
    class: ['placeholder'],
    // A labelled status, as a labelled Skeleton is.
    attrs: { role: lit('status'), 'aria-label': 'messages.loading' },
  },
  [
    each('[0, 1, 2]', 'row', 'row', [
      el('div', { class: ['placeholderRow'] }, [
        member('Skeleton', { shape: lit('circle'), size: '7' }),
        el('div', { class: ['placeholderText'] }, [
          member('Skeleton', { textStep: lit('sm') }),
          member('Skeleton', { textStep: lit('xs'), width: lit('twoThirds') }),
        ]),
      ]),
    ]),
  ],
)

/**
 * NotificationCenter (`design/components/notification-center.md`): the bell in a product's top
 * bar, an icon-only Button that says how many notifications are unread and opens a panel listing
 * the notifications the product keeps.
 *
 * The panel is the Popover member, which this member lends its holder to: the Popover registers
 * nothing and hands back its panel, which the agent handle withholds beside the root. The open
 * state is mirrored, so an uncontrolled member closes itself when a row opens. A control that
 * leaves the panel while it holds focus hands it on (`focusAfterListRemoval` for a row's read
 * control), and a rise in the count is said in the root's polite status.
 */
export default describeMember({
  member: 'NotificationCenter',
  dir: 'overlays',
  recipe: 'overlays/notification-center',
  recipes: { list: 'structure/list' },
  types: {
    NotificationAvatar: '{ name: string; src?: string }',
    NotificationItem:
      '{ id: string; title: string; description?: string; time?: string; read: boolean; avatar?: NotificationAvatar; icon?: IconRole; href?: string }',
    NotificationCenterMessages:
      '{ unread: (label: string, count: number) => string; unreadMark: string; markRead: string; markAllRead: string; empty: string; loading: string; more: string }',
  },
  defaults: {
    loading: 'false',
    hasMore: 'false',
    messages:
      "() => ({ unread: (name: string, count: number) => `${name}, ${count} unread`, unreadMark: 'Unread', markRead: 'Mark as read', markAllRead: 'Mark all as read', empty: 'No notifications', loading: 'Loading notifications', more: 'Load more' })",
  },
  // The Popover is this member's part: it reads the holder this member lends it, registers
  // nothing, and hands back its panel.
  lends: true,
  state: {
    own: 'defaultOpen ?? false',
    // What the status says: the unread sentence after a rise, empty after a fall.
    said: "''",
    // The count and the loading flag as the last update left them, which a rise is read against.
    seenCount: 'null as number | null',
    seenLoading: 'false',
    // The row whose read control was pressed, until the app has marked it read.
    pressed: 'null as { id: string; at: number } | null',
    // The command pressed, read-all or more, until it leaves the panel.
    handOn: "null as { command: 'all' | 'more'; at: number } | null",
  },
  derived: {
    current: 'open ?? own',
    unread: 'items.filter((item) => !item.read)',
    count: 'unreadCount ?? unread.length',
    readAllShown: 'listening.readAll && count > 0',
    moreShown: 'hasMore && items.length > 0',
    setOpen: "(next: boolean) => { own = next; emit('openChange', next) }",
    choose: "(id: string) => { emit('select', id); setOpen(false) }",
    navigatesHere: NAVIGATES_HERE,
    openLink: `(event: MouseEvent, item: NotificationItem): void => { choose(item.id); const href = item.href; if (href === undefined || !navigatesHere(event)) return; ${routeTo('href')} }`,
    // A row by its notification's id, by its place in `items`.
    rowOf:
      "(id: string | undefined): Element | undefined => { const at = items.findIndex((item) => item.id === id); return at < 0 ? undefined : body?.querySelector('ul')?.children[at] }",
    titleOf: `(row: Element | undefined): HTMLElement | null => row?.querySelector<HTMLElement>('${TITLE}') ?? null`,
    markRead:
      "(id: string) => { pressed = { id, at: unread.findIndex((item) => item.id === id) }; emit('read', id) }",
    pressReadAll: "() => { handOn = { command: 'all', at: 0 }; emit('readAll') }",
    pressMore: "() => { handOn = { command: 'more', at: items.length }; emit('loadMore') }",
    // Once a pressed row is read, focus moves to the read control of the unread row in its
    // place, else of the one before it, else to the row's own title, else to the panel.
    settleRead: `() => {
      const ids = unread.map((item) => item.id)
      pressed = focusAfterListRemoval(
        pressed,
        ids,
        (at) => rowOf(ids[at])?.querySelector<HTMLElement>(':scope > span > span button'),
        titleOf(rowOf(pressed?.id)) ?? (borrowed.element?.() as HTMLElement | undefined),
      )
    }`,
    // Once read-all or more has left the panel, focus that was on it goes to the first row's
    // title or the first new row's, else to the panel.
    settleCommand: `() => {
      const held = handOn
      if (held === null) return
      const shown = held.command === 'all' ? readAllShown : moreShown
      if (shown && current) return
      handOn = null
      const active = document.activeElement
      if (!current || (active !== null && active !== document.body)) return
      const rows = body?.querySelector('ul')?.children
      const row = rows === undefined ? undefined : rows[Math.min(held.at, rows.length - 1)]
      ;(titleOf(row) ?? (borrowed.element?.() as HTMLElement | undefined))?.focus()
    }`,
    // A rise is announced, unless it arrives as a load ends; a fall empties the status.
    arrive: `() => {
      if (seenCount !== null && count > seenCount && !seenLoading) said = messages.unread(label, count)
      else if (seenCount !== null && count < seenCount) said = ''
      seenCount = count
    }`,
  },
  effects: [
    { watch: 'count', run: 'arrive()' },
    { watch: 'loading', run: 'seenLoading = loading' },
    { watch: 'items', mount: false, run: '(settleRead(), settleCommand())' },
    { watch: 'count', mount: false, run: 'settleCommand()' },
    { watch: 'hasMore', mount: false, run: 'settleCommand()' },
  ],
  // The spec's `agent` fence. The trigger, the panel's Buttons, its List and the Popover are this
  // member's parts: the member withholds them and is listed in their place. Reading emits the
  // events a person's controls emit, and is refused where a person has no control for it.
  // `choose` presses the row's title, which exists only while the panel is open.
  agent: {
    on: 'root',
    element: "root?.querySelector('button') ?? null",
    state: {
      open: 'current',
      'unread-count': 'count',
      items:
        'items.map((item) => ({ id: item.id, label: item.title, ...(item.href === undefined && !listening.select ? { disabled: true } : {}) }))',
      unread: 'unread.map((item) => ({ id: item.id, label: item.title }))',
    },
    actions: {
      open: 'current || setOpen(true)',
      close: 'current && setOpen(false)',
      read: {
        argument: 'id',
        among: 'unread',
        run: `(() => {
          if (!listening.read) throw new Error('This notification center offers no read control.')
          emit('read', value)
        })()`,
      },
      'read-all': `(() => {
        if (!listening.readAll) throw new Error('This notification center offers no read-all command.')
        if (count === 0) throw new Error('No notification is unread.')
        emit('readAll')
      })()`,
      choose: {
        argument: 'id',
        among: 'items',
        run: `(() => {
          if (!current) throw new Error('The notifications are closed; open them first.')
          agentPress(titleOf(rowOf(value)))
        })()`,
      },
    },
    withholds: '[root, borrowed.element?.()]',
  },
  template: el(
    'span',
    { ref: 'root', class: ['root'], attrs: { ...identity('NotificationCenter') } },
    [
      member(
        'Popover',
        { label: 'label', align: lit('end'), open: 'current' },
        {
          on: { openChange: run('setOpen($event)') },
          slots: {
            trigger: [
              member('Button', {
                variant: lit('ghost'),
                tone: lit('neutral'),
                iconOnly: 'true',
                icon: lit('notification'),
                label: 'label',
                count: '{ value: count, label: messages.unread(label, count) }',
              }),
            ],
            default: [
              el('div', { class: ['content'] }, [
                el('div', { class: ['header'] }, [
                  member(
                    'Heading',
                    { level: '2', size: lit('md') },
                    { slots: { default: [text('label')] } },
                  ),
                  cond('readAllShown', [
                    member(
                      'Button',
                      { variant: lit('ghost'), size: lit('sm'), label: 'messages.markAllRead' },
                      { on: { click: run('pressReadAll()') } },
                    ),
                  ]),
                ]),
                el(
                  'div',
                  {
                    ref: 'body',
                    class: ['body'],
                    attrs: { 'aria-busy': when('loading', lit('true')) },
                  },
                  [
                    cond(
                      'items.length > 0',
                      [
                        member(
                          'List',
                          { label: 'label' },
                          { slots: { default: [each('items', 'item', 'item.id', [ROW])] } },
                        ),
                      ],
                      'loading',
                      [PLACEHOLDER],
                      [
                        member('EmptyState', {
                          icon: lit('notification'),
                          headingLevel: '3',
                          title: 'messages.empty',
                        }),
                      ],
                    ),
                    cond('moreShown', [
                      el('div', { class: ['more'] }, [
                        member(
                          'Button',
                          {
                            variant: lit('ghost'),
                            tone: lit('neutral'),
                            size: lit('sm'),
                            label: 'messages.more',
                            loading: 'loading',
                          },
                          { on: { click: run('pressMore()') } },
                        ),
                      ]),
                    ]),
                  ],
                ),
              ]),
            ],
          },
        },
      ),
      el('span', { class: ['status'], attrs: { role: lit('status') } }, [text('said')]),
    ],
  ),
  states: [
    { name: 'closed', props: { label: 'Notifications', items: ITEMS, ...HANDLERS } },
    {
      name: 'open',
      props: { defaultOpen: true, label: 'Notifications', items: SOME_READ, ...HANDLERS },
    },
    {
      name: 'everything read',
      props: { defaultOpen: true, label: 'Notifications', items: ALL_READ, ...HANDLERS },
    },
    {
      name: 'more unread than loaded',
      props: { label: 'Notifications', items: ITEMS, unreadCount: 128, ...HANDLERS },
    },
    {
      name: 'picked rows',
      props: { defaultOpen: true, label: 'Notifications', items: PICKED, ...HANDLERS },
    },
    {
      name: 'no read controls',
      props: {
        defaultOpen: true,
        label: 'Notifications',
        items: SOME_READ,
        onSelect: noop,
        onNavigate: noop,
      },
    },
    { name: 'empty', props: { defaultOpen: true, label: 'Notifications', items: [] } },
    {
      name: 'loading',
      props: { defaultOpen: true, loading: true, label: 'Notifications', items: [] },
    },
    {
      name: 'a list with more to load',
      props: {
        defaultOpen: true,
        hasMore: true,
        onLoadMore: noop,
        label: 'Notifications',
        items: SOME_READ,
        ...HANDLERS,
      },
    },
    {
      name: 'the next window loading',
      props: {
        defaultOpen: true,
        hasMore: true,
        loading: true,
        onLoadMore: noop,
        label: 'Notifications',
        items: SOME_READ,
        ...HANDLERS,
      },
    },
    {
      name: 'long words',
      props: {
        defaultOpen: true,
        label: 'Notifications',
        items: [
          {
            id: 'long',
            title:
              'ticket-export-2026-eu-west-1-production-customer-support-archive-part-0001-of-0042',
            description:
              'The export of every ticket in the production workspace finished, and the archive is split into forty-two parts.',
            time: '5m',
            read: false,
            icon: 'download',
            href: '/notifications/long',
          },
          ...SOME_READ,
        ],
        ...HANDLERS,
      },
    },
  ],
})
