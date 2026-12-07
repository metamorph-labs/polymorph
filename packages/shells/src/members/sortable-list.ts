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
  text,
} from '../dsl'

const noop = js('() => {}')

const COLUMNS = [
  { id: 'name', title: 'Name' },
  { id: 'status', title: 'Status' },
  { id: 'owner', title: 'Owner' },
  { id: 'priority', title: 'Priority' },
  { id: 'updated', title: 'Last updated' },
]

const TRACKS = [
  { id: 'harbour', title: 'Harbour Lights', description: 'Mara Quinn', meta: '3:41' },
  { id: 'paper', title: 'Paper Moons', description: 'The Lowlands', meta: '4:12' },
  { id: 'slow', title: 'Slow Weather', description: 'Ines Achebe', meta: '5:03' },
  { id: 'tidal', title: 'Tidal', description: 'Mara Quinn', meta: '2:58' },
]

const STEPS = [
  { id: 'brief', title: 'Read the brief' },
  { id: 'draft', title: 'Write a first draft' },
  { id: 'review', title: 'Ask for a review' },
  { id: 'ship', title: 'Publish' },
]

const PEOPLE = ['Ada Okafor', 'Bao Tran', 'Carmen Ruiz']

const LONG_TITLE =
  'quarterly-revenue-report-2026-eu-west-1-production-finance-archive-part-0001-of-0042'

/** A held row's small icon-only Button, as the React member draws it. */
const move = (icon: string, label: string, disabled: string) =>
  el('span', { attrs: { 'data-sortable-list-part': lit(icon) } }, [
    member('Button', {
      variant: lit('ghost'),
      tone: lit('neutral'),
      size: lit('sm'),
      iconOnly: 'true',
      icon: lit(icon),
      label,
      disabled,
    }),
  ])

/**
 * SortableList (`design/components/sortable-list.md`): a list a person puts in
 * order, each row with a handle that moves it.
 *
 * A row moves by a drag of its handle, by the keys on its handle, or by a press
 * on its handle and then on the Move up and Move down Buttons the held row
 * draws, and all three end in one `change` with the new order of ids. The
 * moves are the engine's `attachSortable`, which listens on the list for every
 * pointer, key and press, draws the rows where they will land with
 * `translate`, and commits once on the drop, so this description draws only
 * what the engine reports after each step: which row is held, whether a
 * pointer drags it, and what the live region says. The member holds the order
 * while the caller does not.
 */
export default describeMember({
  member: 'SortableList',
  dir: 'controls',
  recipe: 'controls/sortable-list',
  types: {
    SortableListItem:
      '{ id: string; title: string; description?: string; meta?: string; leading?: VNode; trailing?: VNode; disabled?: boolean }',
    // The words the list says itself, localized by passing every key or none.
    SortableListMessages: `{
      /** A row's handle, from the row's title: "Move {title}". */
      handle: (title: string) => string
      /** How the handle is used, which a screen reader reads after its name. */
      instructions: string
      /** The held row's Button that moves it one place up. */
      moveUp: string
      /** The held row's Button that moves it one place down. */
      moveDown: string
      /** Said when a row is lifted. */
      lifted: (title: string, position: number, count: number) => string
      /** Said each time the held row moves. */
      moved: (title: string, position: number, count: number) => string
      /** Said when the held row is dropped. */
      dropped: (title: string, position: number, count: number) => string
      /** Said when the held row is put back where it was. */
      cancelled: (title: string, position: number, count: number) => string
    }`,
  },
  defaults: {
    disabled: 'false',
    messages:
      "() => ({ handle: (title: string) => `Move ${title}`, instructions: 'Press Space or Enter to lift the row, the arrow keys to move it, Space or Enter to drop it, and Escape to put it back.', moveUp: 'Move up', moveDown: 'Move down', lifted: (title: string, position: number, count: number) => `${title} lifted, position ${position} of ${count}.`, moved: (title: string, position: number, count: number) => `${title} moved to position ${position} of ${count}.`, dropped: (title: string, position: number, count: number) => `${title} dropped at position ${position} of ${count}.`, cancelled: (title: string, position: number, count: number) => `${title} put back at position ${position} of ${count}.` })",
  },
  state: {
    // The order the list holds while the caller does not. It follows every move, whoever holds
    // the order, so a caller that stops passing `value` finds the rows as the last move left them.
    own: 'undefined as readonly string[] | undefined',
    // What the engine reported after its last step.
    step: 'SORTABLE_REST as SortableStep',
  },
  derived: {
    rows: 'sortableOrder(items, value ?? own)',
    empty: 'rows.length === 0',
    heldId: 'step.held ? step.id : null',
    said: "step.phase === null ? '' : messages[step.phase](rows.find((item) => item.id === step.id)?.title ?? '', step.position, step.count)",
    instructionsId: '`${uid}-instructions`',
    commit: "(order: string[]) => { own = order; emit('change', order) }",
  },
  effects: [
    // The engine's listeners on the list, attached again when the list is drawn after it was
    // empty. The commit reads the member's scope when the drop comes.
    {
      watch: 'empty',
      run: 'attachSortable(list, slot, (next) => { step = next }, (order) => commit(order))',
      release: 'ran()',
    },
  ],
  // The spec's `agent` fence. The items are read in the order the rows are drawn, and `move`
  // takes the place of one row for another through the engine, which commits as a drop does.
  agent: {
    on: 'list',
    state: {
      items:
        'rows.map((item) => ({ id: item.id, label: item.title, ...(item.disabled === true ? { disabled: true } : {}) }))',
      disabled: 'disabled',
    },
    actions: {
      move: { argument: 'ids', run: 'moveSortableRow(list, value)' },
    },
  },
  template: cond('!empty', [
    el(
      'div',
      {
        class: ['root'],
        attrs: { 'data-disabled': flag('disabled'), ...identity('SortableList') },
      },
      [
        // The role is written because a browser drops a list's semantics when its markers are
        // removed, and this list draws none.
        el(
          'ul',
          {
            class: ['list'],
            ref: 'list',
            attrs: { role: lit('list'), 'aria-label': 'label' },
          },
          [
            each('rows', 'item', 'item.id', [
              el(
                'li',
                {
                  class: ['item'],
                  attrs: {
                    'data-sortable-item': 'item.id',
                    'data-disabled': flag('disabled || item.disabled === true'),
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
                        'data-sortable-list-part': lit('handle'),
                        'aria-label': 'messages.handle(item.title)',
                        'aria-describedby': 'instructionsId',
                        'aria-pressed': "item.id === heldId ? 'true' : 'false'",
                        disabled: 'disabled || item.disabled === true',
                      },
                    },
                    [member('Icon', { name: lit('drag'), size: lit('sm') })],
                  ),
                  cond('item.leading !== undefined', [
                    el('span', { class: ['leading'] }, [render('item.leading')]),
                  ]),
                  el('span', { class: ['text'] }, [
                    el('span', { class: ['title'] }, [text('item.title')]),
                    cond('item.description !== undefined', [
                      el('span', { class: ['description'] }, [text('item.description')]),
                    ]),
                  ]),
                  // One box for the meta and the trailing part, so they wrap to the next line
                  // together, as in List. A held row draws its Buttons in its place.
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
                      move('up', 'messages.moveUp', 'step.position <= 1'),
                      move('down', 'messages.moveDown', 'step.position >= step.count'),
                    ]),
                  ]),
                ],
              ),
            ]),
          ],
        ),
        // Where a dragged row will land, drawn by the engine while a pointer drags.
        el('span', { class: ['slot'], ref: 'slot', attrs: { 'aria-hidden': lit('true') } }),
        el('span', { attrs: { id: 'instructionsId', hidden: 'true' } }, [
          text('messages.instructions'),
        ]),
        el('span', { class: ['status'], attrs: { role: lit('status') } }, [text('said')]),
      ],
    ),
  ]),
  states: [
    {
      name: 'default — the columns of a table, in the order a person set',
      props: { label: 'Column order', items: COLUMNS },
    },
    {
      name: 'a playlist — a description and a meta on each row',
      props: { label: 'Up next', items: TRACKS },
    },
    {
      name: 'a rota — a leading Avatar and a trailing Switch on each row',
      props: {
        label: 'On-call order',
        items: PEOPLE.map((person, index) => ({
          id: person,
          title: person,
          leading: node(fx('Avatar', { name: person, size: 'sm' })),
          trailing: node(
            fx('Switch', { 'aria-label': `${person} is available`, defaultChecked: index !== 1 }),
          ),
        })),
      },
    },
    {
      name: 'rows of different heights — a long description wraps to two lines',
      props: {
        label: 'Priorities',
        items: [
          { id: 'a', title: 'Fix the sign-in loop' },
          {
            id: 'b',
            title: 'Move the billing export',
            description:
              'The export runs at night and times out for the largest accounts, so it moves to the queue that already runs the invoices, with a retry for each account.',
            trailing: node(fx('Badge', { tone: 'warning' }, { default: ['Blocked'] })),
          },
          { id: 'c', title: 'Answer the survey' },
        ],
      },
    },
    {
      name: 'a fixed row — the first column cannot move',
      props: {
        label: 'Columns, the first fixed',
        items: COLUMNS.map((column, index) =>
          index === 0 ? { ...column, disabled: true } : column,
        ),
      },
    },
    {
      name: 'disabled — no row moves',
      props: { label: 'Column order', items: COLUMNS, disabled: true },
      expect: { 'data-disabled': '' },
    },
    {
      name: 'controlled — the application holds the order',
      props: {
        label: 'Column order',
        items: COLUMNS,
        value: ['updated', 'name', 'status', 'owner', 'priority'],
        onChange: noop,
      },
    },
    {
      // No prop holds a row, because a person does, so the entry presses the second row's handle
      // once it is drawn, as a reader presses it. The label is this entry's alone.
      name: 'lifted — a row held, with its Move up and Move down',
      props: { label: 'Checklist steps', items: STEPS },
      presses:
        'ul[aria-label="Checklist steps"] > li:nth-child(2) [data-sortable-list-part="handle"]',
    },
    {
      name: 'a long title — it wraps, so the list does not widen the page',
      props: {
        label: 'Exports',
        items: [
          { id: 'long', title: LONG_TITLE, meta: '4.2 GB' },
          { id: 'short', title: 'Summary', meta: '12 KB' },
        ],
      },
    },
    {
      name: 'empty — an EmptyState stands in its place',
      props: { label: 'Column order', items: [] },
      rendersNothing: true,
    },
  ],
})
