import { cond, describeMember, each, el, flag, identity, lit, member, run, text } from '../dsl'

const FILTERS = [
  { value: 'open', label: 'Open' },
  { value: 'mine', label: 'Mine' },
  { value: 'overdue', label: 'Overdue' },
]

const CHANNELS = [
  { value: 'email', label: 'Email', icon: 'mail' },
  { value: 'comments', label: 'Comments', icon: 'comment' },
  { value: 'push', label: 'Push', icon: 'notification' },
]

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => ({
  value: day.toLowerCase(),
  label: day,
}))

/** The option's state, for its toggle and its glyph. */
const ON = 'current.includes(option.value)'
const OFF = 'isDisabled || option.disabled === true'

/**
 * ToggleGroup (`design/components/toggle-group.md`): a row of pressable chips,
 * any number of which may be on at once, applied immediately.
 *
 * Every chip is its own tab stop and the arrow keys do nothing, as in
 * CheckboxGroup, so there is no composite and no machine: each chip is a native
 * `<button aria-pressed>`, which presses on Space and Enter by itself, and the
 * group holds the values that are on. A press rebuilds the list from `options`,
 * so `change` reports values in options order, never press order. With `name`,
 * a hidden input posts each value that is on, as CheckboxGroup's boxes do.
 */
export default describeMember({
  member: 'ToggleGroup',
  dir: 'controls',
  recipe: 'controls/toggle-group',
  types: {
    ToggleGroupSize: "NonNullable<ToggleGroupProps['size']>",
    ToggleGroupOption: '{ value: string; label: string; icon?: IconRole; disabled?: boolean }',
  },
  defaults: { size: lit('md'), disabled: 'false' },
  state: {
    own: 'defaultValue ?? []',
    // What the group was drawn with, which a form's reset puts back.
    first: 'value ?? defaultValue ?? []',
  },
  form: { on: 'root', reset: 'commit(first)' },
  derived: {
    current: 'value ?? own',
    // Sets the values that are on and reports them. The same values report nothing.
    commit:
      "(next: string[]) => next.length === current.length && next.every((each) => current.includes(each)) ? undefined : ((own = next), emit('change', next))",
    toggle:
      '(pressed: string) => commit(options.filter((option) => (option.value === pressed ? !current.includes(option.value) : current.includes(option.value))).map((option) => option.value))',
    // An agent's choice: the whole set of enabled options that are on, in options order. A
    // disabled option keeps what it holds, because a person cannot change it either.
    choose:
      '(chosen: readonly string[]) => commit(options.filter((option) => (isDisabled || option.disabled === true ? current.includes(option.value) : chosen.includes(option.value))).map((option) => option.value))',
    // The values a form posts, in options order.
    posted:
      'options.filter((option) => current.includes(option.value)).map((option) => option.value)',
  },
  // The spec's `agent` fence. The member holds the values while the caller does not, so a choice
  // goes through the same path as a person's press and reports `change`.
  agent: {
    on: 'root',
    state: {
      value: 'current',
      options:
        'options.map((option) => ({ id: option.value, label: option.label, ...(option.disabled === true ? { disabled: true } : {}) }))',
      disabled: 'isDisabled',
    },
    actions: { choose: { argument: 'ids', run: 'choose(value)' } },
  },
  template: el(
    'div',
    {
      part: 'root',
      class: ['root'],
      // The group an agent reads the name of.
      ref: 'root',
      attrs: {
        role: lit('group'),
        'aria-label': 'label',
        'data-size': 'size',
        'data-disabled': flag('isDisabled'),
        ...identity('ToggleGroup'),
      },
    },
    [
      each('options', 'option', 'option.value', [
        el(
          'button',
          {
            part: 'toggle',
            class: ['toggle'],
            attrs: {
              type: lit('button'),
              'aria-pressed': ON,
              disabled: OFF,
              'data-state': `(${ON}) ? 'on' : 'off'`,
              'data-disabled': flag(OFF),
            },
            on: { click: run('toggle(option.value)') },
          },
          [
            // The check takes the icon's place while the chip is on, so "on" is a shape as well
            // as a colour, and the chip keeps its width. It fades in each time it is drawn.
            cond(
              ON,
              [
                el('span', { class: ['glyph', 'check'] }, [
                  member('Icon', { name: lit('confirm'), size: 'size' }),
                ]),
              ],
              'option.icon !== undefined',
              [
                el('span', { class: ['glyph'] }, [
                  member('Icon', { name: 'option.icon', size: 'size' }),
                ]),
              ],
            ),
            el('span', { class: ['label'] }, [text('option.label')]),
          ],
        ),
      ]),
      // The posted values. A disabled control posts nothing, as a disabled field does.
      cond('name !== undefined', [
        each('posted', 'posting', 'posting', [
          el('input', {
            attrs: { type: lit('hidden'), name: 'name', value: 'posting', disabled: 'isDisabled' },
          }),
        ]),
      ]),
    ],
  ),
  states: [
    {
      name: 'none pressed — no filter is an answer',
      props: { options: FILTERS, label: 'Filter tickets' },
      expect: { role: 'group', 'data-size': 'md' },
    },
    {
      name: 'two pressed',
      props: { options: FILTERS, defaultValue: ['open', 'overdue'], label: 'Filter tickets' },
    },
    {
      name: 'with icons — the check takes the icon’s place',
      props: { options: CHANNELS, defaultValue: ['comments'], label: 'Notify me by' },
    },
    {
      name: 'days of the week — the chips wrap',
      props: {
        options: DAYS,
        defaultValue: ['mon', 'tue', 'wed', 'thu', 'fri'],
        label: 'Repeat on',
      },
    },
    {
      name: 'a long label ends in an ellipsis',
      props: {
        options: [
          { value: 'open', label: 'Open' },
          {
            value: 'waiting',
            label: 'Waiting on a reply from the customer for more than three working days',
          },
        ],
        defaultValue: ['waiting'],
        label: 'Filter tickets',
      },
    },
    {
      name: 'one option disabled',
      props: {
        options: [
          { value: 'open', label: 'Open' },
          { value: 'mine', label: 'Mine' },
          { value: 'overdue', label: 'Overdue', disabled: true },
        ],
        defaultValue: ['open'],
        label: 'Filter tickets',
      },
    },
    {
      name: 'disabled',
      props: { options: FILTERS, defaultValue: ['open'], disabled: true, label: 'Filter tickets' },
      expect: { 'data-disabled': '' },
    },
    {
      name: 'sm',
      props: { options: FILTERS, defaultValue: ['mine'], size: 'sm', label: 'Filter tickets' },
      expect: { 'data-size': 'sm' },
    },
    {
      name: 'controlled',
      props: {
        options: FILTERS,
        value: ['mine'],
        onChange: { js: '() => {}' },
        label: 'Filter tickets',
      },
    },
  ],
})
