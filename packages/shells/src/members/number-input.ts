import { BROWSER_LANGUAGE, LANGUAGE, readBrowserLanguage } from '../date-field'
import { cond, describeMember, el, flag, identity, lit, member, run, text } from '../dsl'

/** Whether a press landed on a control, read from the event's path (as Input reads it). */
const onControl =
  "$event.composedPath().some((node) => 'nodeName' in node && ['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA'].includes(String(node.nodeName)))"

/** A deal's value in whole US dollars, as a sales product writes it. */
const DEAL = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }

/** The machine's value is the field's text; the member's is a number, and `null` for empty. */
const asText = (value: string) =>
  `(${value} === undefined ? undefined : ${value} === null ? '' : String(${value}))`

/** The machine's event behind a callback: `INPUT.CHANGE` is typing, a step is `INPUT.ARROW_UP` and the like. */
const CAUSE = 'service.event.current().type'

/**
 * Reports a committed number as React's `onChange` does: `null` for the empty
 * field, never `NaN`, and nothing when it is the number last reported.
 */
const report = (number: string) =>
  `((next) => next === committed || ((committed = next), emit('change', next)))(Number.isNaN(${number}) ? null : ${number})`

/** An affix: static text beside the value, hidden because it is not part of the value. */
const affix = (prop: string) =>
  cond(`${prop} !== undefined`, [
    el('span', { part: 'affix', class: ['affix'], attrs: { 'aria-hidden': lit('true') } }, [
      text(prop),
    ]),
  ])

/**
 * NumberInput (`design/components/number-input.md`): a parsed, formatted
 * number. Zag's machine owns the text, the formatting and the keys (the
 * arrows step, Home and End go to the rails). The field stays a textbox, as
 * the spec's contract has it, so the range attributes a spinbutton would carry
 * are left off it; the value is in the field's text. It carries no role
 * description: React Aria's "number field" is said in the page's locale, and
 * the machine's fixed "numberfield" could not be. The steppers are named by
 * `messages`, which the machine takes as its translations.
 *
 * `change` reports committed numbers, never drafts: typed text commits on blur
 * and Enter, a step commits as it fires, and text that does not read as one
 * whole figure in the field's locale restores the last committed number. A
 * currency field takes text that writes its currency another way (its code
 * where the field writes its symbol): the machine reads only its own format's
 * marks, refuses an insertion that holds another and cannot read one that
 * reached the field without asking (an insertion the browser makes with no
 * `beforeinput`), so the member takes those marks out of the text
 * (`withoutOtherCurrency`): out of an insertion before the machine sees it,
 * and out of any text the machine took, which it gives the machine again. The
 * locale is `locale` when it is given, else the browser's, after mount, as
 * React Aria's is. The machine holds the text uncontrolled, because a
 * draft such as `1.` or a lone `-` is not a number a parent could hold; the
 * member keeps the committed number and moves the machine to a controlled
 * `value` when the parent changes it, or back when the parent keeps its own.
 */
export default describeMember({
  member: 'NumberInput',
  dir: 'controls',
  recipe: 'controls/number-input',
  types: {
    NumberFormat:
      "{ style?: 'decimal' | 'percent' | 'currency'; currency?: string; currencyDisplay?: 'symbol' | 'narrowSymbol' | 'code' | 'name'; maximumFractionDigits?: number }",
    NumberInputMessages: '{ increment?: string; decrement?: string }',
  },
  defaults: { size: lit('md'), disabled: 'false', readOnly: 'false', invalid: 'false' },
  derived: {
    // The steppers' names, the machine's own English words by default.
    say: "{ increment: 'increment value', decrement: 'decrease value', ...messages }",
    // The field's locale: `locale` when it is given, else `en-US` until the member mounts and the
    // browser's language after.
    language: LANGUAGE,
    // The machine reads and writes the text in the locale only when it has a format: without one
    // it reads with `parseFloat`, which takes `1,234.50` as 1, and writes the bare number. An
    // empty format is the locale's plain number, as React Aria's default is.
    formatting: 'format ?? {}',
    // Text inserted with a mark of the field's currency that its format does not write: the
    // member inserts it with those marks taken out, where the machine would refuse it whole.
    takeFigure:
      "(event: Event): void => { const field = event.target; if (!(field instanceof HTMLInputElement) || !(event instanceof InputEvent) || event.data === null) return; const figure = withoutOtherCurrency(event.data, language, formatting); if (figure === event.data) return; event.preventDefault(); field.setRangeText(figure, field.selectionStart ?? field.value.length, field.selectionEnd ?? field.value.length, 'end'); field.dispatchEvent(new Event('input', { bubbles: true })) }",
  },
  state: {
    ...BROWSER_LANGUAGE,
    // The number last committed: the parent's `value` when it controls one.
    committed: 'value === undefined ? (defaultValue ?? null) : value',
    // The text typed since the last commit, so a commit can tell empty from unparseable.
    draft: "''",
  },
  // A form's reset commits the first number as an agent's number is committed: the machine holds
  // it and the member reports it unless it is the number last reported. The machine's own reset,
  // which also runs for a field drawn inside its form, puts back the same number, so the two
  // report one change between them.
  form: {
    on: 'control',
    first: 'value ?? defaultValue ?? null',
    reset: `if (first === null) api.clearValue(); else api.setValue(first); ${report('(first ?? NaN)')}`,
  },
  machine: {
    of: 'number-input',
    context: {
      defaultValue: asText('(value === undefined ? defaultValue : value)'),
      min: 'min',
      max: 'max',
      step: 'step',
      locale: 'language',
      formatOptions: 'formatting',
      disabled: 'isDisabled',
      readOnly: 'readOnly',
      invalid: 'invalid',
      required: 'ariaRequired',
      // The wheel does not step the value, as the spec decides.
      allowMouseWheel: 'false',
      // The caller's id names the field, and the steppers' `aria-controls` follow it.
      ids: 'id === undefined ? undefined : { input: id }',
      // The steppers' names, in the member's words.
      translations: '{ incrementLabel: say.increment, decrementLabel: say.decrement }',
    },
    events: {
      // Typing is a draft. A blur or Enter commits through `onValueCommit`, and the
      // member's own move to a controlled value reports nothing. Anything else is a step.
      // Text that reached the field with a mark of its currency that its format does not write
      // (an insertion with no `beforeinput`) goes back to the machine without that mark.
      onValueChange: {
        run: `${CAUSE} === 'INPUT.CHANGE' ? ((figure) => figure === details.value ? (draft = details.value) : service.send({ type: 'INPUT.CHANGE', value: figure, hint: 'set' }))(withoutOtherCurrency(details.value, language, formatting)) : ['INPUT.BLUR', 'INPUT.ENTER', 'VALUE.SET', 'VALUE.CLEAR'].includes(${CAUSE}) || ${report('details.valueAsNumber')}`,
      },
      // An empty field commits `null`. Text that does not read as one whole figure in the
      // field's locale restores the last committed number: in American English the machine
      // would read `1.234,50` as 1.2345.
      onValueCommit: {
        run: `((typed) => ((draft = ''), typed.trim() !== '' && (Number.isNaN(details.valueAsNumber) || !readsAsFigure(typed, language, format)) ? (committed === null ? api.clearValue() : api.setValue(committed)) : ${report('details.valueAsNumber')}))(draft)`,
      },
    },
  },
  // The spec's `agent` fence. An agent commits a number as a typed commit does: the machine
  // holds it within `min` and `max`, and the member reports it only when it differs from the
  // committed number. The machine reports nothing for a value the member sets itself, so the
  // action reports. A read-only field refuses both actions.
  agent: {
    on: 'control',
    state: {
      value: 'committed',
      disabled: 'isDisabled',
      invalid: 'invalid',
      readonly: 'readOnly',
    },
    actions: {
      set: {
        argument: 'number',
        run: `(() => {
          if (readOnly) throw new Error('The field is read-only.')
          const next = Math.min(Math.max(value, min ?? -Infinity), max ?? Infinity)
          api.setValue(next);
          ${report('next')}
        })()`,
      },
      clear: `(() => {
        if (readOnly) throw new Error('The field is read-only.')
        api.clearValue();
        ${report('NaN')}
      })()`,
    },
  },
  effects: [
    // The browser's language, once the member has mounted.
    readBrowserLanguage(),
    // A controlled `value` the parent changed, or kept when the member reported another.
    {
      watch: '[value, committed]',
      mount: false,
      run: 'value === undefined || value === committed || ((committed = value), value === null ? api.clearValue() : api.setValue(value))',
    },
  ],
  template: el(
    'div',
    {
      part: 'field',
      class: ['field'],
      spread: ['api.getRootProps()'],
      attrs: {
        'data-size': 'size',
        'data-disabled': flag('isDisabled'),
        'data-invalid': flag('invalid'),
        'data-readonly': flag('readOnly'),
        ...identity('NumberInput'),
      },
      // A press on the frame focuses the field, except on parts that are controls themselves.
      on: { mousedown: run('($event.preventDefault(), api.focus())', `!(${onControl})`) },
    },
    [
      affix('prefix'),
      el('input', {
        part: 'field',
        ref: 'control',
        class: ['input'],
        spread: ['api.getInputProps()'],
        attrs: {
          name: 'undefined',
          placeholder: 'placeholder',
          role: 'undefined',
          'aria-roledescription': 'undefined',
          'aria-valuemin': 'undefined',
          'aria-valuemax': 'undefined',
          'aria-valuenow': 'undefined',
          'aria-valuetext': 'undefined',
          // The requirement is announced, not enforced: the machine would write the native
          // attribute, and the browser would then stop a submit the page is meant to check.
          required: 'undefined',
          'aria-label': 'ariaLabel',
          'aria-labelledby': 'ariaLabelledby',
          'aria-describedby': 'ariaDescribedby',
          'aria-required': 'ariaRequired',
        },
        on: {
          beforeinput: run('takeFigure($event)'),
          blur: { emit: 'blur', args: ['$event'] },
          focus: { emit: 'focus', args: ['$event'] },
        },
      }),
      affix('suffix'),
      // Down then up, as a number line reads. Not drawn under readOnly: a value that cannot be edited cannot be stepped.
      cond('!readOnly', [
        el('div', { class: ['steppers'] }, [
          el(
            'button',
            { part: 'stepper', class: ['stepper'], spread: ['api.getDecrementTriggerProps()'] },
            [member('Icon', { name: lit('down'), size: 'size' })],
          ),
          el(
            'button',
            { part: 'stepper', class: ['stepper'], spread: ['api.getIncrementTriggerProps()'] },
            [member('Icon', { name: lit('up'), size: 'size' })],
          ),
        ]),
      ]),
      // The plain number under `name`, so a server never receives "$1,234.56".
      cond('name !== undefined', [
        el('input', {
          attrs: {
            type: lit('hidden'),
            name: 'name',
            value: "committed ?? ''",
            disabled: 'isDisabled || undefined',
          },
        }),
      ]),
    ],
  ),
  states: [
    {
      name: 'rest md',
      many: {
        within: { member: 'FormField', props: { label: 'Agents on this plan' } },
        each: [{ props: { placeholder: '0' } }],
      },
    },
    {
      name: 'with value',
      props: { defaultValue: 5, min: 1, step: 1, 'aria-label': 'Agents on this plan' },
      expect: { 'data-size': 'md' },
    },
    {
      name: 'at the rail',
      props: { defaultValue: 1, min: 1, 'aria-label': 'Agents on this plan' },
    },
    {
      name: 'currency',
      props: {
        defaultValue: 29,
        format: { style: 'currency', currency: 'USD' },
        'aria-label': 'Price per seat',
      },
    },
    {
      name: 'a currency written as its code',
      props: {
        defaultValue: 29,
        format: { style: 'currency', currency: 'USD', currencyDisplay: 'code' },
        'aria-label': 'Price per seat',
      },
    },
    {
      name: 'percent',
      props: { defaultValue: 0.9, format: { style: 'percent' }, 'aria-label': 'CSAT target' },
    },
    {
      // A deal's value in a product that sells in US dollars: the field writes it as the product
      // does, whatever the page's or the browser's language.
      name: 'locale — en-US, the product’s own',
      props: { defaultValue: 184000, format: DEAL, locale: 'en-US', 'aria-label': 'Deal value' },
    },
    {
      // The same figure in German: a point between thousands, the symbol after the number.
      name: 'locale — de-DE',
      props: { defaultValue: 184000, format: DEAL, locale: 'de-DE', 'aria-label': 'Deal value' },
    },
    {
      // The same figure in Indian English: the thousands, then groups of two (lakhs).
      name: 'locale — en-IN',
      props: { defaultValue: 184000, format: DEAL, locale: 'en-IN', 'aria-label': 'Deal value' },
    },
    {
      name: 'affixed',
      props: { suffix: 'hrs', defaultValue: 4, 'aria-label': 'First response within' },
    },
    {
      name: 'sm',
      props: { size: 'sm', 'aria-label': 'Agents on this plan' },
      expect: { 'data-size': 'sm' },
    },
    {
      name: 'invalid',
      props: { invalid: true, 'aria-label': 'Agents on this plan' },
      expect: { 'data-invalid': '' },
    },
    {
      name: 'disabled',
      props: { disabled: true, defaultValue: 5, 'aria-label': 'Agents on this plan' },
      expect: { 'data-disabled': '' },
    },
    {
      name: 'readOnly',
      props: { readOnly: true, defaultValue: 5, 'aria-label': 'Agents on this plan' },
      expect: { 'data-readonly': '' },
    },
  ],
})
