import {
  cond,
  describeMember,
  each,
  el,
  flag,
  identity,
  lit,
  member,
  run,
  text,
  when,
  type Node,
} from '../dsl'

const PLANS = [
  { value: 'starter', label: 'Starter', description: 'For side projects and solo queues' },
  { value: 'team', label: 'Team', description: 'Shared inboxes for up to 20 agents' },
  { value: 'scale', label: 'Scale', description: 'SSO, audit log, unlimited agents' },
]

const CHANNELS = [
  {
    value: 'email',
    label: 'Email',
    icon: 'inbox',
    description: 'Every public reply, in your inbox',
  },
  {
    value: 'inapp',
    label: 'In-app',
    icon: 'notification',
    description: 'Badges in the sidebar as it happens',
  },
  {
    value: 'chat',
    label: 'Chat',
    icon: 'comment',
    description: 'Mirror threads to your chat tool',
  },
  {
    value: 'webhook',
    label: 'Webhook',
    icon: 'link',
    description: 'POST every event to your endpoint',
  },
]

const PROVIDERS = [
  { value: 'google', label: 'Google', brand: 'google' },
  { value: 'microsoft', label: 'Microsoft', brand: 'microsoft' },
  { value: 'github', label: 'GitHub', brand: 'github' },
]

const CHECKED = 'isChecked(option.value)'
const OFF = 'isDisabled || option.disabled === true'
const LABEL_ID = '`${uid}-option-${index}-label`'
const DESCRIPTION_ID = '`${uid}-option-${index}-description`'

/**
 * One card: the whole surface is a `<label>` for its control, so the entire
 * card toggles. The control is visually hidden but real, a button with the
 * mode's role, named by the label line alone so the description stays in
 * `aria-describedby`.
 */
const card = (control: Node): Node =>
  el(
    'label',
    {
      part: 'option',
      class: ['option'],
      attrs: {
        'data-state': `(${CHECKED}) ? 'checked' : 'unchecked'`,
        'data-disabled': flag(OFF),
      },
    },
    [
      control,
      // The mark's seat: a provider's brand in its own colours, or an icon role. Both are
      // decorative, because the label names the option.
      cond(
        'option.brand !== undefined',
        [
          // BrandMark's default size is `md`, the icon's seat. Angular types a literal bound
          // through a directive input as a string, so the size is left to the default.
          el('span', { class: ['mark'] }, [
            el({ expr: 'BrandMark' }, { attrs: { name: 'option.brand' } }),
          ]),
        ],
        'option.icon !== undefined',
        [
          el('span', { class: ['icon'] }, [
            member('Icon', { name: 'option.icon', size: lit('md') }),
          ]),
        ],
      ),
      el('span', { class: ['label'], attrs: { id: LABEL_ID } }, [text('option.label')]),
      cond('option.description !== undefined', [
        el('span', { class: ['description'], attrs: { id: DESCRIPTION_ID } }, [
          text('option.description'),
        ]),
      ]),
      // Selection is never colour alone: the glyph carries it, in space the copy always reserves.
      // It stays through the fade its recipe plays on `data-state="unchecked"`.
      cond('glyphPresent.has(option.value)', [
        el(
          'span',
          {
            class: ['glyph'],
            ref: 'glyphs',
            attrs: {
              'data-state': `(${CHECKED}) ? 'checked' : 'unchecked'`,
              'data-value': 'option.value',
            },
          },
          [member('Icon', { name: lit('confirm'), size: lit('md') })],
        ),
      ]),
    ],
  )

/** The group's wiring from FormField, the same on the root in both modes. */
const GROUP = {
  id: 'id',
  'aria-labelledby': 'ariaLabelledby',
  'aria-describedby': 'ariaDescribedby',
  'aria-required': 'ariaRequired',
  'aria-invalid': when('invalid', 'true'),
  'data-invalid': flag('invalid'),
}

/**
 * The grid's attributes, the same on the root in both modes. The floor is Grid's: never above
 * the ceiling, and a floor of one is the ladder alone.
 */
const GRID = {
  'data-columns': 'String(columns)',
  'data-min-columns': 'floor > 1 ? String(floor) : undefined',
  'data-layout': 'layout',
}

/** The posted values. A disabled control posts nothing, as a disabled field does. */
const posting: Node = cond('name !== undefined', [
  each('posted', 'posting', 'posting', [
    el('input', {
      attrs: { type: lit('hidden'), name: 'name', value: 'posting', disabled: 'isDisabled' },
    }),
  ]),
])

/** The control's attributes both modes share. */
const control = (role: string) => ({
  type: lit('button'),
  role: lit(role),
  value: 'option.value',
  'aria-checked': CHECKED,
  disabled: OFF,
  'aria-labelledby': LABEL_ID,
  'aria-describedby': when('option.description !== undefined', DESCRIPTION_ID),
  'data-state': `(${CHECKED}) ? 'checked' : 'unchecked'`,
  'data-disabled': flag(OFF),
})

/**
 * ChoiceCard (`design/components/choice-card.md`): radio or checkbox
 * semantics on a card with room for an icon, a label and a line of copy.
 *
 * `mode: 'single'` is a radiogroup with one tab stop (the chosen card, or the
 * first enabled one), where arrow keys move focus and selection through
 * `roveRadio`. `mode: 'multiple'` is a group of checkboxes, every one a tab
 * stop, where arrow keys do nothing and `change` reports values in options
 * order, as CheckboxGroup does. Each control is a `<button>` with its role, as
 * Radix renders it, so neither mode needs a machine: the member holds the
 * value while the caller does not control it. With `name`, hidden inputs post
 * the chosen value, or each chosen value.
 *
 * An option's mark is an icon role or a provider's brand (`BrandMark`, in the
 * provider's own colours), never both. `layout: 'inline'` draws the mark at the
 * label's inline start; `minColumns` is Grid's floor under `columns`.
 */
export default describeMember({
  member: 'ChoiceCard',
  dir: 'controls',
  recipe: 'controls/choice-card',
  types: {
    ChoiceCardIconOption:
      '{ value: string; label: string; description?: string; icon?: IconRole; disabled?: boolean; brand?: never }',
    ChoiceCardBrandOption:
      '{ value: string; label: string; description?: string; icon?: never; disabled?: boolean; brand: BrandName }',
    ChoiceCardOption: 'ChoiceCardIconOption | ChoiceCardBrandOption',
  },
  defaults: {
    columns: '1',
    minColumns: '1',
    layout: lit('stacked'),
    disabled: 'false',
    invalid: 'false',
  },
  // A group: FormField names it by association, as it names RadioGroup.
  statics: { controlKind: lit('group') },
  state: {
    singleMirror: "mode === 'single' ? (defaultValue as string | undefined) : undefined",
    multipleMirror: "mode === 'multiple' ? ((defaultValue as string[] | undefined) ?? []) : []",
  },
  // A form's reset puts back what the cards were drawn with, in the mode's own shape.
  form: {
    on: 'grid',
    first: "value ?? defaultValue ?? (mode === 'multiple' ? [] : undefined)",
    reset:
      "if (mode === 'single') { select(first as string | undefined) } else { commit((first as string[] | undefined) ?? []) }",
  },
  // A checked card's glyph stays through its exit, found by the value it marks.
  presence: {
    glyphPresent: {
      open: "mode === 'single' ? (chosen === undefined ? [] : [chosen]) : checkedValues",
      ref: 'glyphs',
      key: 'element.dataset.value',
    },
  },
  derived: {
    // Grid's floor: never above the ceiling.
    floor: 'Math.min(minColumns, columns)',
    chosen: "mode === 'single' ? ((value as string | undefined) ?? singleMirror) : undefined",
    checkedValues:
      "mode === 'multiple' ? ((value as string[] | undefined) ?? multipleMirror) : ([] as string[])",
    isChecked:
      "(optionValue: string) => (mode === 'single' ? chosen === optionValue : checkedValues.includes(optionValue))",
    // The single mode's one tab stop.
    stop: 'chosen ?? options.find((option) => !(isDisabled || option.disabled === true))?.value',
    // A radio reports only a change, as Radix's group does. Only a form's reset chooses nothing,
    // when the cards were drawn with nothing chosen, and it reports `null`, as Radix's reset does
    // in the React member. The event's type names a string, as React's `onChange` does.
    select:
      "(next: string | undefined) => next !== chosen && ((singleMirror = next), next !== undefined && emit('change', next), true)",
    // Sets the multiple mode's checked values and reports them. The same values report nothing.
    commit:
      "(next: string[]) => next.length === checkedValues.length && next.every((each) => checkedValues.includes(each)) ? undefined : ((multipleMirror = next), emit('change', next))",
    toggle:
      '(optionValue: string, checked: boolean) => commit(options.filter((option) => (option.value === optionValue ? checked : checkedValues.includes(option.value))).map((option) => option.value))',
    // An agent's choice in the multiple mode: the whole selection of the enabled options, in
    // options order. A disabled option keeps what it holds, because a person cannot change it.
    chooseAll:
      '(chosen: readonly string[]) => commit(options.filter((option) => (isDisabled || option.disabled === true ? checkedValues.includes(option.value) : chosen.includes(option.value))).map((option) => option.value))',
    // The values a form posts: the chosen value, or an empty string while nothing is chosen, or
    // each chosen value in options order.
    posted:
      "mode === 'single' ? [chosen ?? ''] : options.filter((option) => checkedValues.includes(option.value)).map((option) => option.value)",
  },
  // The spec's `agent` fence. The value is a list of ids in both modes. The single mode takes
  // exactly one, because its choice cannot be cleared, and reports it as a press does; the
  // multiple mode sets the whole selection, as CheckboxGroup's does.
  agent: {
    on: 'grid',
    state: {
      value: "mode === 'single' ? (chosen === undefined ? [] : [chosen]) : checkedValues",
      options:
        'options.map((option) => ({ id: option.value, label: option.label, ...(option.disabled === true ? { disabled: true } : {}) }))',
      mode: 'mode',
      disabled: 'isDisabled',
    },
    actions: {
      choose: {
        argument: 'ids',
        run: `(() => {
          if (mode === 'multiple') return chooseAll(value)
          const [only] = value
          if (only === undefined || value.length !== 1) throw new Error('A single-choice ChoiceCard takes exactly one id.')
          select(only)
        })()`,
      },
    },
  },
  template: cond(
    "mode === 'single'",
    [
      el(
        'div',
        {
          part: 'root',
          class: ['grid'],
          // The group an agent reads the name of.
          ref: 'grid',
          attrs: {
            role: lit('radiogroup'),
            'aria-label': 'label',
            ...GROUP,
            ...GRID,
            'data-disabled': flag('isDisabled'),
            ...identity('ChoiceCard'),
          },
        },
        [
          each(
            'options',
            'option',
            'option.value',
            [
              card(
                el('button', {
                  part: 'card',
                  class: ['control'],
                  attrs: {
                    ...control('radio'),
                    tabindex: 'option.value === stop ? 0 : -1',
                  },
                  on: {
                    click: run('select(option.value)'),
                    // Enter does nothing in a radio group (WAI-ARIA); arrows move and select.
                    keydown: run(
                      "$event.key === 'Enter' ? $event.preventDefault() : roveRadio($event, (next) => select(next))",
                    ),
                  },
                }),
              ),
            ],
            'index',
          ),
          posting,
        ],
      ),
    ],
    [
      el(
        'div',
        {
          part: 'root',
          class: ['grid'],
          ref: 'grid',
          attrs: {
            role: lit('group'),
            'aria-label': 'label',
            ...GROUP,
            ...GRID,
            'data-disabled': flag('isDisabled'),
            ...identity('ChoiceCard'),
          },
        },
        [
          each(
            'options',
            'option',
            'option.value',
            [
              card(
                el('button', {
                  part: 'card',
                  class: ['control'],
                  attrs: control('checkbox'),
                  on: {
                    click: run(`toggle(option.value, !(${CHECKED}))`),
                    // A checkbox toggles on Space only (WAI-ARIA); Enter is a form's key.
                    keydown: run('$event.preventDefault()', "$event.key === 'Enter'"),
                  },
                }),
              ),
            ],
            'index',
          ),
          posting,
        ],
      ),
    ],
  ),
  states: [
    {
      name: 'single 3-up — plan tiers',
      props: { mode: 'single', options: PLANS, columns: 3, defaultValue: 'team', label: 'Plan' },
      expect: { role: 'radiogroup', 'data-columns': '3' },
    },
    {
      name: 'multiple, 2 selected — notification channels',
      props: {
        mode: 'multiple',
        options: CHANNELS,
        defaultValue: ['email', 'inapp'],
        label: 'Notification channels',
      },
      expect: { role: 'group' },
    },
    {
      name: 'descriptions + icons — icon top, two-line copy',
      props: { mode: 'multiple', options: CHANNELS, label: 'Notification channels' },
    },
    {
      name: 'disabled option — available on Scale',
      props: {
        mode: 'multiple',
        options: [...CHANNELS.slice(0, 3), { ...CHANNELS[3], disabled: true }],
        label: 'Notification channels',
      },
    },
    {
      name: 'disabled',
      props: {
        mode: 'single',
        options: PLANS,
        defaultValue: 'team',
        disabled: true,
        label: 'Plan',
      },
      expect: { 'data-disabled': '' },
    },
    {
      name: 'invalid — no choice made',
      props: { mode: 'single', options: PLANS, invalid: true, label: 'Plan' },
      expect: { 'data-invalid': '' },
    },
    {
      name: '2-column — the ceiling, container-resolved',
      props: { mode: 'single', options: PLANS, columns: 2, defaultValue: 'starter', label: 'Plan' },
      expect: { 'data-columns': '2' },
    },
    {
      name: 'a floor of two — two across however narrow',
      props: {
        mode: 'single',
        options: PLANS,
        columns: 3,
        minColumns: 2,
        defaultValue: 'team',
        label: 'Plan',
      },
      expect: { 'data-columns': '3', 'data-min-columns': '2' },
    },
    {
      name: 'inline — the icon beside the label, the description under it',
      props: {
        mode: 'multiple',
        options: CHANNELS,
        layout: 'inline',
        defaultValue: ['email'],
        label: 'Notification channels',
      },
      expect: { 'data-layout': 'inline' },
    },
    {
      name: 'brand marks — a provider beside its name, inline',
      props: {
        mode: 'single',
        options: [...PROVIDERS.slice(0, 2), { ...PROVIDERS[2], disabled: true }],
        layout: 'inline',
        columns: 3,
        defaultValue: 'google',
        label: 'Sign-in provider',
      },
      expect: { 'data-layout': 'inline', 'data-columns': '3' },
    },
    {
      name: 'brand marks — stacked, with descriptions',
      props: {
        mode: 'single',
        options: [
          { ...PROVIDERS[0], description: 'Your Google Workspace account' },
          { ...PROVIDERS[1], description: 'Your Microsoft 365 account' },
        ],
        columns: 2,
        label: 'Sign-in provider',
      },
      expect: { 'data-layout': 'stacked' },
    },
  ],
})
