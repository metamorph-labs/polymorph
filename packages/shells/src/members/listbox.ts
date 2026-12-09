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
  type Expr,
  type FixtureValue,
  type Node,
} from '../dsl'

/*
 * The listbox keyboard model: the listbox pattern of the ARIA Authoring
 * Practices (`design/components/listbox.md`, Keyboard), as the React member's
 * `listbox-keyboard.ts` writes it. The list has one tab stop, and the arrow
 * keys, Home, End and typeahead move it between the options. In a list of
 * several choices Space toggles, Shift chooses a run from the anchor, and
 * Control or Command with A chooses every option.
 *
 * It is written here, in the description's scope, because it reads and writes
 * the DOM: the options, the focused element and `tabindex`. The stop is set on
 * the DOM and never rendered, so a held arrow key renders no option again. What
 * an option is comes from the document too: `aria-disabled` says it takes no
 * key and no press, `data-listbox-option` holds its value, and the list's
 * `aria-multiselectable` says whether several may be chosen. So a handler
 * needs no option passed to it, and the handlers sit on the list.
 */

const OPTION = '[role="option"]'

/** An option the keys reach. A disabled option takes no focus, and the keys pass over it. */
const ENABLED = `${OPTION}:not([aria-disabled="true"])`

/** The list element, which the helpers read through its ref. */
const LIST = 'const box = list as HTMLElement | null'

/** One option, drawn the same at the top level and inside a group. */
const optionNode = (option: Expr): Node => {
  const at = `flat.indexOf(${option})`
  const off = `isDisabled || ${option}.disabled === true`
  const selected = `chosen.includes(${option}.value)`
  return el(
    'li',
    {
      part: 'option',
      class: ['option'],
      attrs: {
        role: lit('option'),
        // Named by its label alone and described by its second line.
        'aria-labelledby': `\`\${uid}-\${${at}}-label\``,
        'aria-describedby': `${option}.description === undefined ? undefined : \`\${uid}-\${${at}}-description\``,
        'aria-selected': selected,
        'aria-disabled': when(off, 'true'),
        'data-listbox-option': `${option}.value`,
        'data-selected': flag(selected),
        'data-disabled': flag(off),
      },
    },
    [
      el('span', { class: ['check'], attrs: { 'aria-hidden': lit('true') } }, [
        cond(selected, [member('Icon', { name: lit('confirm'), size: lit('sm') })]),
      ]),
      el('span', { class: ['text'] }, [
        el(
          'span',
          {
            class: ['label'],
            attrs: {
              id: `\`\${uid}-\${${at}}-label\``,
              'data-listbox-part': lit('label'),
            },
          },
          [text(`${option}.label`)],
        ),
        cond(`${option}.description !== undefined`, [
          el(
            'span',
            { class: ['description'], attrs: { id: `\`\${uid}-\${${at}}-description\`` } },
            [text(`${option}.description`)],
          ),
        ]),
      ]),
    ],
  )
}

/* -------------------------------------------------------------------------- */
/* The states fixture                                                          */
/* -------------------------------------------------------------------------- */

type Option = { readonly [key: string]: FixtureValue }

const VIEWS: Option[] = [
  { value: 'open', label: 'Open tickets' },
  { value: 'mine', label: 'Assigned to me' },
  { value: 'waiting', label: 'Waiting on customer' },
  { value: 'solved', label: 'Solved this week' },
]

const COLUMNS: Option[] = [
  { value: 'id', label: 'Ticket number' },
  { value: 'subject', label: 'Subject' },
  { value: 'requester', label: 'Requester' },
  { value: 'assignee', label: 'Assignee' },
  { value: 'status', label: 'Status' },
  { value: 'updated', label: 'Last updated' },
]

const GROUPED: FixtureValue = [
  {
    label: 'Ticket',
    options: [
      { value: 'id', label: 'Ticket number' },
      { value: 'subject', label: 'Subject' },
      { value: 'status', label: 'Status' },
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

const DESCRIBED: Option[] = [
  { value: 'csv', label: 'CSV', description: 'One row per ticket, for a spreadsheet.' },
  { value: 'json', label: 'JSON', description: 'Every field, for another program.' },
  { value: 'pdf', label: 'PDF', description: 'A printed report.', disabled: true },
]

const REGIONS: Option[] = [
  'Amsterdam',
  'Bangalore',
  'Cape Town',
  'Dublin',
  'Frankfurt',
  'Hong Kong',
  'Jakarta',
  'London',
  'Madrid',
  'Montreal',
  'Mumbai',
  'Oregon',
  'Paris',
  'São Paulo',
  'Seoul',
  'Singapore',
  'Stockholm',
  'Sydney',
  'Tokyo',
  'Zurich',
].map((label) => ({ value: label.toLowerCase().replace(/\W+/g, '-'), label }))

const LONG: Option[] = [
  {
    value: 'programme',
    label: 'Customer support operations for Europe, the Middle East and Africa',
  },
  {
    value: 'archive',
    label: 'ticket-export-eu-west-1-production-customer-support-archive',
    description: 'Holds the exports of the last twelve months, one unit for each region',
  },
]

const VIEW = { 'aria-label': 'Saved view' }
const EXPORT = { 'aria-label': 'Columns to export' }

/**
 * Listbox (`design/components/listbox.md`): a list of options that stays open
 * on the page, from which a person chooses one or, with `multiple`, several.
 *
 * There is no machine: no Zag machine draws an open listbox, so the keyboard
 * model is the description's own, the same one the React member holds. The
 * member holds the choice unless the caller passes `value`, and a list of
 * several choices reports its values in options order.
 */
export default describeMember({
  member: 'Listbox',
  dir: 'controls',
  recipe: 'controls/listbox',
  types: {
    ListboxOption: `{
      value: string
      label: string
      /** A second line under the label, as in Select and Combobox. */
      description?: string
      disabled?: boolean
    }`,
    ListboxOptionGroup: '{ label: string; options: ListboxOption[] }',
    ListboxMessages: `{
      /** What the list says while it has no option. Default: \`No options\`. */
      empty?: string
    }`,
  },
  defaults: { size: lit('md'), invalid: 'false', disabled: 'false', multiple: 'false' },
  // Named by association, as CheckboxGroup: `<label for>` binds only to a labelable element.
  statics: { controlKind: lit('group') },
  state: {
    // The choice while the caller passes no `value`.
    own: "(defaultValue === undefined || defaultValue === null ? [] : typeof defaultValue === 'string' ? [defaultValue] : [...defaultValue]) as string[]",
    // Whether focus has placed the stop. Until then it is the first chosen option, else the first.
    placed: 'false',
    // Whether focus is in the list, or was when the option that had it left the document.
    held: 'false',
    // The place among the enabled options of the option focus was last on.
    at: '0',
    // The option a run chosen with Shift starts from.
    anchor: 'null as string | null',
    // The letters typed so far, and when the last one was typed.
    typed: "''",
    typedAt: '0',
    // The first settle scrolls the list to the stop.
    first: 'true',
    // The choice the list was drawn with, which a form's reset puts back.
    firstChoice:
      "(value === undefined ? (defaultValue === undefined || defaultValue === null ? [] : typeof defaultValue === 'string' ? [defaultValue] : [...defaultValue]) : value === null ? [] : typeof value === 'string' ? [value] : [...value]) as string[]",
  },
  // The reset goes through the member's own choice, as a press does, in options order. A list of
  // one choice drawn with nothing chosen goes back to nothing chosen and reports nothing, because
  // its `change` carries a chosen value and a person never clears the choice.
  form: {
    on: 'list',
    reset: `if (multiple) commit(flat.filter((option) => firstChoice.includes(option.value)).map((option) => option.value))
      else if (firstChoice[0] !== undefined) select(firstChoice[0])
      else if (chosen.length > 0) own = []`,
  },
  derived: {
    said: "{ empty: 'No options', ...messages }",
    chosen:
      "value === undefined ? own : value === null ? [] : typeof value === 'string' ? [value] : value",
    flat: "options.flatMap((entry) => ('options' in entry ? entry.options : [entry]))",
    // What the list draws: a group under its heading, or one option on its own.
    rows: "options.map((entry, at) => ('options' in entry ? { key: `group-${at}-${entry.label}`, at, heading: entry.label as string | null, options: entry.options } : { key: entry.value, at, heading: null as string | null, options: [entry] }))",
    empty: 'flat.length === 0',
    describedBy:
      "[ariaDescribedby, empty ? `${uid}-empty` : undefined].filter((each) => each !== undefined).join(' ') || undefined",
    posted: "multiple ? chosen : [chosen[0] ?? '']",
    able: '(option: ListboxOption) => !isDisabled && option.disabled !== true',
    // A list of several choices, built from `options` so it is in options order. The same
    // choice reports nothing.
    commit:
      "(next: string[]) => { if (next.length === chosen.length && next.every((each) => chosen.includes(each))) return; own = next; emit('change', next) }",
    // A person cannot let go of the choice in a list of one choice, so choosing the chosen
    // option again reports nothing.
    select:
      "(choice: string) => { if (chosen.length === 1 && chosen[0] === choice) return; own = [choice]; emit('change', choice) }",
    toggle:
      '(choice: string) => commit(flat.filter((option) => (option.value === choice ? !chosen.includes(choice) : chosen.includes(option.value))).map((option) => option.value))',
    extend:
      '(choices: string[]) => commit(flat.filter((option) => chosen.includes(option.value) || choices.includes(option.value)).map((option) => option.value))',
    // Every enabled option, or none once every one is chosen. A disabled option keeps what it
    // holds, because a person cannot change it either.
    all: '() => { const every = flat.filter(able).every((option) => chosen.includes(option.value)); commit(flat.filter((option) => (able(option) ? !every : chosen.includes(option.value))).map((option) => option.value)) }',
    // An agent names an option by its value; one that names none is refused.
    known:
      '(choice: string) => { if (!flat.some((option) => option.value === choice)) throw new Error(`"${choice}" is not an option of this list.`) }',
    // The options the keys move among, in the order they are drawn.
    optionsOf: `(box: HTMLElement): HTMLElement[] => Array.from(box.querySelectorAll<HTMLElement>('${ENABLED}'))`,
    valueOf: "(option: Element): string => option.getAttribute('data-listbox-option') ?? ''",
    // The words an option is found by when a reader types: its label, without its description.
    labelOf:
      "(option: Element): string => (option.querySelector('[data-listbox-part=\"label\"]')?.textContent ?? '').toLocaleLowerCase()",
    // Where the stop is: where focus placed it, while that option is drawn. Else the first
    // chosen option, else the first option.
    stopOf: `(box: HTMLElement): HTMLElement | null => { const found = optionsOf(box); const now = placed ? found.find((option) => option.getAttribute('tabindex') === '0') : undefined; return now ?? found.find((option) => option.getAttribute('aria-selected') === 'true') ?? found[0] ?? null }`,
    // Exactly one `tabindex="0"` among the options, and none on a disabled option. The
    // attribute is compared before it is written, so an option already in place is left alone.
    rove: `(box: HTMLElement, stop: HTMLElement | null) => { for (const option of Array.from(box.querySelectorAll<HTMLElement>('${OPTION}'))) { if (option.getAttribute('aria-disabled') === 'true') { option.removeAttribute('tabindex'); continue } const wanted = option === stop ? '0' : '-1'; if (option.getAttribute('tabindex') !== wanted) option.setAttribute('tabindex', wanted) } }`,
    // Scrolls the list, and only the list, so the option is in view. The first option of a
    // group brings its heading, and the first and last options the list's inset.
    reveal: `(box: HTMLElement, option: HTMLElement) => { const group = option.parentElement?.closest<HTMLElement>('[data-listbox-part="group"]'); const head = group !== null && group !== undefined && group.querySelector('${OPTION}') === option ? group : option; const top = head === box.firstElementChild ? 0 : head.offsetTop; const every = box.querySelectorAll('${OPTION}'); const bottom = every[every.length - 1] === option ? box.scrollHeight : option.offsetTop + option.offsetHeight; if (top < box.scrollTop) box.scrollTop = top; else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight }`,
    moveTo:
      '(box: HTMLElement, option: HTMLElement) => { rove(box, option); option.focus({ preventScroll: true }); reveal(box, option) }',
    // Runs when the options or the choice change. It keeps one tab stop, scrolls the list to
    // the stop the first time, and keeps focus in the list when the option that had it leaves
    // the document, on the option that now has its place. Focus that moved to another element
    // is left there.
    settle: `() => { ${LIST}; if (box === null) return; const active = document.activeElement; const fell = active === null || active === document.body; if (held && !box.contains(active) && !fell) held = false; const found = optionsOf(box); if (held && fell && found.length > 0) { placed = true; moveTo(box, found[Math.min(at, found.length - 1)]!); return } const stop = stopOf(box); rove(box, stop); if (first && stop !== null) reveal(box, stop); first = false }`,
    // The enabled options from one option to another, both included.
    span: '(found: HTMLElement[], from: HTMLElement, to: HTMLElement): string[] => { const a = found.indexOf(from); const b = found.indexOf(to); if (a < 0 || b < 0) return [valueOf(to)]; return found.slice(Math.min(a, b), Math.max(a, b) + 1).map(valueOf) }',
    anchorOf:
      '(found: HTMLElement[], here: HTMLElement): HTMLElement => found.find((option) => valueOf(option) === anchor) ?? here',
    // The next option whose label begins with the letters typed so far. A pause of half a
    // second starts the letters again, and one letter typed again steps through its options.
    find: "(found: HTMLElement[], here: HTMLElement, key: string): HTMLElement | null => { const time = Date.now(); typed = time - typedAt > 500 ? key : typed + key; typedAt = time; const repeated = [...typed].every((letter) => letter === typed[0]); const letters = repeated ? (typed[0] ?? '') : typed; const from = found.indexOf(here); const start = repeated || from < 0 ? from + 1 : from; return [...found.slice(start), ...found.slice(0, start)].find((option) => labelOf(option).startsWith(letters)) ?? null }",
    // Focus says where the stop is, so a press and a key end in the same state.
    focusIn: `(event: FocusEvent) => { ${LIST}; const option = event.target instanceof Element ? event.target.closest<HTMLElement>('${ENABLED}') : null; if (box === null || option === null) return; held = true; placed = true; at = Math.max(0, optionsOf(box).indexOf(option)); rove(box, option) }`,
    // Focus that a person or the page moves to another element is no longer the list's to keep,
    // so a later change that removes the option it was on does not pull it back. Focus that goes
    // nowhere is kept: a browser blurs an option the change removes, with no element to go to.
    focusOut: `(event: FocusEvent) => { ${LIST}; const to = event.relatedTarget; if (box !== null && to instanceof Node && !box.contains(to)) held = false }`,
    keyDown: `(event: KeyboardEvent) => {
      ${LIST}
      const here = event.target instanceof Element ? event.target.closest<HTMLElement>('${ENABLED}') : null
      if (box === null || here === null || event.altKey) return
      const several = box.getAttribute('aria-multiselectable') === 'true'
      const found = optionsOf(box)
      const from = found.indexOf(here)
      if (event.ctrlKey || event.metaKey) {
        if (!several || event.key.toLowerCase() !== 'a') return
        event.preventDefault()
        all()
        return
      }
      let to: HTMLElement | null | undefined = null
      switch (event.key) {
        case 'ArrowDown':
          to = found[from + 1]
          break
        case 'ArrowUp':
          to = from > 0 ? found[from - 1] : null
          break
        case 'Home':
          to = found[0]
          break
        case 'End':
          to = found[found.length - 1]
          break
        case ' ':
          if (!several) select(valueOf(here))
          else if (event.shiftKey) extend(span(found, anchorOf(found, here), here))
          else {
            anchor = valueOf(here)
            toggle(valueOf(here))
          }
          break
        case 'Enter':
          if (several) return
          select(valueOf(here))
          break
        default:
          if (event.key.length !== 1) return
          to = find(found, here, event.key.toLocaleLowerCase())
          if (to === null) {
            event.preventDefault()
            return
          }
      }
      event.preventDefault()
      if (to === null || to === undefined) return
      const moves = event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End'
      if (several && event.shiftKey && moves) {
        const start = anchorOf(found, here)
        anchor = valueOf(start)
        extend(span(found, start, to))
      }
      moveTo(box, to)
    }`,
    // A press chooses in a list of one choice and toggles in a list of several; with Shift it
    // chooses the run from the anchor.
    press: `(event: MouseEvent) => {
      ${LIST}
      const option = event.target instanceof Element ? event.target.closest<HTMLElement>('${ENABLED}') : null
      if (box === null || option === null) return
      if (box.getAttribute('aria-multiselectable') !== 'true') {
        select(valueOf(option))
        return
      }
      const found = optionsOf(box)
      if (event.shiftKey && anchor !== null) {
        extend(span(found, anchorOf(found, option), option))
        return
      }
      anchor = valueOf(option)
      toggle(valueOf(option))
    }`,
  },
  // The spec's `agent` fence. An action goes through the member's own choice, as a press does.
  agent: {
    on: 'list',
    state: {
      value: 'flat.filter((option) => chosen.includes(option.value)).map((option) => option.value)',
      options:
        'flat.map((option) => ({ id: option.value, label: option.label, ...(option.disabled === true ? { disabled: true } : {}) }))',
      multiple: 'multiple',
      disabled: 'isDisabled',
      invalid: 'invalid',
    },
    actions: {
      choose: {
        argument: 'id',
        run: `(() => {
          known(value)
          if (multiple) extend([value])
          else select(value)
        })()`,
      },
      toggle: {
        argument: 'id',
        run: `(() => {
          if (!multiple) throw new Error('A list of one choice has no toggle; choose an option.')
          known(value)
          toggle(value)
        })()`,
      },
    },
  },
  effects: [
    // After mount, when options are added or removed, and when an option is chosen or
    // disabled, which moves the stop.
    { run: 'settle()', mutation: ['list'], attributes: ['aria-selected', 'aria-disabled'] },
  ],
  template: el(
    'div',
    {
      part: 'root',
      class: ['root'],
      attrs: {
        'data-size': 'size',
        'data-invalid': flag('invalid'),
        'data-disabled': flag('isDisabled'),
        ...identity('Listbox'),
      },
    },
    [
      el(
        'ul',
        {
          part: 'list',
          ref: 'list',
          class: ['list'],
          attrs: {
            id: 'id',
            role: lit('listbox'),
            'aria-multiselectable': when('multiple', 'true'),
            'aria-label': 'ariaLabel',
            'aria-labelledby': 'ariaLabelledby',
            'aria-describedby': 'describedBy',
            'aria-required': 'ariaRequired',
            'aria-invalid': when('invalid', 'true'),
            'aria-disabled': when('isDisabled', 'true'),
            // A list with no option is the tab stop itself; a disabled list is never one.
            tabindex: when('empty && !isDisabled', "'0'"),
            'data-listbox-part': lit('list'),
          },
          on: {
            focusin: run('focusIn($event)'),
            focusout: run('focusOut($event)'),
            keydown: run('keyDown($event)'),
            click: run('press($event)'),
          },
        },
        [
          each('rows', 'row', 'row.key', [
            cond(
              'row.heading !== null',
              [
                // The heading names the group, so its options are announced under it.
                el(
                  'li',
                  {
                    part: 'group',
                    class: ['group'],
                    attrs: { role: lit('presentation'), 'data-listbox-part': lit('group') },
                  },
                  [
                    el(
                      'span',
                      {
                        class: ['groupLabel'],
                        attrs: { id: '`${uid}-group-${row.at}`', role: lit('presentation') },
                      },
                      [text('row.heading')],
                    ),
                    el(
                      'ul',
                      {
                        class: ['groupList'],
                        attrs: {
                          role: lit('group'),
                          'aria-labelledby': '`${uid}-group-${row.at}`',
                        },
                      },
                      [each('row.options', 'option', 'option.value', [optionNode('option')])],
                    ),
                  ],
                ),
              ],
              [each('row.options', 'option', 'option.value', [optionNode('option')])],
            ),
          ]),
        ],
      ),
      cond('empty', [
        el('p', { part: 'empty', class: ['empty'], attrs: { id: '`${uid}-empty`' } }, [
          text('said.empty'),
        ]),
      ]),
      cond('name !== undefined', [
        each('posted', 'posting', 'posting', [
          el('input', {
            attrs: {
              type: lit('hidden'),
              name: 'name',
              value: 'posting',
              disabled: 'isDisabled || undefined',
            },
          }),
        ]),
      ]),
    ],
  ),
  states: [
    { name: 'one choice — nothing chosen', props: { options: VIEWS, ...VIEW } },
    {
      name: 'one choice — an option chosen',
      props: { options: VIEWS, defaultValue: 'waiting', ...VIEW },
    },
    {
      name: 'several choices — nothing chosen',
      props: { multiple: true, options: COLUMNS, ...EXPORT },
      expect: { 'data-size': 'md' },
    },
    {
      name: 'several choices — three chosen',
      props: {
        multiple: true,
        options: COLUMNS,
        defaultValue: ['id', 'subject', 'status'],
        ...EXPORT,
      },
    },
    {
      name: 'groups',
      props: { multiple: true, options: GROUPED, defaultValue: ['subject'], ...EXPORT },
    },
    {
      name: 'descriptions and a disabled option',
      props: { options: DESCRIBED, 'aria-label': 'Format' },
    },
    {
      name: 'a long list — the chosen option in view',
      props: { options: REGIONS, defaultValue: 'sydney', 'aria-label': 'Region' },
    },
    {
      name: 'empty',
      props: { multiple: true, options: [], messages: { empty: 'No columns to add' }, ...EXPORT },
    },
    {
      name: 'small',
      props: { size: 'sm', options: VIEWS, defaultValue: 'mine', ...VIEW },
      expect: { 'data-size': 'sm' },
    },
    {
      name: 'large',
      props: { size: 'lg', options: VIEWS, defaultValue: 'mine', ...VIEW },
      expect: { 'data-size': 'lg' },
    },
    {
      name: 'invalid',
      props: { multiple: true, invalid: true, options: COLUMNS, ...EXPORT },
      expect: { 'data-invalid': '' },
    },
    {
      name: 'disabled',
      props: {
        multiple: true,
        disabled: true,
        options: COLUMNS,
        defaultValue: ['subject'],
        ...EXPORT,
      },
      expect: { 'data-disabled': '' },
    },
    {
      name: 'via FormField — the field label names the list',
      many: {
        within: {
          member: 'FormField',
          props: {
            label: 'Columns to export',
            description: 'The file has one column for each.',
            required: true,
          },
        },
        each: [{ props: { multiple: true, options: COLUMNS, defaultValue: ['id'] } }],
      },
      expect: { 'data-kind': 'group' },
    },
    {
      name: 'long labels at a narrow width',
      many: {
        within: { element: 'div', class: ['harness'] },
        each: [{ props: { options: LONG, defaultValue: 'archive', 'aria-label': 'Unit' } }],
      },
    },
  ],
})
