import { cond, describeMember, each, el, flag, identity, lit, run, text, when } from '../dsl'

/** Every write path goes through this, so `change` only ever reports digits. */
const sanitize = (raw: string) => `(${raw}).replace(/\\D/g, '').slice(0, length)`

/** The keys that would move the caret, which stays at the end. */
const CARET_KEYS = "['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']"

/**
 * OTPInput (`design/components/otp-input.md`): a one-time code drawn as cells
 * over one real, invisible input.
 *
 * One input, not one per cell: the code is one value with one name, one tab
 * stop and one label, platform autofill writes one value into one input, and
 * FormField's `<label for>` has one target. So no machine draws it; Zag's pin
 * input renders an input per cell, which is the shape the spec rejects. The
 * cells are drawn from the value and hidden from assistive technology. The
 * caret stays at the end: the keys that would move it do nothing, and a press
 * or a selection anywhere puts it back.
 *
 * The handlers live in script, where the input's own type is known: each
 * reads the event's input and writes the sanitized code back to it, so a
 * filtered keystroke never stays on screen, as React's controlled input has it.
 *
 * The code is a secret, so the template binds no `value`: Vue writes a bound
 * value into the `value` attribute too, where the code would be in the page's
 * markup. An effect writes it through the property (`writeSecret`) on mount
 * and on each change the caller makes.
 */
export default describeMember({
  member: 'OTPInput',
  dir: 'controls',
  recipe: 'controls/otp-input',
  types: {
    OTPLength: "NonNullable<OTPInputProps['length']>",
  },
  defaults: { length: '6', invalid: 'false', disabled: 'false' },
  statics: { controlKind: lit('field') },
  state: {
    uncontrolled: sanitize("defaultValue ?? ''"),
    focused: 'false',
  },
  // A reset reports the change and never `complete`: it is not a code a person finished typing,
  // and an app may verify from there. The first code is written to the field as the reset runs,
  // because the form convention keeps what a secret field shows then (`keepSecrets` in the engine)
  // and the effect that writes the code runs after it.
  form: {
    on: 'field',
    first: sanitize("value ?? defaultValue ?? ''"),
    reset:
      "if (first !== code) { uncontrolled = first; writeSecret(field, first); emit('change', first) }",
  },
  derived: {
    code: sanitize('value ?? uncontrolled'),
    // When full, the caret cell is the last one: a focused control shows focus somewhere.
    caretIndex: 'code.length === length ? length - 1 : code.length',
    cells: 'Array.from({ length }, (_, index) => index)',
    // `complete` fires once, after `change`, when the code becomes full.
    commit:
      "(next: string) => ((before: string) => (uncontrolled = next, next !== before && emit('change', next), next.length === length && before.length < length && emit('complete', next)))(code)",
    // Text that arrives whole, more than one digit at once (a drop, the code a keyboard's
    // suggestion or autofill writes), replaces the code, as a paste does; a typed digit is added
    // at the end.
    entered: `(next: string) => ((added: string) => (added.length > 1 ? added : ${sanitize('next')}))(next.startsWith(code) ? ${sanitize('next.slice(code.length)')} : '')`,
    receive: `(event: Event) => ((input: HTMLInputElement) => (commit(entered(input.value)), (input.value = code)))(event.target as HTMLInputElement)`,
    // A pasted code fills from the first cell and replaces what was there.
    receivePaste: `(event: ClipboardEvent) => (event.preventDefault(), commit(${sanitize("event.clipboardData?.getData('text') ?? ''")}), ((event.target as HTMLInputElement).value = code))`,
    pinCaret:
      '(event: Event) => ((node: HTMLInputElement) => (node.selectionStart !== code.length || node.selectionEnd !== code.length) && node.setSelectionRange(code.length, code.length))(event.currentTarget as HTMLInputElement)',
  },
  effects: [{ watch: 'code', run: 'writeSecret(field, code)' }],
  // The spec's `agent` fence. The code is read only so the bridge keeps it out of every
  // output: it is secret, and no action writes it, because a person types the code they were sent.
  agent: {
    on: 'field',
    state: { value: 'code', disabled: 'isDisabled', invalid: 'invalid' },
    actions: {},
    secret: ['value'],
  },
  template: el(
    'div',
    {
      class: ['root'],
      attrs: {
        'data-invalid': flag('invalid'),
        'data-disabled': flag('isDisabled'),
        ...identity('OTPInput'),
      },
    },
    [
      el('input', {
        part: 'field',
        ref: 'field',
        class: ['input'],
        attrs: {
          type: lit('text'),
          disabled: 'isDisabled',
          name: 'name',
          id: 'id',
          inputmode: lit('numeric'),
          autocomplete: lit('one-time-code'),
          // A code must never be corrected (PasswordInput's list).
          spellcheck: lit('false'),
          autocapitalize: lit('off'),
          autocorrect: lit('off'),
          // No `maxlength`: the browser would cut text that arrives whole before its digits are
          // read. Every write is cut at `length` instead.
          'aria-label': 'ariaLabel',
          'aria-labelledby': 'ariaLabelledby',
          'aria-describedby': 'ariaDescribedby',
          'aria-required': 'ariaRequired',
          'aria-invalid': when('invalid', 'true'),
        },
        on: {
          input: run('receive($event)'),
          paste: run('receivePaste($event)'),
          keydown: run('$event.preventDefault()', `${CARET_KEYS}.includes($event.key)`),
          // Every way a selection changes puts the caret back at the end.
          select: run('pinCaret($event)'),
          mouseup: run('pinCaret($event)'),
          keyup: run('pinCaret($event)'),
          focus: run('(focused = true, pinCaret($event))'),
          blur: run('focused = false'),
        },
      }),
      // The drawn cells, one character each. The caret cell is marked only while the field
      // holds focus. A digit is keyed by its value, so a replaced digit plays its entrance.
      each('cells', 'index', 'index', [
        el(
          'span',
          {
            part: 'cell',
            class: ['cell'],
            attrs: {
              'aria-hidden': lit('true'),
              'data-filled': flag('code[index] !== undefined'),
              'data-caret': flag('focused && index === caretIndex'),
            },
          },
          [
            cond('code[index] !== undefined', [
              each('[code[index]]', 'digit', '`${index}-${digit}`', [
                el('span', { class: ['digit'] }, [text('digit')]),
              ]),
            ]),
          ],
        ),
      ]),
    ],
  ),
  states: [
    {
      name: 'empty — six cells, no placeholder dots',
      props: { 'aria-label': 'Verification code' },
      expect: { 'data-invalid': null, 'data-disabled': null },
    },
    {
      name: 'four — the other length real code systems use',
      props: { length: 4, 'aria-label': 'Verification code' },
    },
    {
      name: 'partial — the code so far, the caret riding the tail',
      props: { defaultValue: '42', 'aria-label': 'Verification code' },
    },
    {
      name: 'full — read-complete',
      props: { defaultValue: '428051', 'aria-label': 'Verification code' },
    },
    {
      name: 'invalid — the code is wrong, not a digit',
      props: { invalid: true, defaultValue: '428051', 'aria-label': 'Verification code' },
      expect: { 'data-invalid': '' },
    },
    {
      name: 'disabled',
      props: { disabled: true, 'aria-label': 'Verification code' },
      expect: { 'data-disabled': '' },
    },
    {
      name: 'via FormField — one label, one honest target',
      many: {
        within: {
          member: 'FormField',
          props: { label: 'Verification code', error: 'That code didn’t match.' },
        },
        each: [{ props: { defaultValue: '428051' } }],
      },
    },
  ],
})
