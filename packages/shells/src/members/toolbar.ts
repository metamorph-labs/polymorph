import { cond, describeMember, each, el, flag, identity, lit, member, run } from '../dsl'

const noop = { js: '() => {}' }

const TICKET = [
  { id: 'reply', label: 'Reply', onSelect: noop },
  { id: 'assign', label: 'Assign', onSelect: noop },
  { kind: 'separator' },
  { id: 'archive', label: 'Archive', icon: 'archive', onSelect: noop },
  { id: 'pin', label: 'Pin', icon: 'pinned', onSelect: noop },
  { id: 'delete', label: 'Delete', icon: 'delete', tone: 'danger', onSelect: noop },
]

const FORMATTING = [
  { id: 'bold', label: 'Bold', icon: 'bold', pressed: true, onSelect: noop },
  { id: 'italic', label: 'Italic', icon: 'italic', pressed: false, onSelect: noop },
  { id: 'strike', label: 'Strikethrough', icon: 'strikethrough', pressed: false, onSelect: noop },
  { kind: 'separator' },
  { id: 'bullets', label: 'Bulleted list', icon: 'list-bulleted', pressed: false, onSelect: noop },
  { id: 'numbers', label: 'Numbered list', icon: 'list-numbered', pressed: false, onSelect: noop },
  { id: 'quote', label: 'Quote', icon: 'quote', pressed: false, onSelect: noop },
  { kind: 'separator' },
  { id: 'link', label: 'Link', icon: 'link', onSelect: noop },
  { id: 'comment', label: 'Comment', icon: 'comment', onSelect: noop },
]

const HISTORY = [
  { id: 'undo', label: 'Undo', icon: 'undo', disabled: true, onSelect: noop },
  { id: 'redo', label: 'Redo', icon: 'redo', onSelect: noop },
  { kind: 'separator' },
  { id: 'bold', label: 'Bold', icon: 'bold', pressed: false, onSelect: noop },
  { id: 'italic', label: 'Italic', icon: 'italic', pressed: false, onSelect: noop },
]

/**
 * Toolbar (`design/components/toolbar.md`): a labelled row of commands that is
 * one tab stop, whose commands that do not fit move into a more Menu at the
 * row's end.
 *
 * No machine: the keys are the engine's toolbar model (`toolbarKeydown` and
 * the roving stop `syncToolbarStop`), which RichTextInput's format bar runs,
 * and the measure is the engine's `watchToolbarFit`, which reports how many
 * items fit on mount, before the first paint, and on every resize. Each
 * command is a ghost Button in a seat, and the seats past the cut stay in the
 * document, unseen and inert, so they can be measured again.
 */
export default describeMember({
  member: 'Toolbar',
  dir: 'controls',
  recipe: 'controls/toolbar',
  types: {
    ToolbarSize: "NonNullable<ToolbarProps['size']>",
    ToolbarCommand:
      "{ kind?: 'item'; id: string; label: string; icon?: IconRole; pressed?: boolean; tone?: 'neutral' | 'danger'; disabled?: boolean; onSelect: () => void }",
    ToolbarSeparator: "{ kind: 'separator' }",
    ToolbarItem: 'ToolbarCommand | ToolbarSeparator',
  },
  defaults: { size: lit('md'), overflowLabel: lit('More') },
  state: {
    // How many items fit, every one until the first measure.
    fitted: 'Number.POSITIVE_INFINITY',
  },
  derived: {
    // The roving tab stop, one object for the row's life.
    stop: 'toolbarStop()',
    shown: 'Math.min(fitted, items.length)',
    commands: "items.filter((item): item is ToolbarCommand => item.kind !== 'separator')",
    // Each item as its seat draws it, so the template reads no field of a separator.
    seats: `items.map((item, at) => item.kind === 'separator'
      ? { key: 'separator-' + at, separator: true, away: at >= shown, label: '', icon: undefined as IconRole | undefined, pressed: undefined as boolean | undefined, tone: 'neutral' as 'neutral' | 'danger', disabled: false, run: () => {} }
      : { key: item.id, separator: false, away: at >= shown, label: item.label, icon: item.icon, pressed: item.pressed, tone: item.tone ?? ('neutral' as 'neutral' | 'danger'), disabled: item.disabled === true, run: () => item.onSelect() })`,
    // The items past the cut, never starting with a separator.
    rest: `((first: number) => (first === -1 ? [] : items.slice(first)))(items.findIndex((item, at) => at >= shown && item.kind !== 'separator'))`,
    // The items past the cut as the more Menu draws them: a command as a command, a toggle as a
    // checkbox entry.
    overflow: `rest.map((item) => item.kind === 'separator'
      ? { kind: 'separator' as const }
      : item.pressed !== undefined
        ? { kind: 'checkbox' as const, label: item.label, checked: item.pressed, onCheckedChange: () => item.onSelect(), ...(item.disabled === true ? { disabled: true } : {}) }
        : { label: item.label, onSelect: () => item.onSelect(), ...(item.icon === undefined ? {} : { icon: item.icon }), ...(item.tone === undefined ? {} : { tone: item.tone }), ...(item.disabled === true ? { disabled: true } : {}) })`,
  },
  effects: [
    // The tab stop, written again when a control is added, removed, disabled or leaves the row.
    {
      run: 'syncToolbarStop(root, stop)',
      mutation: ['root'],
      attributes: ['disabled', 'aria-disabled', 'hidden', 'inert'],
    },
    // How many items fit: measured on mount and for new items before the first paint, and again
    // whenever the row or an item changes size.
    {
      watch: 'items',
      run: 'watchToolbarFit(root, (count) => { fitted = count })',
      release: 'ran()',
    },
  ],
  // The spec's `agent` fence. A press runs the command's own `onSelect`, in the row or in the
  // more Menu, as a person's press of its Button or choice of its entry does. The Buttons and
  // the Menu are the row's own parts, so they are withheld.
  agent: {
    on: 'root',
    state: {
      commands:
        "commands.map((command) => ({ id: command.id, label: command.label, ...(command.disabled === true ? { disabled: true } : {}), ...(command.tone === 'danger' ? { destructive: true } : {}) }))",
      pressed:
        'commands.filter((command) => command.pressed === true).map((command) => command.id)',
    },
    actions: {
      press: {
        argument: 'id',
        run: 'commands.find((command) => command.id === value)?.onSelect()',
      },
    },
    withholds: 'root',
  },
  template: el(
    'div',
    {
      part: 'root',
      class: ['root'],
      ref: 'root',
      attrs: {
        role: lit('toolbar'),
        'aria-label': 'label',
        'data-size': 'size',
        ...identity('Toolbar'),
      },
      on: {
        // Escape is not the toolbar's: it reaches the Dialog or the page around it.
        keydown: run(
          "$event.key !== 'Escape' && toolbarKeydown($event.currentTarget as HTMLElement, $event, stop, () => {})",
        ),
        focusin: run('toolbarFocusIn($event.currentTarget as HTMLElement, $event, stop)'),
        focusout: run('toolbarFocusOut($event.currentTarget as HTMLElement, $event, stop)'),
      },
    },
    [
      each('seats', 'seat', 'seat.key', [
        cond(
          'seat.separator',
          [
            el(
              'div',
              {
                class: ['separator'],
                attrs: {
                  'data-toolbar-part': lit('separator'),
                  'data-overflowed': flag('seat.away'),
                  inert: 'seat.away',
                },
              },
              [member('Separator', { orientation: lit('vertical') })],
            ),
          ],
          [
            el(
              'div',
              {
                class: ['item'],
                attrs: {
                  'data-toolbar-part': lit('item'),
                  'data-overflowed': flag('seat.away'),
                  inert: 'seat.away',
                },
              },
              [
                member(
                  'Button',
                  {
                    variant: lit('ghost'),
                    tone: 'seat.tone',
                    size: 'size',
                    label: 'seat.label',
                    icon: 'seat.icon',
                    iconOnly: 'seat.icon !== undefined',
                    pressed: 'seat.pressed',
                    disabled: 'seat.disabled',
                  },
                  { on: { click: run('seat.run()') } },
                ),
              ],
            ),
          ],
        ),
      ]),
      cond('overflow.length > 0', [
        el('div', { class: ['more'], attrs: { 'data-toolbar-part': lit('more') } }, [
          member(
            'Menu',
            { align: lit('end'), items: 'overflow' },
            {
              slots: {
                trigger: [
                  member('Button', {
                    variant: lit('ghost'),
                    tone: lit('neutral'),
                    size: 'size',
                    iconOnly: 'true',
                    icon: lit('overflow'),
                    label: 'overflowLabel',
                  }),
                ],
              },
            },
          ),
        ]),
      ]),
    ],
  ),
  states: [
    {
      name: 'commands — words and icons, a separator between two groups',
      props: { label: 'Ticket', items: TICKET },
      expect: { role: 'toolbar', 'data-size': 'md' },
    },
    {
      name: 'toggles — pressed and not pressed',
      props: { label: 'Formatting', items: FORMATTING },
    },
    {
      name: 'a disabled command — passed over by the keys',
      props: { label: 'Formatting', items: HISTORY },
    },
    {
      name: 'sm',
      props: { label: 'Formatting', items: FORMATTING, size: 'sm' },
      expect: { 'data-size': 'sm' },
    },
    {
      name: 'overflowing — the commands that do not fit are in the more menu',
      many: {
        within: { element: 'div', class: ['harness'] },
        each: [{ props: { label: 'Formatting', items: FORMATTING } }],
      },
    },
  ],
})
