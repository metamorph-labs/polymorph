/**
 * The segmented date and time field, described once for the members that
 * draw one: TimeInput, DatePicker, DateRangePicker and MonthInput.
 *
 * The React members render React Aria's segments (`date-segments.tsx`). A
 * described member, and the React MonthInput, which React Aria cannot draw
 * without a day, render the engine's segment model
 * (`@polymorph/engine`'s `fieldSegments`, `stepSegment`, `typeIntoSegment`,
 * `eraseSegment`) over a draft it holds, so every framework's field orders,
 * steps and fills its segments the same way. The builders here return the
 * nodes and the derived values a field needs; a member's description holds
 * them, as a chart holds the chart frame's (`chart-frame.ts`).
 */

import { cond, each, el, flag, lit, run, text, when, type Expr, type Node } from './dsl'

/**
 * The engine's date field functions an expression may call. A renderer
 * imports each from its foundation, which re-exports the engine.
 */
export const DATE_FIELD_HELPERS: readonly string[] = [
  // The values an agent sets, read from their ISO 8601 text.
  'agentDate',
  'agentDateRange',
  'agentDateTime',
  'agentMonth',
  'agentTime',
  'calendarDateOf',
  'dateFieldDraft',
  'dateFieldValue',
  'dateOutOfBounds',
  'fieldSegments',
  'eraseSegment',
  // Text that arrives as one insertion, read whole and spread over the segments.
  'insertedText',
  'isSegmentText',
  'monthDraft',
  'monthFieldValue',
  'monthOutOfBounds',
  'segmentValueText',
  'stepSegment',
  'timeDraft',
  'timeFieldValue',
  'typeIntoSegment',
  'typeTextIntoSegments',
]

/**
 * A calendar day's name, as React Aria writes it: the date, with `Today`,
 * `selected` and the first or last day that can be chosen said in words. The
 * words are English, which React Aria localizes, so a calendar in another
 * language names a day by its date alone rather than in two languages; the
 * cell's `aria-selected` and the day's `aria-current` say the same there. A
 * `derived` helper, which reads `english`, `minValue` and `maxValue` from the
 * member's scope: Calendar's grid and DateRangePicker's range grid hold it.
 */
export const DAY_NAME: Expr = `(date: zag.DateValue, text: string, today: boolean, selected: boolean) => {
      if (!english) return text
      const said = today ? (selected ? \`Today, \${text} selected\` : \`Today, \${text}\`) : selected ? \`\${text} selected\` : text
      if (minValue !== undefined && date.compare(minValue) === 0) return \`\${said}, First available date\`
      if (maxValue !== undefined && date.compare(maxValue) === 0) return \`\${said}, Last available date\`
      return said
    }`

/**
 * The locale a field or a calendar reads: the caller's `locale`, else `en-US`
 * until the member mounts and the browser's language after, which
 * `browserLanguage` holds. A server render has no browser, so its markup is in
 * `en-US`; a hydrated member's first render must be the server's, and the
 * browser's language arrives after mount, as React Aria's default locale does.
 */
export const LANGUAGE: Expr = "locale ?? browserLanguage ?? 'en-US'"

/** The browser's language, which `readBrowserLanguage` sets once the member mounts. */
export const BROWSER_LANGUAGE: Readonly<Record<string, Expr>> = {
  browserLanguage: 'undefined as string | undefined',
}

/**
 * The effect that reads the browser's language once the member has mounted.
 * `rebuild` makes the draft again for it, for a field whose draft follows the
 * locale's clock (a 12-hour draft holds a day period); the reader cannot have
 * typed before mount, so the draft is still the supplied value's.
 */
export const readBrowserLanguage = (rebuild?: Expr): { run: Expr } => ({
  run:
    rebuild === undefined
      ? 'browserLanguage = globalThis.navigator?.language'
      : `(browserLanguage = globalThis.navigator?.language), locale === undefined && (${rebuild})`,
})

/** A segmented field a member holds: its draft, its options and what it does with a new draft. */
export interface SegmentField {
  /** The `state` value that holds the draft (`draft`, `startDraft`). */
  draft: string
  /** The `derived` value that holds the field's options (`DateFieldOptions`). */
  options: string
  /** The `derived` function the field calls with each new draft, which stores it and reports it. */
  commit: string
  /** The `derived` value that holds the segments (`fieldSegments` over the draft). */
  segments: string
  /** The `derived` value that holds the keyboard handler, which the builder writes. */
  keys: string
  /** The `derived` value that holds the text-input handler, which the builder writes. */
  input: string
  /** The `derived` value that holds the reader of text inserted whole, which the builder writes. */
  text: string
  /** Whether the reader may edit the segments; a read-only or disabled field moves focus and edits nothing. */
  editable: Expr
  /**
   * Whether the field is disabled, by its prop or by a disabled `<fieldset>` around it (the
   * member's `isDisabled`): its segments then say so and are no tab stop.
   */
  disabled: Expr
  /** Whether the field is read-only, for `aria-readonly`, when the member has the prop. */
  readOnly?: Expr
  /** Whether the field's value is invalid, for each segment's `aria-invalid`. */
  invalid: Expr
  /** A statement Alt+ArrowDown runs in a segment (DatePicker opens its calendar), or none. */
  open?: Expr
}

/** The type of one of a field's segments, written so a description's function can name it. */
const SEGMENT = 'ReturnType<typeof fieldSegments>[number]'

/**
 * The values every segmented field reads, once per member: a segment's name
 * for assistive software, and the move between segments. The segments a
 * reader moves among are every segment of the member's group, so ArrowRight
 * at the end of a range's start moves into its end.
 */
export const SEGMENT_SHARED: Readonly<Record<string, Expr>> = {
  // The segment's part, as the locale names it ("hour", "AM/PM"): its name inside the field's.
  segmentName: `(type: string): string => { try { return new Intl.DisplayNames(language, { type: 'dateTimeField' }).of(type) ?? type } catch { return type } }`,
  // Focus moves to the segment `step` places away in the field's group, staying put at either end.
  moveSegment: `(from: EventTarget | null, step: number): void => { if (!(from instanceof HTMLElement)) return; const all = [...(from.closest('[role="group"]')?.querySelectorAll<HTMLElement>('[data-segment]') ?? [])]; all[all.indexOf(from) + step]?.focus() }`,
}

/**
 * A field's keyboard and text handlers, as `derived` functions over its
 * draft. ArrowLeft and ArrowRight move between segments (reversed in a
 * right-to-left document). ArrowUp and ArrowDown step the segment, wrapping
 * at its ends. A digit, or a day period's first letter, types into it and
 * moves on once nothing more could fit. Backspace and Delete erase its last
 * digit, and in an empty segment move back. A read-only or disabled field
 * moves focus and edits nothing. `typed` is what the reader has typed into the
 * focused segment since it took focus, which the member holds.
 *
 * Text that arrives as one insertion of several characters (a paste, a drop,
 * dictated words, a keyboard's suggestion) is read whole by the engine's
 * `typeTextIntoSegments` and spread over the segments from the focused one.
 * `group` is for a member whose fields the text runs through, a range's start
 * and end: every field in reading order, and the statement that writes
 * `next.drafts`, one draft per field. Without it the field is the only one,
 * and its `commit` takes the draft. Focus moves to the last segment written.
 */
export function segmentHandlers(
  field: SegmentField,
  group?: { fields: readonly SegmentField[]; write: Expr },
): Record<string, Expr> {
  const fields = group?.fields ?? [field]
  const write = group?.write ?? `${field.commit}(next.drafts[0] ?? ${field.draft})`
  const drafts = fields.map((each) => `{ draft: ${each.draft}, options: ${each.options} }`)
  const step = `(event.key === 'ArrowRight') === (getComputedStyle(event.currentTarget as HTMLElement).direction !== 'rtl') ? 1 : -1`
  const type = `(key: string): void => { const next = typeIntoSegment(${field.draft}, segment.type, typed, key, ${field.options}); typed = next.typed; ${field.commit}(next.draft); if (next.advance) moveSegment(event.currentTarget, 1) }`
  return {
    [field.keys]: [
      `(event: KeyboardEvent, segment: ${SEGMENT}): void => {`,
      "if (segment.type === 'literal') return;",
      ...(field.open === undefined
        ? []
        : [
            `if (event.altKey && event.key === 'ArrowDown') { event.preventDefault(); ${field.open}; return }`,
          ]),
      `if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); typed = ''; moveSegment(event.currentTarget, ${step}); return }`,
      "if (event.ctrlKey || event.metaKey || event.key === 'Tab') return;",
      `const editable = ${field.editable};`,
      `if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); typed = ''; if (editable) ${field.commit}(stepSegment(${field.draft}, segment.type, event.key === 'ArrowUp' ? 1 : -1, ${field.options})); return }`,
      `if (event.key === 'Backspace' || event.key === 'Delete') { event.preventDefault(); typed = ''; if (!editable) return; if (${field.draft}[segment.type] === undefined) moveSegment(event.currentTarget, -1); else ${field.commit}(eraseSegment(${field.draft}, segment.type, ${field.options})); return }`,
      `if (event.key.length !== 1) return;`,
      'event.preventDefault();',
      `if (editable) (${type})(event.key)`,
      '}',
    ].join(' '),
    // Text that arrives without a key a keyboard names. The browser's own insertion is always
    // stopped, so a segment never shows text the field did not write. More than one character is
    // read whole. One character (a phone's keyboard) is typed, and so is each character of a
    // composition's text, which is never read whole (`isSegmentText`).
    [field.input]: [
      `(event: Event, segment: ${SEGMENT}): void => {`,
      'event.preventDefault();',
      `if (segment.type === 'literal' || !(${field.editable})) return;`,
      `const data = insertedText(event as InputEvent);`,
      `if (isSegmentText(data, (event as InputEvent).inputType)) { ${field.text}(data, segment.type, event.currentTarget); return }`,
      `for (const key of data) { const next = typeIntoSegment(${field.draft}, segment.type, typed, key, ${field.options}); typed = next.typed; ${field.commit}(next.draft); if (next.advance) { moveSegment(event.currentTarget, 1); break } }`,
      '}',
    ].join(' '),
    [field.text]: [
      `(text: string, type: Exclude<${SEGMENT}['type'], 'literal'>, from: EventTarget | null): void => {`,
      `const next = typeTextIntoSegments(text, [${drafts.join(', ')}], { field: ${fields.indexOf(field)}, type });`,
      "typed = '';",
      `${write};`,
      'moveSegment(from, next.move)',
      '}',
    ].join(' '),
  }
}

/**
 * A press on a field that has a calendar, DatePicker's or DateRangePicker's,
 * as the React members take it through React Aria's field press
 * (`date-picker.md`, A11y): `derived` functions over the member's `field`,
 * `panel`, `sheetPanel`, `sheeting` and popover `api`, its form block's
 * `isDisabled`, and the `pressed` state, which says the open calendar was
 * opened by a press on the field.
 *
 * A press between or around the segments puts focus in a segment, by the
 * React member's rule (`pressedSegment` in `DatePicker.tsx`), which is React
 * Aria's field press counting segments only: the last segment before the
 * pressed point, else the last one inside the pressed element, and from there
 * back to the first of the empty segments before it. A press on a segment
 * focuses it, as the browser does.
 * Either press then opens the calendar, unless it is on one of the field's
 * buttons or the field is disabled. Focus stays where the press put it, so the
 * reader can type at once, except in the sheet, which covers the field and
 * takes focus onto the calendar's day, as the calendar button's press does.
 * Alt+ArrowDown in a segment opens the calendar onto its focused day, and
 * moves focus to that day while the calendar is open.
 */
export const CALENDAR_PRESS: Readonly<Record<string, Expr>> = {
  pressSegment: [
    '(event: MouseEvent): void => {',
    'const target = event.target as Element;',
    "if (isDisabled || event.button !== 0 || target.closest('[data-segment], button') !== null) return;",
    'event.preventDefault();',
    "const all = [...(field?.querySelectorAll<HTMLElement>('[data-segment]') ?? [])];",
    'const before = all.filter((segment) => (segment.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0).at(-1);',
    'const inside = all.filter((segment) => target.contains(segment)).at(-1);',
    'const chosen = before ?? inside;',
    'if (chosen === undefined) return;',
    'let at = all.indexOf(chosen);',
    "while (at > 0 && all[at]?.hasAttribute('data-placeholder') && all[at - 1]?.hasAttribute('data-placeholder')) at -= 1;",
    'all[at]?.focus()',
    '}',
  ].join(' '),
  pressOpen: [
    '(event: MouseEvent): void => {',
    "if (isDisabled || api.open || (event.target as Element).closest('button') !== null) return;",
    'pressed = !sheeting;',
    'api.setOpen(true)',
    '}',
  ].join(' '),
  openCalendar: [
    '(): void => {',
    'if (isDisabled) return;',
    'if (!api.open) { api.setOpen(true); return }',
    '(sheetPanel ?? panel)?.querySelector<HTMLElement>(\'[tabindex="0"]\')?.focus()',
    '}',
  ].join(' '),
}

/**
 * The popover machine's side of `CALENDAR_PRESS`. An open a press began
 * leaves focus where it is; every other open hands focus to the calendar's
 * focused day. The field is not outside the calendar: a press on a segment or
 * between them, or focus that moves among the field's segments and buttons,
 * keeps it open. A press on the clear button closes it, as a press outside
 * does, and the calendar button toggles it, as the machine's trigger.
 */
export const CALENDAR_PRESS_CONTEXT: Readonly<Record<string, Expr>> = {
  autoFocus: '!pressed',
  onPointerDownOutside:
    "(event) => ((target) => target instanceof Element && field?.contains(target) === true && target.closest('button') === null && event.preventDefault())(event.detail.originalEvent.target)",
  onFocusOutside:
    '(event) => ((target) => target instanceof Node && field?.contains(target) === true && event.preventDefault())(event.detail.originalEvent.target)',
}

/** The popover machine's event for `CALENDAR_PRESS`: an open a press began ends when the calendar closes. */
export const CALENDAR_PRESS_EVENTS = {
  onOpenChange: { run: '!details.open && (pressed = false)' },
} as const

/** The field's handlers for `CALENDAR_PRESS`. */
export const CALENDAR_PRESS_ON = {
  mousedown: { run: 'pressSegment($event)' },
  click: { run: 'pressOpen($event)' },
} as const

/**
 * What a segment says to assistive software as its value: its text, or the
 * member's word for an empty segment, `say.empty`, which every member that
 * draws a segment row holds.
 */
const VALUE_TEXT = 'segment.placeholder ? say.empty : segment.text'

/**
 * A field's segments, in the locale's order, each a spinbutton, with the
 * locale's separators between them as hidden text, drawn with the member's
 * recipe's `segments`, `segment` and `separator`. `key` tells a member's two
 * fields apart (a range's `start` and `end`), and `half` names the field
 * inside the member's group, before each segment's part. `valueText` is what
 * a segment says as its value, when the member words it itself (MonthInput's
 * `segmentValueText`).
 */
export function segmentRow(
  field: SegmentField,
  options: {
    key: string
    half?: Expr
    attrs?: Readonly<Record<string, Expr>>
    valueText?: Expr
  },
): Node {
  const part = 'segmentName(segment.type)'
  return el('div', { part: 'segments', class: ['segments'], attrs: options.attrs ?? {} }, [
    each(
      field.segments,
      'segment',
      `\`${options.key}-\${segment.type}-\${at}\``,
      [
        cond(
          "segment.type === 'literal'",
          [
            el(
              'span',
              { part: 'separator', class: ['separator'], attrs: { 'aria-hidden': lit('true') } },
              [text('segment.text')],
            ),
          ],
          [
            el(
              'div',
              {
                part: 'segment',
                class: ['segment'],
                attrs: {
                  role: lit('spinbutton'),
                  id: `\`\${uid}-${options.key}-\${segment.type}\``,
                  // The segment's part ("hour"), read after the field's name where one is referenced.
                  'aria-label':
                    options.half === undefined ? part : `\`\${${options.half}}, \${${part}}\``,
                  'aria-labelledby': when(
                    'ariaLabelledby',
                    `\`\${ariaLabelledby} \${uid}-${options.key}-\${segment.type}\``,
                  ),
                  'aria-describedby': 'ariaDescribedby',
                  'aria-valuenow': 'segment.placeholder ? undefined : segment.value',
                  'aria-valuemin': 'segment.min',
                  'aria-valuemax': 'segment.max',
                  'aria-valuetext': options.valueText ?? VALUE_TEXT,
                  'aria-required': when('ariaRequired', lit('true')),
                  ...(field.readOnly === undefined
                    ? {}
                    : { 'aria-readonly': when(field.readOnly, lit('true')) }),
                  'aria-disabled': when(field.disabled, lit('true')),
                  'aria-invalid': when(field.invalid, lit('true')),
                  // Editable text, so a phone shows its keyboard; the handlers write every change.
                  contenteditable: `(${field.editable}) ? 'true' : undefined`,
                  inputmode: "segment.type === 'dayPeriod' ? undefined : 'numeric'",
                  spellcheck: lit('false'),
                  tabindex: `(${field.disabled}) ? undefined : '0'`,
                  'data-segment': 'segment.type',
                  'data-placeholder': flag('segment.placeholder'),
                  'data-disabled': flag(field.disabled),
                },
                on: {
                  focus: run("typed = ''"),
                  keydown: run(`${field.keys}($event, segment)`),
                  beforeinput: run(`${field.input}($event, segment)`),
                },
              },
              [text('segment.text')],
            ),
          ],
        ),
      ],
      'at',
    ),
  ])
}
