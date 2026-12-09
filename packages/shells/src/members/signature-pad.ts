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
} from '../dsl'

/** A signature as the pad records it: a running line of loops, a stroke under it and a dot. */
const SIGNATURE = [
  {
    points: [
      { x: 0.28, y: 0.32, weight: 0.5 },
      { x: 0.259, y: 0.366, weight: 0.35 },
      { x: 0.249, y: 0.458, weight: 0.24 },
      { x: 0.259, y: 0.574, weight: 0.17 },
      { x: 0.292, y: 0.689, weight: 0.12 },
      { x: 0.35, y: 0.783, weight: 0.14 },
      { x: 0.426, y: 0.839, weight: 0.23 },
      { x: 0.512, y: 0.85, weight: 0.33 },
      { x: 0.597, y: 0.816, weight: 0.41 },
      { x: 0.668, y: 0.747, weight: 0.47 },
      { x: 0.72, y: 0.659, weight: 0.52 },
      { x: 0.746, y: 0.57, weight: 0.57 },
      { x: 0.75, y: 0.497, weight: 0.63 },
      { x: 0.736, y: 0.455, weight: 0.7 },
      { x: 0.713, y: 0.451, weight: 0.77 },
      { x: 0.694, y: 0.484, weight: 0.81 },
      { x: 0.689, y: 0.548, weight: 0.82 },
      { x: 0.706, y: 0.629, weight: 0.81 },
      { x: 0.746, y: 0.711, weight: 0.8 },
      { x: 0.81, y: 0.777, weight: 0.8 },
      { x: 0.89, y: 0.815, weight: 0.8 },
      { x: 0.977, y: 0.818, weight: 0.8 },
      { x: 1.059, y: 0.785, weight: 0.8 },
      { x: 1.125, y: 0.725, weight: 0.8 },
      { x: 1.17, y: 0.65, weight: 0.8 },
      { x: 1.189, y: 0.576, weight: 0.81 },
      { x: 1.187, y: 0.517, weight: 0.83 },
      { x: 1.169, y: 0.487, weight: 0.86 },
      { x: 1.147, y: 0.492, weight: 0.89 },
      { x: 1.131, y: 0.529, weight: 0.9 },
      { x: 1.131, y: 0.593, weight: 0.89 },
      { x: 1.154, y: 0.67, weight: 0.87 },
      { x: 1.202, y: 0.744, weight: 0.85 },
      { x: 1.272, y: 0.8, weight: 0.83 },
      { x: 1.355, y: 0.828, weight: 0.81 },
      { x: 1.441, y: 0.822, weight: 0.8 },
      { x: 1.519, y: 0.783, weight: 0.78 },
      { x: 1.58, y: 0.72, weight: 0.76 },
      { x: 1.618, y: 0.646, weight: 0.75 },
      { x: 1.631, y: 0.577, weight: 0.75 },
      { x: 1.623, y: 0.526, weight: 0.76 },
      { x: 1.603, y: 0.506, weight: 0.79 },
      { x: 1.581, y: 0.519, weight: 0.81 },
      { x: 1.569, y: 0.565, weight: 0.78 },
      { x: 1.575, y: 0.632, weight: 0.7 },
      { x: 1.605, y: 0.709, weight: 0.56 },
      { x: 1.66, y: 0.778, weight: 0.39 },
      { x: 1.734, y: 0.827, weight: 0.27 },
      { x: 1.819, y: 0.845, weight: 0.19 },
    ],
  },
  {
    points: [
      { x: 0.2, y: 0.86, weight: 0.5 },
      { x: 0.39, y: 0.835, weight: 0.35 },
      { x: 0.58, y: 0.811, weight: 0.28 },
      { x: 0.77, y: 0.789, weight: 0.33 },
      { x: 0.96, y: 0.772, weight: 0.4 },
      { x: 1.15, y: 0.76, weight: 0.46 },
      { x: 1.34, y: 0.752, weight: 0.5 },
      { x: 1.53, y: 0.75, weight: 0.52 },
      { x: 1.72, y: 0.751, weight: 0.49 },
      { x: 1.91, y: 0.754, weight: 0.38 },
      { x: 2.1, y: 0.76, weight: 0.27 },
    ],
  },
  { points: [{ x: 1.93, y: 0.36, weight: 0.5 }] },
]

const GERMAN = {
  clear: 'Löschen',
  undo: 'Rückgängig',
  hint: 'Hier unterschreiben',
  empty: 'Nicht unterschrieben',
  signed: 'Unterschrieben',
}

/**
 * SignaturePad (`design/components/signature-pad.md`): a field a person signs
 * with a finger, a pen or a mouse. The value is the strokes, in units of the
 * pad's height. The engine records a pointer's samples
 * (`drawSignatureStroke`), draws each stroke's outline
 * (`signatureStrokePath`) and gives the box the ink is drawn in
 * (`signatureView`), which the React member uses too, so a stroke drawn here
 * is the value a React pad records. No machine fits it, as no substrate fits
 * the React member: pointer events with capture, written here as handlers.
 *
 * The first pointer draws and any other is ignored. A release, or a cancel,
 * ends the stroke and reports every stroke the pad then holds. Undo and Clear
 * move focus to the surface when they empty the pad, because the pressed
 * Button has just become disabled.
 */
export default describeMember({
  member: 'SignaturePad',
  dir: 'controls',
  recipe: 'controls/signature-pad',
  types: {
    // Every word the pad writes itself, localized by passing every key or none.
    SignaturePadMessages: `{
      /** The control that removes every stroke: "Clear". */
      clear: string
      /** The control that removes the last stroke: "Undo". */
      undo: string
      /** Shown on the line while the pad is empty: "Sign here". */
      hint: string
      /** Said while the pad holds no stroke: "Not signed". */
      empty: string
      /** Said while it holds one: "Signed". */
      signed: string
    }`,
  },
  statics: { controlKind: lit('group') },
  defaults: {
    size: lit('md'),
    disabled: 'false',
    readOnly: 'false',
    invalid: 'false',
    messages:
      "() => ({ clear: 'Clear', undo: 'Undo', hint: 'Sign here', empty: 'Not signed', signed: 'Signed' })",
  },
  state: {
    // Held while the caller does not hold it, so an uncontrolled pad still reports its strokes.
    mirror: '(defaultValue ?? []) as SignatureStroke[]',
    // The strokes the pad was drawn with, which a form's reset puts back.
    first: '(value ?? defaultValue ?? []) as SignatureStroke[]',
    // The stroke under the pointer, and the pointer drawing it.
    draft: 'null as SignatureDraft | null',
    pointer: 'null as number | null',
  },
  // The strokes are compared as JSON text, so a caller that holds an equal copy hears no change.
  form: {
    on: 'root',
    reset: 'if (JSON.stringify(strokes) !== JSON.stringify(first)) change(first)',
  },
  derived: {
    strokes: 'value ?? mirror',
    signed: 'strokes.length > 0',
    drawn: 'draft === null ? strokes : [...strokes, draft.stroke]',
    view: 'signatureView(drawn, size)',
    statusId: '`${uid}-status`',
    change: "(next: SignatureStroke[]) => { mirror = next; emit('change', next) }",
    // The SVG the ink is drawn in. Positions are read against its box, which is the surface's
    // inside; it is found by its part, because a ref names an HTML element.
    inkBox: '() => surface?.querySelector(\'[data-signature-pad-part="ink"]\') ?? null',
    // A pointer that lifted before this ran cannot be captured; the stroke starts either way.
    press:
      '(event: PointerEvent) => { const box = inkBox(); if (isDisabled || readOnly || pointer !== null || event.button !== 0 || box === null) return; try { (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId) } catch { /* an inactive pointer: nothing to capture */ } pointer = event.pointerId; draft = drawSignatureStroke(null, event, box, view) }',
    move: '(event: PointerEvent) => { const box = inkBox(); if (event.pointerId !== pointer || box === null) return; draft = drawSignatureStroke(draft, event, box, view) }',
    lift: '(event: PointerEvent) => { if (event.pointerId !== pointer) return; const target = event.currentTarget as HTMLElement; if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId); const ended = draft; draft = null; pointer = null; if (ended !== null) change([...strokes, ended.stroke]) }',
    undo: '() => { if (!signed) return; const next = strokes.slice(0, -1); change(next); if (next.length === 0) surface?.focus() }',
    clear: '() => { if (!signed) return; change([]); surface?.focus() }',
  },
  // The spec's `agent` fence. An agent reads whether the pad is signed and clears it, and never
  // signs. Undo and Clear are the pad's own Buttons, so it withholds them, and its own clear
  // leaves focus where it is.
  agent: {
    on: 'surface',
    state: { signed: 'signed', disabled: 'isDisabled', readonly: 'readOnly', invalid: 'invalid' },
    actions: {
      clear: `(() => {
        if (readOnly) throw new Error('The pad is read-only.')
        if (signed) change([])
      })()`,
    },
    withholds: 'root',
  },
  template: el(
    'div',
    {
      part: 'root',
      ref: 'root',
      class: ['root'],
      attrs: {
        'data-size': 'size',
        'data-disabled': flag('isDisabled'),
        'data-invalid': flag('invalid'),
        'data-signed': flag('signed'),
        'data-readonly': flag('readOnly'),
        ...identity('SignaturePad'),
      },
    },
    [
      el(
        'div',
        {
          part: 'surface',
          ref: 'surface',
          class: ['surface'],
          attrs: {
            id: 'id',
            'data-signature-pad-part': lit('surface'),
            role: lit('img'),
            tabindex: when('!isDisabled', lit('0')),
            'aria-label': 'ariaLabelledby === undefined ? label : undefined',
            'aria-labelledby': 'ariaLabelledby',
            'aria-describedby': "[statusId, ariaDescribedby].filter(Boolean).join(' ')",
            'aria-invalid': when('invalid', lit('true')),
            'aria-disabled': when('isDisabled', lit('true')),
            'data-drawing': flag('draft !== null'),
          },
          // The pad's shape, from the engine's table of sizes: the ink's box is drawn in it.
          geometry: { 'aspect-ratio': 'signatureAspect(size)' },
          on: {
            pointerdown: run('press($event)'),
            pointermove: run('move($event)'),
            pointerup: run('lift($event)'),
            pointercancel: run('lift($event)'),
          },
        },
        [
          el(
            'span',
            {
              part: 'baseline',
              class: ['baseline'],
              attrs: { 'data-signature-pad-part': lit('baseline'), 'aria-hidden': lit('true') },
            },
            [
              member('Icon', { name: lit('edit'), size: lit('sm') }),
              cond('!signed && draft === null', [
                el('span', { part: 'hint', class: ['hint'] }, [text('messages.hint')]),
              ]),
            ],
          ),
          el(
            'svg',
            {
              part: 'ink',
              class: ['ink'],
              attrs: {
                'data-signature-pad-part': lit('ink'),
                viewBox: '`0 0 ${view.width} ${view.height}`',
                'aria-hidden': lit('true'),
                focusable: lit('false'),
              },
            },
            [
              each(
                'drawn',
                'stroke',
                'index',
                [el('path', { attrs: { d: 'signatureStrokePath(stroke)' } })],
                'index',
              ),
            ],
          ),
        ],
      ),
      el(
        'span',
        { part: 'status', class: ['status'], attrs: { id: 'statusId', role: lit('status') } },
        [text('signed ? messages.signed : messages.empty')],
      ),
      cond('!readOnly', [
        el(
          'div',
          { part: 'tools', class: ['tools'], attrs: { 'data-signature-pad-part': lit('tools') } },
          [
            member(
              'Button',
              {
                variant: lit('ghost'),
                tone: lit('neutral'),
                size: lit('sm'),
                label: 'messages.undo',
                disabled: 'isDisabled || !signed',
              },
              { on: { click: run('undo()') } },
            ),
            member(
              'Button',
              {
                variant: lit('ghost'),
                tone: lit('neutral'),
                size: lit('sm'),
                label: 'messages.clear',
                disabled: 'isDisabled || !signed',
              },
              { on: { click: run('clear()') } },
            ),
          ],
        ),
      ]),
      // The posted value. A disabled pad posts nothing, as a disabled field does.
      cond('name !== undefined', [
        el('input', {
          attrs: {
            type: lit('hidden'),
            name: 'name',
            value: "signed ? JSON.stringify(strokes) : ''",
            disabled: 'isDisabled',
          },
        }),
      ]),
    ],
  ),
  states: [
    {
      name: 'empty — ready to sign',
      props: { label: 'Signature' },
      expect: { 'data-signed': null, 'data-size': 'md' },
    },
    {
      name: 'signed — a signature drawn',
      props: { label: 'Signature', defaultValue: SIGNATURE },
      expect: { 'data-signed': '' },
    },
    {
      name: 'small — the shape a dense form takes',
      props: { label: 'Signature', size: 'sm' },
      expect: { 'data-size': 'sm' },
    },
    {
      name: 'large — a pad handed to the person who signs',
      props: { label: 'Signature', size: 'lg', defaultValue: SIGNATURE },
      expect: { 'data-size': 'lg', 'data-signed': '' },
    },
    {
      name: 'disabled',
      props: { label: 'Signature', disabled: true, defaultValue: SIGNATURE },
      expect: { 'data-disabled': '' },
    },
    {
      name: 'read-only — a signature already given',
      props: { label: 'Signature', readOnly: true, defaultValue: SIGNATURE },
      expect: { 'data-readonly': '', 'data-signed': '' },
    },
    {
      name: 'invalid — still to sign',
      props: { label: 'Signature', invalid: true },
      expect: { 'data-invalid': '' },
    },
    {
      name: 'localized — the words in German',
      props: { label: 'Unterschrift', messages: GERMAN },
    },
    {
      name: 'in a FormField, in error',
      many: {
        within: {
          member: 'FormField',
          props: { label: 'Signature', error: 'Sign to accept the delivery.' },
        },
        each: [{ props: { label: 'Signature' } }],
      },
    },
  ],
})
