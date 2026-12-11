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
  run,
  slot,
  text,
  when,
  type FixtureChild,
} from '../dsl'
import { NAVIGATES_HERE, routeTo } from './link'

const noop = js('() => {}')

const PEOPLE = [
  { name: 'Ada Okafor', role: 'Owner · signed in 2 minutes ago', seen: '2m', href: '#ada' },
  { name: 'Bao Tran', role: 'Member · signed in yesterday', seen: '1d', href: '#bao' },
  { name: 'Carmen Ruiz', role: 'Member · invited, not yet signed in', seen: '6d', href: '#carmen' },
]

const LONG_TITLE =
  'ticket-export-2026-eu-west-1-production-customer-support-archive-part-0001-of-0042'

const avatar = (name: string): FixtureChild => fx('Avatar', { name })

/**
 * Reports a call of an action's `onSelect` on `document`, for the conformance runner's agent
 * law, as the React fixture's actions do: an action is an entry of an item the caller composes,
 * not a prop of the List the runner mounts, so the runner cannot pass it a spy.
 */
const reports = js(
  `() => document.dispatchEvent(new CustomEvent('polymorph:fixturecall', { detail: 'onSelect' }))`,
)

/** A row's actions: a pin at its start, and an archive and a delete at its end. */
const LEADING = [{ id: 'pin', label: 'Pin', icon: 'pinned', onSelect: reports }]
const TRAILING = [
  { id: 'archive', label: 'Archive', icon: 'archive', onSelect: reports },
  { id: 'delete', label: 'Delete', icon: 'delete', tone: 'danger', onSelect: reports },
]

/** One edge's tray: the buttons a swipe shows there, hidden from the accessibility tree. */
const tray = (edge: 'leading' | 'trailing', of: string) =>
  cond(`${of}.length > 0`, [
    el(
      'span',
      {
        part: 'tray',
        class: ['tray'],
        // Hidden from assistive technology and never a tab stop: the row's menu offers every
        // action by name.
        attrs: { 'data-swipe-tray': lit(edge), 'aria-hidden': lit('true') },
      },
      [
        each(of, 'action', 'action.id', [
          el(
            'button',
            {
              part: 'action',
              class: ['action'],
              attrs: {
                type: lit('button'),
                tabindex: lit('-1'),
                'data-tone': "action.tone ?? 'neutral'",
              },
              on: { click: run('action.onSelect()') },
            },
            [
              cond('action.icon !== undefined', [
                member('Icon', { name: 'action.icon', size: lit('md') }),
              ]),
              el('span', {}, [text('action.label')]),
            ],
          ),
        ]),
      ],
    ),
  ])

/**
 * List (`design/components/list.md`): a column of items of one kind, each
 * read, followed or picked, with `List.Item` as its part.
 *
 * One element takes an item's press: the title's link or button, whose
 * `::after` covers the row in the recipe. A trailing control comes after the
 * title in the document, so it is drawn above that target. An item with an
 * `href` is a link, and a caller that listens for `navigate` gets the clicks
 * that would navigate this tab, with the browser's navigation stopped, and
 * without one the application's navigation does, as for Link (`link.md`
 * §Routing). An item without one whose caller
 * listens for `select` is a button.
 *
 * An item with actions draws its menu of them in its end box, and a tray of
 * buttons at each edge that has an enabled one. The engine's
 * `attachSwipeActions` takes the touch swipe that shows a tray and records the
 * row's actions, which the list's `agent` block reads.
 */
export default describeMember({
  member: 'List',
  dir: 'structure',
  recipe: 'structure/list',
  types: {
    ListItemAction:
      "{ id: string; label: string; icon?: IconRole; tone?: 'neutral' | 'danger'; disabled?: boolean; onSelect: () => void }",
  },
  // The spec's `agent` fence. The items are the caller's children, so the list reads them from
  // its own `<ul>` in the document, by the class of the link or button that takes an item's
  // press, and `choose` presses that element, so `select`, `navigate` or the browser takes it as
  // a person's press. Each item's actions are the ones it handed the engine's swipe, and `run`
  // calls one's own `onSelect`. The menu each row draws for its actions offers the same
  // actions, so the list withholds it.
  agent: {
    on: 'list',
    state: {
      items: 'listItems(list, styles.primary)',
      actions: 'listActions(list)',
      current: 'currentListItem(list, styles.primary)',
    },
    actions: {
      choose: {
        argument: 'id',
        among: 'items',
        run: 'chooseListItem(list, styles.primary, value)',
      },
      run: { argument: 'id', among: 'actions', run: 'runListAction(list, value)' },
    },
    withholds: 'listActionMenus(list)',
  },
  template: el(
    'ul',
    {
      ref: 'list',
      class: ['list'],
      // Written because a browser drops a list's semantics when its markers are removed.
      attrs: { role: lit('list'), 'aria-label': 'label', ...identity('List') },
    },
    [slot()],
  ),
  parts: [
    {
      name: 'Item',
      public: true,
      purpose:
        'one item: a title, with a leading mark, a description, a meta and a trailing control',
      defaults: {
        current: 'false',
        actionsLabel: '(title: string) => `More actions for ${title}`',
      },
      derived: {
        navigatesHere: NAVIGATES_HERE,
        route: `(event: MouseEvent): void => { if (href === undefined || !navigatesHere(event)) return; ${routeTo('href')} }`,
        // Every action, leading first, as the row's menu lists them.
        actions: '[...(leadingActions ?? []), ...(trailingActions ?? [])]',
        hasActions: '(leadingActions ?? []).length + (trailingActions ?? []).length > 0',
        leadingTray: 'swipeTrayActions(leadingActions)',
        trailingTray: 'swipeTrayActions(trailingActions)',
      },
      // The engine's swipe, on a row with actions. It reads the row's actions when it needs
      // them, so a row that draws new ones is read as it is.
      effects: [
        {
          watch: 'hasActions',
          run: 'attachSwipeActions(hasActions ? row : null, { title: () => title, leading: () => leadingActions, trailing: () => trailingActions })',
          release: 'ran()',
        },
      ],
      template: el(
        'li',
        {
          ref: 'row',
          class: ['item'],
          attrs: {
            // The same attribute name Table.Row and Card use.
            'data-interactive': flag('href !== undefined || listening.select'),
            // Only on an item with the link or the button that carries `aria-current`.
            'data-current': flag('current && (href !== undefined || listening.select)'),
            'data-actions': flag('hasActions'),
          },
        },
        [
          cond('slots.leading', [el('span', { class: ['leading'] }, [slot('leading')])]),
          el('span', { class: ['text'] }, [
            cond(
              'href !== undefined',
              [
                el(
                  'a',
                  {
                    part: 'link',
                    class: ['title', 'primary'],
                    attrs: { href: 'href', 'aria-current': when('current', lit('page')) },
                    on: { click: run("(emit('select'), route($event))") },
                  },
                  [text('title')],
                ),
              ],
              'listening.select',
              [
                el(
                  'button',
                  {
                    part: 'button',
                    class: ['title', 'primary'],
                    attrs: { type: lit('button'), 'aria-current': when('current', lit('true')) },
                    on: { click: { emit: 'select' } },
                  },
                  [text('title')],
                ),
              ],
              [el('span', { class: ['title'] }, [text('title')])],
            ),
            cond('description !== undefined', [
              el('span', { class: ['description'] }, [text('description')]),
            ]),
          ]),
          // One box for the meta, the trailing part and the menu of actions, so they wrap to the
          // next line together.
          cond('meta !== undefined || slots.trailing || hasActions', [
            el('span', { class: ['end'] }, [
              cond('meta !== undefined', [el('span', { class: ['meta'] }, [text('meta')])]),
              // After the title in the document, so it is drawn above the title's stretched target.
              cond('slots.trailing', [el('span', { class: ['trailing'] }, [slot('trailing')])]),
              cond('hasActions', [
                el(
                  'span',
                  { part: 'more', class: ['more'], attrs: { 'data-list-part': lit('more') } },
                  [
                    member(
                      'Menu',
                      { align: lit('end'), items: 'actions' },
                      {
                        slots: {
                          trigger: [
                            member('Button', {
                              variant: lit('ghost'),
                              tone: lit('neutral'),
                              size: lit('sm'),
                              iconOnly: 'true',
                              icon: lit('overflow'),
                              label: 'actionsLabel(title)',
                            }),
                          ],
                        },
                      },
                    ),
                  ],
                ),
              ]),
            ]),
          ]),
          // After the content, so an open tray is drawn above the title's stretched target.
          tray('leading', 'leadingTray'),
          tray('trailing', 'trailingTray'),
        ],
      ),
    },
  ],
  states: [
    {
      name: 'items that are read',
      props: { label: 'Recent sign-ins' },
      slots: {
        default: PEOPLE.map((person) =>
          fx('ListItem', { title: person.name, description: person.role, meta: person.seen }),
        ),
      },
      expect: { 'aria-label': 'Recent sign-ins' },
    },
    {
      name: 'items that navigate',
      props: { label: 'Members' },
      slots: {
        default: PEOPLE.map((person) =>
          fx(
            'ListItem',
            {
              title: person.name,
              description: person.role,
              meta: person.seen,
              href: person.href,
            },
            { leading: [avatar(person.name)] },
          ),
        ),
      },
    },
    {
      name: 'the item of the open page is current',
      props: { label: 'Members' },
      slots: {
        default: PEOPLE.map((person, index) =>
          fx('ListItem', {
            title: person.name,
            description: person.role,
            href: person.href,
            current: index === 0,
          }),
        ),
      },
    },
    {
      name: 'items that are picked',
      props: { label: 'Accounts' },
      slots: {
        default: PEOPLE.map((person, index) =>
          fx(
            'ListItem',
            {
              title: person.name,
              description: person.role,
              onSelect: noop,
              current: index === 0,
            },
            { leading: [avatar(person.name)] },
          ),
        ),
      },
    },
    {
      name: 'a trailing control — it takes its own press',
      props: { label: 'Invitations' },
      slots: {
        default: [
          fx(
            'ListItem',
            { title: 'Ada Okafor', description: 'Invited as an owner', href: '#ada' },
            {
              trailing: [
                fx('Button', { variant: 'outline', tone: 'neutral', size: 'sm', label: 'Resend' }),
              ],
            },
          ),
          fx(
            'ListItem',
            { title: 'Bao Tran', description: 'Invited as a member', href: '#bao' },
            { trailing: [fx('Badge', { tone: 'warning' }, { default: ['Expired'] })] },
          ),
        ],
      },
    },
    {
      name: 'a long title and description — they wrap, so the list does not widen the page',
      props: { label: 'Exports' },
      slots: {
        default: [
          fx('ListItem', {
            title: LONG_TITLE,
            description: `${LONG_TITLE}.zip, requested by an administrator and kept for thirty days`,
            meta: '4.2 GB',
          }),
        ],
      },
    },
    {
      name: 'actions — every row’s are in its menu, and a swipe shows an edge’s on a touch screen',
      props: { label: 'Members' },
      slots: {
        default: PEOPLE.map((person, index) =>
          fx(
            'ListItem',
            {
              title: person.name,
              description: person.role,
              meta: person.seen,
              href: person.href,
              leadingActions: LEADING,
              trailingActions:
                index === 2
                  ? [
                      {
                        id: 'resend',
                        label: 'Resend invitation',
                        disabled: true,
                        onSelect: reports,
                      },
                      ...TRAILING,
                    ]
                  : TRAILING,
            },
            { leading: [avatar(person.name)] },
          ),
        ),
      },
    },
    {
      name: 'items that are read, with actions — the menu is the row’s one control',
      props: { label: 'Notifications' },
      slots: {
        default: [
          fx('ListItem', {
            title: 'Deploy finished',
            description: 'production · 4 services',
            meta: '2m',
            trailingActions: TRAILING,
          }),
          fx('ListItem', {
            title: 'Invoice paid',
            description: 'Northwind Traders · €1,240.00',
            meta: '1h',
            trailingActions: TRAILING,
          }),
        ],
      },
    },
  ],
})
