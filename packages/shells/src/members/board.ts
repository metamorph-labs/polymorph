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
  node,
  render,
  run,
  text,
} from '../dsl'
import { NAVIGATES_HERE, routeTo } from './link'

const noop = js('() => {}')

const SPRINT = [
  {
    id: 'backlog',
    title: 'Backlog',
    items: [
      { id: 'search', title: 'Search the archive' },
      { id: 'export', title: 'Export to a spreadsheet' },
    ],
  },
  {
    id: 'todo',
    title: 'To do',
    items: [
      { id: 'login', title: 'Fix the sign-in loop' },
      { id: 'copy', title: 'Review the onboarding copy' },
      { id: 'invoice', title: 'Send invoices in the customer’s currency' },
    ],
  },
  {
    id: 'doing',
    title: 'In progress',
    items: [{ id: 'billing', title: 'Move the billing export' }],
  },
  {
    id: 'done',
    title: 'Done',
    items: [
      { id: 'dark', title: 'Dark mode for the reports' },
      { id: 'audit', title: 'Audit the admin roles' },
    ],
  },
]

const PEOPLE = ['Ada Okafor', 'Bao Tran', 'Carmen Ruiz']

const avatar = (person: string) => node(fx('Avatar', { name: person, size: 'sm' }))
const badge = (tone: string, words: string) => node(fx('Badge', { tone }, { default: [words] }))

const RICH = [
  {
    id: 'todo',
    title: 'To do',
    items: [
      {
        id: 'login',
        title: 'Fix the sign-in loop',
        description: 'People who sign in with a company account land on the sign-in page again.',
        meta: 'Mar 14',
        leading: avatar(PEOPLE[0] as string),
        trailing: badge('danger', 'Urgent'),
      },
      {
        id: 'copy',
        title: 'Review the onboarding copy',
        meta: 'Mar 20',
        leading: avatar(PEOPLE[1] as string),
      },
    ],
  },
  {
    id: 'doing',
    title: 'In progress',
    items: [
      {
        id: 'billing',
        title: 'Move the billing export',
        description:
          'The export runs at night and times out for the largest accounts, so it moves to the queue that already runs the invoices.',
        meta: 'Mar 9',
        leading: avatar(PEOPLE[2] as string),
        trailing: badge('warning', 'Blocked'),
      },
    ],
  },
  {
    id: 'done',
    title: 'Done',
    items: [
      {
        id: 'dark',
        title: 'Dark mode for the reports',
        meta: 'Mar 2',
        trailing: badge('success', 'Shipped'),
      },
    ],
  },
]

const TRIP = [
  {
    id: 'planned',
    title: 'Planned stops',
    items: [
      { id: 'lisbon', title: 'Lisbon', meta: '3 nights' },
      { id: 'porto', title: 'Porto', meta: '2 nights' },
    ],
  },
  {
    id: 'ideas',
    title: 'Ideas',
    items: [
      { id: 'sintra', title: 'Sintra', meta: 'Day trip' },
      { id: 'evora', title: 'Évora', meta: '1 night' },
      { id: 'coast', title: 'The Alentejo coast' },
    ],
  },
]

/** A card's commands, as a tracker's card offers them behind its overflow Button. */
const commands = (key: string) =>
  fx(
    'Menu',
    {
      align: 'end',
      items: [
        { label: 'Assign to me', icon: 'user', onSelect: noop },
        { label: 'Archive', icon: 'archive', onSelect: noop },
      ],
    },
    {
      trigger: [
        fx('Button', {
          variant: 'ghost',
          tone: 'neutral',
          size: 'sm',
          iconOnly: true,
          icon: 'overflow',
          label: `Actions for ${key}`,
        }),
      ],
    },
  )

/** A Badge and the card's commands, in one Inline: the card's trailing part. */
const facts = (tone: string, words: string, key: string) =>
  node(
    fx(
      'Inline',
      { gap: 2, align: 'center' },
      { default: [fx('Badge', { tone }, { default: [words] }), commands(key)] },
    ),
  )

/** Cards that open an issue's page, each with its key, its priority and its commands. */
const ISSUES = [
  {
    id: 'todo',
    title: 'To do',
    items: [
      {
        id: 'login',
        title: 'Fix the sign-in loop for people with a company account',
        href: '#login',
        description: 'APP-12',
        trailing: facts('danger', 'Urgent', 'APP-12'),
      },
      {
        id: 'copy',
        title: 'Review the onboarding copy',
        href: '#copy',
        description: 'APP-15',
        trailing: facts('neutral', 'Medium', 'APP-15'),
      },
    ],
  },
  {
    id: 'doing',
    title: 'In progress',
    items: [
      {
        id: 'billing',
        title: 'Move the billing export',
        href: '#billing',
        description: 'APP-9',
        leading: avatar(PEOPLE[2] as string),
        trailing: node(commands('APP-9')),
      },
    ],
  },
  {
    id: 'review',
    title: 'In review',
    items: [{ id: 'audit', title: 'Audit the admin roles', onSelect: noop }],
  },
]

const LONG_TITLE =
  'quarterly-revenue-report-2026-eu-west-1-production-finance-archive-part-0001-of-0042'

/** The id of a column's title, which its list is named by. */
const TITLE_ID = '`${uid}-column-${columnIndex}`'

/** A held card's small icon-only Button, as the React member draws it. */
const move = (part: string, icon: string, label: string, disabled: string, across = false) =>
  el(
    'span',
    { ...(across ? { class: ['across'] } : {}), attrs: { 'data-board-part': lit(part) } },
    [
      member('Button', {
        variant: lit('ghost'),
        tone: lit('neutral'),
        size: lit('sm'),
        iconOnly: 'true',
        icon: lit(icon),
        label,
        disabled,
      }),
    ],
  )

/**
 * Board (`design/components/board.md`): a set of named columns whose cards a
 * person moves within a column and between columns.
 *
 * A card moves by a drag of its handle, by the keys on its handle, or by a
 * press on its handle and then on the four Buttons the held card draws, and all
 * three end in one `change` with where every card is and the move. The moves
 * are the engine's `attachBoard`, which listens on the columns for every
 * pointer, key and press, draws the cards where they will land with
 * `translate`, and commits once on the drop, so this description draws only
 * what the engine reports after each step: which card is held, whether a
 * pointer drags it, and what the live region says. The member holds where each
 * card is while the caller does not.
 *
 * A card with an `href` or an `onSelect` opens, as a List item does: its title
 * is the link or the button, whose `::after` covers the card in the recipe, and
 * the handle and the trailing part are drawn above it. A caller that listens
 * for `navigate` gets the clicks on a card's link that would navigate this tab,
 * with the browser's navigation stopped, as for Link (`link.md` §Routing).
 */
export default describeMember({
  member: 'Board',
  dir: 'controls',
  recipe: 'controls/board',
  types: {
    BoardItem:
      '{ id: string; title: string; description?: string; meta?: string; href?: string; onSelect?: () => void; leading?: VNode; trailing?: VNode; disabled?: boolean }',
    BoardColumn:
      '{ id: string; title: string; items: BoardItem[]; trailing?: VNode; disabled?: boolean }',
    BoardMove:
      '{ id: string; from: { column: string; index: number }; to: { column: string; index: number } }',
    BoardHeadingLevel: "NonNullable<BoardProps['headingLevel']>",
    // The words the board says itself, localized by passing every key or none.
    BoardMessages: `{
      /** A card's handle, from the card's title: "Move {title}". */
      handle: (title: string) => string
      /** How the handle is used, which a screen reader reads after its name. */
      instructions: string
      /** The held card's Button that moves it one place up. */
      moveUp: string
      /** The held card's Button that moves it one place down. */
      moveDown: string
      /** The held card's Button that moves it to the column before. */
      movePrevious: string
      /** The held card's Button that moves it to the column after. */
      moveNext: string
      /** The move to a named column, which a phone's menu offers; the web draws none. */
      moveTo: (column: string) => string
      /** What a column with no card shows. */
      empty: string
      /** The count beside a column's title. */
      count: (count: number) => string
      /** Said when a card is lifted, with its column, where it is and how many cards that column has. */
      lifted: (title: string, column: string, position: number, count: number) => string
      /** Said each time the held card moves. */
      moved: (title: string, column: string, position: number, count: number) => string
      /** Said when the held card is dropped. */
      dropped: (title: string, column: string, position: number, count: number) => string
      /** Said when the held card is put back where it was. */
      cancelled: (title: string, column: string, position: number, count: number) => string
    }`,
  },
  defaults: {
    orientation: lit('horizontal'),
    headingLevel: '2',
    disabled: 'false',
    messages:
      "() => ({ handle: (title: string) => `Move ${title}`, instructions: 'Press Space or Enter to lift the card, the arrow keys to move it in its column and to the columns beside it, Space or Enter to drop it, and Escape to put it back.', moveUp: 'Move up', moveDown: 'Move down', movePrevious: 'Move to the previous column', moveNext: 'Move to the next column', moveTo: (column: string) => `Move to ${column}`, empty: 'No cards', count: (count: number) => `${count}`, lifted: (title: string, column: string, position: number, count: number) => `${title} lifted, in ${column}, position ${position} of ${count}.`, moved: (title: string, column: string, position: number, count: number) => `${title} moved to ${column}, position ${position} of ${count}.`, dropped: (title: string, column: string, position: number, count: number) => `${title} dropped in ${column}, position ${position} of ${count}.`, cancelled: (title: string, column: string, position: number, count: number) => `${title} put back in ${column}, position ${position} of ${count}.` })",
  },
  state: {
    // Where each card is while the caller does not hold it. It follows every move, whoever holds
    // the board, so a caller that stops passing `value` finds the cards as the last move left
    // them.
    own: 'undefined as Readonly<Record<string, readonly string[]>> | undefined',
    // What the engine reported after its last step.
    step: 'BOARD_REST as BoardStep',
  },
  derived: {
    placed: 'boardPlacement(columns, value ?? own)',
    empty: 'placed.length === 0',
    heldId: 'step.held ? step.id : null',
    said: "step.phase === null ? '' : messages[step.phase](placed.flatMap((entry) => entry.items).find((item) => item.id === step.id)?.title ?? '', placed.find((entry) => entry.column.id === step.column)?.column.title ?? '', step.position, step.count)",
    instructionsId: '`${uid}-instructions`',
    navigatesHere: NAVIGATES_HERE,
    // A press on a card's link: the card's `onSelect`, then the routing seam for a click that
    // would navigate this tab.
    openCard: `(event: MouseEvent, item: BoardItem): void => { item.onSelect?.(); const href = item.href; if (href === undefined || !navigatesHere(event)) return; ${routeTo('href')} }`,
    commit:
      "(next: Record<string, string[]>, change: BoardMove) => { own = next; emit('change', next, change) }",
  },
  effects: [
    // The engine's listeners on the columns, attached again when the board is drawn after it
    // had no column. The commit reads the member's scope when the drop comes.
    {
      watch: 'empty',
      run: 'attachBoard(board, (next) => { step = next }, (next, change) => commit(next, change))',
      release: 'ran()',
    },
  ],
  // The spec's `agent` fence. The columns are read in the order they are drawn, each with its
  // cards; the places are every card and then every column, which `move` names; and `move` goes
  // through the engine, which commits as a drop does. The cards that open are those with a link
  // or a button, and `choose` presses it, as a person's press does.
  agent: {
    on: 'root',
    state: {
      columns:
        'placed.map((entry) => ({ id: entry.column.id, title: entry.column.title, ...(entry.column.disabled === true ? { disabled: true } : {}), cards: entry.items.map((item) => ({ id: item.id, title: item.title, ...(item.disabled === true ? { disabled: true } : {}) })) }))',
      places:
        '[...placed.flatMap((entry) => entry.items.map((item) => ({ id: item.id, label: item.title, ...(entry.column.disabled === true || item.disabled === true ? { disabled: true } : {}) }))), ...placed.map((entry) => ({ id: entry.column.id, label: entry.column.title, ...(entry.column.disabled === true ? { disabled: true } : {}) }))]',
      cards:
        'placed.flatMap((entry) => entry.items.filter((item) => item.href !== undefined || item.onSelect !== undefined).map((item) => ({ id: item.id, label: item.title })))',
      disabled: 'disabled',
    },
    actions: {
      move: { argument: 'ids', among: 'places', run: 'moveBoardCard(board, value)' },
      choose: { argument: 'id', among: 'cards', run: 'chooseBoardCard(board, value)' },
    },
  },
  template: cond('!empty', [
    el(
      'div',
      {
        class: ['root'],
        ref: 'root',
        attrs: {
          role: lit('group'),
          'aria-label': 'label',
          'data-orientation': 'orientation',
          'data-disabled': flag('disabled'),
          ...identity('Board'),
        },
      },
      [
        // The columns, which scroll sideways when they do not fit: the element the engine takes
        // the moves on.
        el('div', { class: ['board'], ref: 'board' }, [
          each(
            'placed',
            'entry',
            'entry.column.id',
            [
              el(
                'section',
                {
                  class: ['column'],
                  attrs: {
                    'data-board-column': 'entry.column.id',
                    'data-disabled': flag('entry.column.disabled === true'),
                  },
                },
                [
                  el('div', { class: ['header'] }, [
                    el(
                      // The element and the level are the same number, as on Heading.
                      { expr: "headingLevel === 4 ? 'h4' : headingLevel === 3 ? 'h3' : 'h2'" },
                      { class: ['heading'], attrs: { id: TITLE_ID } },
                      [text('entry.column.title')],
                    ),
                    // The list says its count, so the count is for the eye alone.
                    el('span', { class: ['count'], attrs: { 'aria-hidden': lit('true') } }, [
                      text('messages.count(entry.items.length)'),
                    ]),
                    cond('entry.column.trailing !== undefined', [
                      el('span', { class: ['action'] }, [render('entry.column.trailing')]),
                    ]),
                  ]),
                  // The role is written because a browser drops a list's semantics when its
                  // markers are removed, and this list draws none.
                  el(
                    'ul',
                    {
                      class: ['list'],
                      attrs: {
                        role: lit('list'),
                        'aria-labelledby': TITLE_ID,
                        'data-board-list': 'entry.column.id',
                      },
                    },
                    [
                      each('entry.items', 'item', 'item.id', [
                        el(
                          'li',
                          {
                            class: ['item'],
                            attrs: {
                              'data-board-item': 'item.id',
                              'data-disabled': flag(
                                'disabled || entry.column.disabled === true || item.disabled === true',
                              ),
                              'data-interactive': flag(
                                'item.href !== undefined || item.onSelect !== undefined',
                              ),
                              'data-lifted': flag('item.id === heldId'),
                              'data-dragging': flag('item.id === heldId && step.dragging'),
                            },
                          },
                          [
                            el(
                              'button',
                              {
                                class: ['handle'],
                                attrs: {
                                  type: lit('button'),
                                  'data-board-part': lit('handle'),
                                  'aria-label': 'messages.handle(item.title)',
                                  'aria-describedby': 'instructionsId',
                                  'aria-pressed': "item.id === heldId ? 'true' : 'false'",
                                  disabled:
                                    'disabled || entry.column.disabled === true || item.disabled === true',
                                },
                              },
                              [member('Icon', { name: lit('drag'), size: lit('sm') })],
                            ),
                            cond('item.leading !== undefined', [
                              el('span', { class: ['leading'] }, [render('item.leading')]),
                            ]),
                            el('span', { class: ['text'] }, [
                              // The one element that takes the card's press, whose `::after`
                              // covers the card. The browser does not drag the link: a drag on a
                              // board moves a card, and only from its handle.
                              cond(
                                'item.href !== undefined',
                                [
                                  el(
                                    'a',
                                    {
                                      class: ['title', 'primary'],
                                      attrs: {
                                        href: 'item.href',
                                        draggable: lit('false'),
                                        'data-board-part': lit('title'),
                                      },
                                      on: { click: run('openCard($event, item)') },
                                    },
                                    [text('item.title')],
                                  ),
                                ],
                                'item.onSelect !== undefined',
                                [
                                  el(
                                    'button',
                                    {
                                      class: ['title', 'primary'],
                                      attrs: {
                                        type: lit('button'),
                                        'data-board-part': lit('title'),
                                      },
                                      on: { click: run('item.onSelect?.()') },
                                    },
                                    [text('item.title')],
                                  ),
                                ],
                                [el('span', { class: ['title'] }, [text('item.title')])],
                              ),
                              cond('item.description !== undefined', [
                                el('span', { class: ['description'] }, [text('item.description')]),
                              ]),
                            ]),
                            // One box for the meta and the trailing part, so they wrap to the
                            // next line together. A held card draws its Buttons in its place.
                            cond('item.meta !== undefined || item.trailing !== undefined', [
                              el('span', { class: ['end'] }, [
                                cond('item.meta !== undefined', [
                                  el('span', { class: ['meta'] }, [text('item.meta')]),
                                ]),
                                cond('item.trailing !== undefined', [
                                  el('span', { class: ['trailing'] }, [render('item.trailing')]),
                                ]),
                              ]),
                            ]),
                            cond('item.id === heldId && !step.dragging', [
                              el('span', { class: ['moves'] }, [
                                move(
                                  'previous',
                                  'previous',
                                  'messages.movePrevious',
                                  'step.previous === null',
                                  true,
                                ),
                                move('up', 'up', 'messages.moveUp', 'step.position <= 1'),
                                move(
                                  'down',
                                  'down',
                                  'messages.moveDown',
                                  'step.position >= step.count',
                                ),
                                move(
                                  'next',
                                  'next',
                                  'messages.moveNext',
                                  'step.next === null',
                                  true,
                                ),
                              ]),
                            ]),
                          ],
                        ),
                      ]),
                    ],
                  ),
                  cond('entry.items.length === 0', [
                    el('p', { class: ['empty'] }, [text('messages.empty')]),
                  ]),
                  // Where a dragged card will land in this column, drawn by the engine.
                  el('span', {
                    class: ['slot'],
                    attrs: { 'data-board-part': lit('slot'), 'aria-hidden': lit('true') },
                  }),
                ],
              ),
            ],
            'columnIndex',
          ),
        ]),
        el('span', { attrs: { id: 'instructionsId', hidden: 'true' } }, [
          text('messages.instructions'),
        ]),
        el('span', { class: ['status'], attrs: { role: lit('status') } }, [text('said')]),
      ],
    ),
  ]),
  states: [
    {
      name: 'default — a kanban board of four columns',
      props: { label: 'Sprint 14', columns: SPRINT },
    },
    {
      name: 'cards with more — a description, a meta, a leading Avatar and a trailing Badge',
      props: { label: 'Support rota', columns: RICH },
    },
    {
      name: 'cards that open — each title opens the card, with its Badge and its Menu at the end',
      // The router takes the links, so a press in the gallery or a law stays on the page.
      props: { label: 'Issues by status', columns: ISSUES, onNavigate: noop },
    },
    {
      name: 'an empty column — it shows where a card can land',
      props: {
        label: 'Launch checklist',
        columns: [
          { id: 'open', title: 'Open', items: SPRINT[1]?.items ?? [] },
          { id: 'review', title: 'In review', items: [] },
          { id: 'closed', title: 'Closed', items: SPRINT[3]?.items ?? [] },
        ],
      },
    },
    {
      name: 'a column with an action — an add Button at each header’s end',
      props: {
        label: 'Team board',
        columns: SPRINT.slice(1).map((column) => ({
          ...column,
          trailing: node(
            fx('Button', {
              variant: 'ghost',
              tone: 'neutral',
              size: 'sm',
              iconOnly: true,
              icon: 'add',
              label: `Add a card to ${column.title}`,
            }),
          ),
        })),
      },
    },
    {
      name: 'vertical — two lists stacked, a list to another list',
      props: { label: 'Trip plan', columns: TRIP, orientation: 'vertical' },
      expect: { 'data-orientation': 'vertical' },
    },
    {
      name: 'a fixed card and a closed column — one card cannot move and no card enters Done',
      props: {
        label: 'Sprint 14, Done closed',
        columns: SPRINT.map((column) =>
          column.id === 'done'
            ? { ...column, disabled: true }
            : column.id === 'todo'
              ? {
                  ...column,
                  items: column.items.map((item, index) =>
                    index === 0 ? { ...item, disabled: true } : item,
                  ),
                }
              : column,
        ),
      },
    },
    {
      name: 'disabled — no card moves',
      props: { label: 'Sprint 14', columns: SPRINT, disabled: true },
      expect: { 'data-disabled': '' },
    },
    {
      name: 'controlled — the application holds where each card is',
      props: {
        label: 'Sprint 14',
        columns: SPRINT,
        value: { todo: ['copy', 'login'], doing: ['invoice', 'billing'] },
        onChange: noop,
      },
    },
    {
      // No prop holds a card, because a person does, so the entry presses the second card's
      // handle once it is drawn, as a reader presses it. The label is this entry's alone.
      name: 'lifted — a card held, with its Move Buttons',
      props: { label: 'Release board', columns: SPRINT },
      presses: '[aria-label="Release board"] [data-board-item="copy"] [data-board-part="handle"]',
    },
    {
      name: 'a long title — it wraps, so the board does not widen the page',
      props: {
        label: 'Exports',
        columns: [
          {
            id: 'queued',
            title: 'Queued',
            items: [
              { id: 'long', title: LONG_TITLE, meta: '4.2 GB' },
              { id: 'short', title: 'Summary', meta: '12 KB' },
            ],
          },
          { id: 'sent', title: 'Sent', items: [] },
        ],
      },
    },
    {
      name: 'empty — an EmptyState stands in its place',
      props: { label: 'Sprint 14', columns: [] },
      rendersNothing: true,
    },
  ],
})
