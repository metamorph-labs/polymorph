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
  type FixtureValue,
  type Node,
} from '../dsl'

/** An enabled option of a list: one that takes a key, a press and a move. */
const OPTION = '[role="option"]:not([aria-disabled="true"])'

/** One list, with its title and its count over it, inside the seat that takes Enter and a double press. */
const pane = (side: 'available' | 'chosen'): Node => {
  const title = `\`\${uid}-${side}-title\``
  const count = `\`\${uid}-${side}-count\``
  const Side = side === 'available' ? 'Available' : 'Chosen'
  return el(
    'div',
    { part: side, class: ['pane'], attrs: { 'data-transfer-list-part': lit(side) } },
    [
      el('div', { class: ['header'] }, [
        el('span', { class: ['title'], attrs: { id: title } }, [text(`say.${side}`)]),
        el('span', { class: ['count'], attrs: { id: count } }, [text(`${side}Options.length`)]),
      ]),
      // Enter and a double press reach the seat from the list's options. The list is the
      // element a person operates, so the seat takes no focus and has no role.
      el(
        'div',
        {
          ref: `${side}Slot`,
          class: ['slot'],
          on: {
            keydown: run(`keyDown('${side}', $event)`),
            dblclick: run(`doubleClick('${side}', $event)`),
          },
        },
        [
          member(
            'Listbox',
            {
              multiple: 'true',
              options: `${side}Entries`,
              value: `${side}Selection`,
              disabled: 'isDisabled',
              // The chosen list is the value, so it carries the field's invalid and required states.
              invalid: side === 'chosen' ? 'invalid' : 'false',
              'aria-required': side === 'chosen' ? 'ariaRequired' : 'undefined',
              // Named by its title and its count: "Chosen 3".
              'aria-labelledby': `\`\${uid}-${side}-title \${uid}-${side}-count\``,
              messages: `${side}Messages`,
            },
            // Listbox types its report by `multiple`, and a list of several choices reports a list.
            { on: { change: run(`(next: string | string[]) => pick${Side}(next)`) } },
          ),
        ],
      ),
    ],
  )
}

/** One command: a Button in its seat, disabled while it has nothing to move. */
const command = (
  part: string,
  label: string,
  icon: { icon: string } | { trailingIcon: string },
  off: string,
  press: string,
): Node =>
  el('span', { class: ['command'], attrs: { 'data-transfer-list-part': lit(part) } }, [
    member(
      'Button',
      {
        variant: lit('outline'),
        tone: lit('neutral'),
        size: lit('sm'),
        label,
        ...('icon' in icon ? { icon: lit(icon.icon) } : { trailingIcon: lit(icon.trailingIcon) }),
        disabled: off,
      },
      { on: { click: run(press) } },
    ),
  ])

/* -------------------------------------------------------------------------- */
/* The states fixture                                                          */
/* -------------------------------------------------------------------------- */

type Option = { readonly [key: string]: FixtureValue }

const COLUMNS: Option[] = [
  { value: 'id', label: 'Ticket number' },
  { value: 'subject', label: 'Subject' },
  { value: 'status', label: 'Status' },
  { value: 'priority', label: 'Priority' },
  { value: 'requester', label: 'Requester' },
  { value: 'assignee', label: 'Assignee' },
  { value: 'created', label: 'Created' },
  { value: 'updated', label: 'Last updated' },
]

const GROUPED: FixtureValue = [
  {
    label: 'Ticket',
    options: [
      { value: 'id', label: 'Ticket number' },
      { value: 'subject', label: 'Subject' },
      { value: 'status', label: 'Status' },
      { value: 'priority', label: 'Priority' },
    ],
  },
  {
    label: 'People',
    options: [
      { value: 'requester', label: 'Requester' },
      { value: 'assignee', label: 'Assignee' },
    ],
  },
]

// The ticket number is always shown, so it is chosen and cannot be removed.
const FIXED: Option[] = COLUMNS.map((option) =>
  option.value === 'id' ? { ...option, disabled: true } : option,
)

const LONG: Option[] = [
  {
    value: 'programme',
    label: 'Customer support operations for Europe, the Middle East and Africa',
  },
  { value: 'archive', label: 'ticket-export-eu-west-1-production-customer-support-archive' },
  { value: 'subject', label: 'Subject' },
]

const ALL = COLUMNS.map((option) => option.value as string)

const NAMED = { 'aria-label': 'Columns' }

/**
 * TransferList (`design/components/transfer-list.md`): two lists side by side,
 * the options a person has not chosen and the ones they have, with commands
 * that move options from one to the other.
 *
 * Each list is the Listbox member, of several choices, and the commands are
 * Buttons. The member holds the chosen values unless the caller passes
 * `value`, the selection in each list, the announcement of the last move and
 * where focus goes after it.
 */
export default describeMember({
  member: 'TransferList',
  dir: 'controls',
  recipe: 'controls/transfer-list',
  types: {
    TransferListMessages: `{
      /** The title over the options not chosen, which names that list. Default: \`Available\`. */
      available?: string
      /** The title over the chosen options, which names that list. Default: \`Chosen\`. */
      chosen?: string
      /** Moves the options selected in the available list. Default: \`Add\`. */
      add?: string
      /** Moves every option of the available list. Default: \`Add all\`. */
      addAll?: string
      /** Moves the options selected in the chosen list back. Default: \`Remove\`. */
      remove?: string
      /** Moves every option of the chosen list back. Default: \`Remove all\`. */
      removeAll?: string
      /** What the available list says while it has no option. Default: \`Nothing left to add\`. */
      availableEmpty?: string
      /** What the chosen list says while it has no option. Default: \`Nothing chosen\`. */
      chosenEmpty?: string
      /** Announced when options are added, with their labels. Default: \`{label} added\`, or \`{count} added\`. */
      added?: (labels: string[]) => string
      /** Announced when options are removed, with their labels. Default: \`{label} removed\`, or \`{count} removed\`. */
      removed?: (labels: string[]) => string
    }`,
  },
  uses: ['ListboxOption', 'ListboxOptionGroup'],
  defaults: { disabled: 'false', invalid: 'false' },
  // Named by association, as CheckboxGroup: `<label for>` binds only to a labelable element.
  statics: { controlKind: lit('group') },
  state: {
    // The chosen values while the caller passes no `value`.
    own: '[...(defaultValue ?? [])] as string[]',
    // What a person has selected in each list, which the commands move.
    pickedAvailable: '[] as string[]',
    pickedChosen: '[] as string[]',
    // What the status region says about the last move.
    announcement: "''",
    // Where focus goes after a move: whether it was in the member, and in the list the options
    // left, the place there of the first moved option, and that option. A move an agent makes
    // leaves focus alone.
    landing:
      "null as { from: 'available' | 'chosen'; inside: boolean; kept: boolean; at: number; value: string } | null",
    // The chosen values the member was drawn with, which a form's reset puts back.
    first: '[...(value ?? defaultValue ?? [])] as string[]',
  },
  // The reset reports the values as a move does. Each list puts back its own selection, which is
  // the list's value and not the member's.
  form: {
    on: 'root',
    reset: `if (first.length !== chosen.length || first.some((choice) => !chosen.includes(choice))) {
        own = [...first]
        emit('change', [...first])
      }`,
  },
  derived: {
    say: `{
      available: 'Available',
      chosen: 'Chosen',
      add: 'Add',
      addAll: 'Add all',
      remove: 'Remove',
      removeAll: 'Remove all',
      availableEmpty: 'Nothing left to add',
      chosenEmpty: 'Nothing chosen',
      added: (labels: string[]) => \`\${labels.length === 1 ? labels[0] : labels.length} added\`,
      removed: (labels: string[]) => \`\${labels.length === 1 ? labels[0] : labels.length} removed\`,
      ...messages,
    }`,
    chosen: 'value ?? own',
    flat: "options.flatMap((entry) => ('options' in entry ? entry.options : [entry]))",
    able: '(option: ListboxOption) => !isDisabled && option.disabled !== true',
    availableOptions: 'flat.filter((option) => !chosen.includes(option.value))',
    chosenOptions: 'flat.filter((option) => chosen.includes(option.value))',
    // The entries of `options` a list draws, each group with only its own options.
    keep: "(holds: (choice: string) => boolean): (ListboxOption | ListboxOptionGroup)[] => options.flatMap((entry): (ListboxOption | ListboxOptionGroup)[] => { if (!('options' in entry)) return holds(entry.value) ? [entry] : []; const kept = entry.options.filter((option) => holds(option.value)); return kept.length === 0 ? [] : [{ label: entry.label, options: kept }] })",
    availableEntries: 'keep((choice) => !chosen.includes(choice))',
    chosenEntries: 'keep((choice) => chosen.includes(choice))',
    availableSelection:
      'pickedAvailable.filter((choice) => availableOptions.some((option) => option.value === choice))',
    chosenSelection:
      'pickedChosen.filter((choice) => chosenOptions.some((option) => option.value === choice))',
    availableMessages: '{ empty: say.availableEmpty }',
    chosenMessages: '{ empty: say.chosenEmpty }',
    allValues: 'flat.map((option) => option.value)',
    movable:
      "(from: 'available' | 'chosen', choices: readonly string[]) => (from === 'available' ? availableOptions : chosenOptions).filter((option) => able(option) && choices.includes(option.value))",
    addOff: "isDisabled || movable('available', availableSelection).length === 0",
    addAllOff: "isDisabled || movable('available', allValues).length === 0",
    removeOff: "isDisabled || movable('chosen', chosenSelection).length === 0",
    removeAllOff: "isDisabled || movable('chosen', allValues).length === 0",
    // The lists as they are drawn now, and their enabled options.
    listOf:
      "(side: 'available' | 'chosen'): HTMLElement | null => ((side === 'available' ? availableSlot : chosenSlot) as HTMLElement | null)?.querySelector<HTMLElement>('[role=\"listbox\"]') ?? null",
    enabledIn: `(list: HTMLElement | null): HTMLElement[] => Array.from(list?.querySelectorAll<HTMLElement>('${OPTION}') ?? [])`,
    valueOf: "(option: Element): string => option.getAttribute('data-listbox-option') ?? ''",
    // Moves the enabled options among `choices` from one list to the other, and returns whether
    // any moved. The moved options are selected in the list they land in, so Remove undoes an
    // Add at once, and the rest of the selection in the list they left stays.
    move: `(from: 'available' | 'chosen', choices: readonly string[]): boolean => {
      const moving = movable(from, choices)
      if (moving.length === 0) return false
      const moved = moving.map((option) => option.value)
      // Where focus is, read before anything changes: a renderer may draw the lists again as soon
      // as the value changes, taking the focused option out.
      const list = listOf(from)
      const place = {
        from,
        inside: (root as HTMLElement | null)?.contains(document.activeElement) ?? false,
        kept: list?.contains(document.activeElement) ?? false,
        at: Math.max(0, enabledIn(list).findIndex((option) => moved.includes(valueOf(option)))),
        value: moved[0] ?? '',
      }
      const next = flat
        .filter((option) => (from === 'available' ? chosen.includes(option.value) || moved.includes(option.value) : chosen.includes(option.value) && !moved.includes(option.value)))
        .map((option) => option.value)
      own = next
      emit('change', next)
      const kept = (from === 'available' ? availableSelection : chosenSelection).filter((choice) => !moved.includes(choice))
      pickedAvailable = from === 'available' ? kept : moved
      pickedChosen = from === 'available' ? moved : kept
      const labels = moving.map((option) => option.label)
      announcement = from === 'available' ? say.added(labels) : say.removed(labels)
      landing = place
      return true
    }`,
    // After a move, focus stays where it is while that element can hold it. A list the focused
    // option left keeps focus, on the option that took its place, as Listbox keeps it, and
    // whichever runs first, both land on that option. A command that has nothing more to move
    // is disabled and drops focus, and so does a list left empty; focus then goes to the first
    // moved option, in the list it moved to.
    land: `() => {
      const box = root as HTMLElement | null
      if (landing === null || box === null || !landing.inside) return
      const active = document.activeElement
      const lost = active === null || active === document.body || (box.contains(active) && active instanceof HTMLButtonElement && active.disabled)
      if (!lost) return
      const left = enabledIn(listOf(landing.from))
      const to = listOf(landing.from === 'available' ? 'chosen' : 'available')
      const goal = landing.value
      const option = landing.kept && left.length > 0 ? left[Math.min(landing.at, left.length - 1)] : enabledIn(to).find((each) => valueOf(each) === goal)
      const list = option?.closest<HTMLElement>('[role="listbox"]')
      if (option === undefined || list === null || list === undefined) return
      // A list just drawn may not have set its tab stop yet, and an option without \`tabindex\`
      // takes no focus. Focus then makes it the stop.
      if (!option.hasAttribute('tabindex')) option.setAttribute('tabindex', '-1')
      option.focus({ preventScroll: true })
      const top = list.querySelectorAll('[role="option"]')[0] === option ? 0 : option.offsetTop
      const every = list.querySelectorAll('[role="option"]')
      const bottom = every[every.length - 1] === option ? list.scrollHeight : option.offsetTop + option.offsetHeight
      if (top < list.scrollTop) list.scrollTop = top
      else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight
    }`,
    // The value of the enabled option an event happened on, or \`null\`.
    optionAt: `(target: EventTarget | null): string | null => (target instanceof Element ? (target.closest('${OPTION}')?.getAttribute('data-listbox-option') ?? null) : null)`,
    // Enter moves the option focus is on, which Listbox leaves to the page in a list of several
    // choices. Enter with a modifier is the page's.
    keyDown: `(from: 'available' | 'chosen', event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const at = optionAt(event.target)
      if (at === null) return
      event.preventDefault()
      move(from, [at])
    }`,
    // A double press moves the option pressed. Its two presses toggled the option's selection
    // and back, so the rest of the selection is as it was.
    doubleClick: `(from: 'available' | 'chosen', event: MouseEvent) => {
      const at = optionAt(event.target)
      if (at !== null) move(from, [at])
    }`,
    pickAvailable:
      "(next: string | string[]) => { pickedAvailable = typeof next === 'string' ? [next] : next }",
    pickChosen:
      "(next: string | string[]) => { pickedChosen = typeof next === 'string' ? [next] : next }",
    choicesOf:
      '(list: ListboxOption[]) => list.map((option) => ({ id: option.value, label: option.label, ...(option.disabled === true ? { disabled: true } : {}) }))',
  },
  // The spec's `agent` fence. A move goes through the member's own move, as a press does.
  agent: {
    on: 'root',
    state: {
      value: 'chosenOptions.map((option) => option.value)',
      available: 'choicesOf(availableOptions)',
      chosen: 'choicesOf(chosenOptions)',
      disabled: 'isDisabled',
      invalid: 'invalid',
    },
    actions: {
      add: { argument: 'ids', among: 'available', run: "void move('available', value)" },
      remove: { argument: 'ids', among: 'chosen', run: "void move('chosen', value)" },
    },
    // The two lists and the commands are this member's parts: an agent moves options on the
    // TransferList, and does not find its Listboxes and Buttons as members of their own.
    withholds: '[availableSlot, chosenSlot, commands]',
  },
  effects: [{ watch: 'landing', mount: false, run: 'land()' }],
  template: el(
    'div',
    {
      part: 'root',
      ref: 'root',
      class: ['root'],
      attrs: {
        id: 'id',
        role: lit('group'),
        'aria-label': 'ariaLabel',
        'aria-labelledby': 'ariaLabelledby',
        'aria-describedby': 'ariaDescribedby',
        'data-invalid': flag('invalid'),
        'data-disabled': flag('isDisabled'),
        // Mirrored from the injected `aria-required`, which ARIA does not allow on a group.
        'data-required': flag('ariaRequired === true'),
        ...identity('TransferList'),
      },
    },
    [
      el('div', { class: ['layout'] }, [
        pane('available'),
        // Each command is disabled while it has nothing to move.
        el(
          'div',
          {
            part: 'commands',
            ref: 'commands',
            class: ['commands'],
            attrs: { 'data-transfer-list-part': lit('commands') },
          },
          [
            command(
              'add',
              'say.add',
              { trailingIcon: 'next' },
              'addOff',
              "move('available', availableSelection)",
            ),
            command(
              'add-all',
              'say.addAll',
              { trailingIcon: 'forward' },
              'addAllOff',
              "move('available', allValues)",
            ),
            command(
              'remove',
              'say.remove',
              { icon: 'previous' },
              'removeOff',
              "move('chosen', chosenSelection)",
            ),
            command(
              'remove-all',
              'say.removeAll',
              { icon: 'back' },
              'removeAllOff',
              "move('chosen', allValues)",
            ),
          ],
        ),
        pane('chosen'),
      ]),
      // One polite region, rendered empty from the start so its first move is announced.
      el('span', { part: 'status', class: ['status'], attrs: { role: lit('status') } }, [
        text('announcement'),
      ]),
      cond('name !== undefined', [
        each('chosenOptions', 'option', 'option.value', [
          el('input', {
            attrs: {
              type: lit('hidden'),
              name: 'name',
              value: 'option.value',
              disabled: 'isDisabled || undefined',
            },
          }),
        ]),
      ]),
    ],
  ),
  states: [
    { name: 'nothing chosen', props: { options: COLUMNS, ...NAMED } },
    {
      name: 'three chosen',
      props: { options: COLUMNS, defaultValue: ['id', 'subject', 'status'], ...NAMED },
    },
    { name: 'everything chosen', props: { options: COLUMNS, defaultValue: ALL, ...NAMED } },
    {
      name: 'groups',
      props: { options: GROUPED, defaultValue: ['subject', 'assignee'], ...NAMED },
    },
    {
      name: 'a disabled option stays chosen',
      props: { options: FIXED, defaultValue: ['id', 'subject'], ...NAMED },
    },
    {
      name: 'own words',
      props: {
        options: COLUMNS,
        defaultValue: ['id', 'subject'],
        ...NAMED,
        messages: {
          available: 'Hidden columns',
          chosen: 'Shown columns',
          add: 'Show',
          addAll: 'Show all',
          remove: 'Hide',
          removeAll: 'Hide all',
          chosenEmpty: 'No columns shown',
        },
      },
    },
    {
      name: 'invalid',
      props: { options: COLUMNS, invalid: true, ...NAMED },
      expect: { 'data-invalid': '' },
    },
    {
      name: 'disabled',
      props: { options: COLUMNS, defaultValue: ['subject'], disabled: true, ...NAMED },
      expect: { 'data-disabled': '' },
    },
    {
      name: 'via FormField — the field label names the group',
      many: {
        within: {
          member: 'FormField',
          props: {
            label: 'Columns to export',
            description: 'The file has one column for each chosen one.',
            required: true,
          },
        },
        each: [{ props: { options: COLUMNS, defaultValue: ['id'] } }],
      },
      expect: { 'data-kind': 'group' },
    },
    {
      name: 'long labels at a narrow width',
      many: {
        within: { element: 'div', class: ['harness'] },
        each: [{ props: { options: LONG, defaultValue: ['archive'], 'aria-label': 'Units' } }],
      },
    },
  ],
})
