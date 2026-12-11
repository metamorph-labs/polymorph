/**
 * The lawful alternatives a red rule's message names, read back as data.
 *
 * Every message names its answers in code spans of three shapes
 * (`advice.ts`): a member `<Name prop=…>`, a prop `name={…}`, and a token
 * `--pm-…` or `var(--pm-…)`. A report on a Vue file writes a prop in template
 * syntax (`:name="…"`, `@event="…"`), which reads as the same prop, and a
 * report on an Angular file writes a member by its selector (`<pm-inline>` is
 * `Inline`, and a part drawn on its own element by the element and its mark,
 * `<tr pmTableRow>`) and a prop as a binding (`[name]="…"`, `(event)="…"`).
 * This reads those spans, so the MCP server's `validate` can hand an agent
 * `{ member, prop, token, rung }` instead of a sentence to parse. Reading the
 * message, rather than a second structure each rule fills in, means the two
 * cannot disagree: whatever the message says is exactly what the structure
 * holds.
 *
 * Each span is read whole by `answersIn`: the member, every prop written on it
 * and each prop's value. `answers.test.ts` holds every one a report can make to
 * the registry, so an answer naming a prop its member lacks, or a value the
 * prop does not take, fails the suite.
 *
 * What was found is never in one of those shapes. A message quotes the
 * offending element bare (`on <Button>`), and the offending value or package
 * in a span no answer has the shape of (`className`, `12px`, `framer-motion`).
 */

export interface Alternative {
  /** A member of the vocabulary, `Table.Row` for a part. */
  member?: string
  /** A prop, on `member` when both are named together. */
  prop?: string
  /** A `--pm-*` custom property. */
  token?: string
  /**
   * The rung of the exception ladder (`docs/rules.md`) the answer is on: 1 for
   * the vocabulary as it is, 2 for a scope, 3 for a patch, 4 for a zone, 5 for
   * a promotion. `null` for the vocabulary's own rules, which no rung answers:
   * there the answer is to fix the code.
   */
  rung: number | null
}

/** One prop an answer writes, read back from the syntax it is written in. */
export interface AnswerProp {
  /** The prop as the React member declares it: `gap`, and `onClick` for `@click` or `(click)`. */
  name: string
  /** The name as the span writes it, without a template's marks: `gap`, `click`. */
  written: string
  /** The value: a string's text, an expression's source, or `null` for a bare attribute. */
  value: string | null
  /** Whether `value` is an expression (`{4}`, `:gap="4"`, `[gap]="4"`) rather than text. */
  expression: boolean
}

/**
 * One code span of a message read whole as an answer: the member, every prop
 * written on it with its value, and the token. `alternativesIn` keeps the
 * first prop of each; the law that holds every answer to the registry
 * (`answers.test.ts`) reads them all.
 */
export interface Answer {
  /**
   * The member or part: `Inline`, `Table.Row`. An Angular span names it by its
   * selector, read as its class name: `pm-tabs-content` is `TabsContent`, and
   * `<tr pmTableRow>` is `TableRow`.
   */
  member?: string
  /** The props the span writes, on `member` when it names one. */
  props: AnswerProp[]
  /** A `--pm-*` custom property the span names. */
  token?: string
  /** The span as written. */
  span: string
  /** The sentence of the message the span is in, counted from 0. */
  sentence: number
}

const TOKEN = /^(?:var\()?(--pm-[a-z0-9]+(?:-[a-z0-9]+)*)\)?$/
const PROP = /^(?:[:@]|\[|\()?([a-zA-Z][\w-]*)[\])]?=/

/** A member an Angular selector names: `pm-data-table` is `DataTable`. */
const fromSelector = (selector: string): string =>
  selector
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
const SPAN = /`([^`]+)`/g

/** `click` -> `onClick`: the event prop a listener is. */
const eventProp = (event: string): string => `on${event.charAt(0).toUpperCase()}${event.slice(1)}`

/** The end of a braced value that opens at `open`, or -1. */
function closingBrace(text: string, open: number): number {
  let depth = 0
  for (let at = open; at < text.length; at += 1) {
    if (text[at] === '{') depth += 1
    else if (text[at] === '}' && --depth === 0) return at
  }
  return -1
}

/**
 * The attributes written from `at` on, in JSX (`gap={4}`, `size="sm"`,
 * `wrap`), a Vue template (`:gap="4"`, `@click="save"`) or an Angular template
 * (`[gap]="4"`, `(click)="save()"`), up to the end of the tag or of the text.
 * Angular's mark of a part drawn on its own element (`pmTableRow`) is the
 * part's name, not a prop, and is returned apart. An elision (`…`) is skipped.
 */
function readProps(text: string, at: number): { props: AnswerProp[]; part: string | null } {
  const props: AnswerProp[] = []
  let part: string | null = null
  let index = at
  for (;;) {
    index += /^[\s…]*/.exec(text.slice(index))?.[0].length ?? 0
    const attribute = /^(?:(:|v-bind:)|(@|v-on:)|(\[)|(\())?([a-zA-Z][\w.-]*)([\])])?/.exec(
      text.slice(index),
    )
    if (attribute === null) return { props, part }
    const [whole, bound, listener, bracket, paren, name] = attribute as unknown as [
      string,
      string | undefined,
      string | undefined,
      string | undefined,
      string | undefined,
      string,
    ]
    index += whole.length
    const event = listener !== undefined || paren !== undefined
    const expression = bound !== undefined || bracket !== undefined || event
    let value: string | null = null
    let braced = false
    if (text[index] === '=' && text[index + 1] === '"') {
      const close = text.indexOf('"', index + 2)
      if (close === -1) return { props, part }
      value = text.slice(index + 2, close)
      index = close + 1
    } else if (text[index] === '=' && text[index + 1] === '{') {
      const close = closingBrace(text, index + 1)
      if (close === -1) return { props, part }
      value = text.slice(index + 2, close).trim()
      braced = true
      index = close + 1
    }
    if (!expression && !braced && value === null && /^pm[A-Z]/.test(name)) {
      part = name.slice(2)
      continue
    }
    props.push({
      name: event ? eventProp(name) : name,
      written: name,
      value,
      expression: expression || braced,
    })
  }
}

/** A code span read as an answer, or `null` when it is what was found. */
function readSpan(span: string): Omit<Answer, 'sentence'> | null {
  const text = span.trim()
  const tag = /^<(?:([A-Z][\w.]*)|pm-([a-z][a-z0-9-]*)|([a-z][a-z0-9]*)(?=\s))/.exec(text)
  if (tag) {
    const [whole, written, selector, element] = tag
    const { props, part } = readProps(text, whole.length)
    // A plain element is an answer only as the element a part is drawn on: `<tr pmTableRow>`.
    if (element !== undefined && part === null) return null
    const member = written ?? (selector !== undefined ? fromSelector(selector) : (part as string))
    const token = /--pm-[a-z0-9]+(?:-[a-z0-9]+)*/.exec(text)?.[0]
    return { member, props, ...(token ? { token } : {}), span: text }
  }
  const token = TOKEN.exec(text)
  if (token) return { props: [], token: token[1] as string, span: text }
  if (PROP.test(text)) {
    const { props } = readProps(text, 0)
    return { props: props.slice(0, 1), span: text }
  }
  return null
}

/**
 * Where each sentence of `message` ends: at a full stop followed by a space
 * and a capital, a code span or a tag, outside code spans.
 */
function sentenceEnds(message: string): number[] {
  // A span's inside is hidden, and its backticks kept, so a sentence may start with one.
  const masked = message.replace(SPAN, (span) => `\`${'x'.repeat(span.length - 2)}\``)
  return [...masked.matchAll(/\.\s+(?=[A-Z`<])/g)].map((match) => match.index + 1)
}

/** The sentences of `message`, in order, as `answersIn` counts them. */
export function sentencesOf(message: string): string[] {
  const ends = [...sentenceEnds(message), message.length]
  return ends.map((end, index) => message.slice(index === 0 ? 0 : ends[index - 1], end).trim())
}

/** The sentence each character of `message` is in. */
function sentenceAt(message: string): (index: number) => number {
  const ends = sentenceEnds(message)
  return (index) => ends.filter((end) => end <= index).length
}

/** Every answer `message` names, each span read whole, in the order it names them. */
export function answersIn(message: string): Answer[] {
  const sentence = sentenceAt(message)
  const found: Answer[] = []
  for (const match of message.matchAll(SPAN)) {
    const read = readSpan(match[1] as string)
    if (read !== null) found.push({ ...read, sentence: sentence(match.index) })
  }
  return found
}

/**
 * The rung a token named on its own is on. Application code writes a
 * `var(--pm-…)` only inside a `<Bespoke>` zone, so for an application rule a
 * bare token is a zone's answer. Where it explains a prop (`It is space step 4
 * (--pm-space-4): write gap={4}`), the prop is the rung-1 answer beside it.
 */
const TOKEN_RUNG = 4

/** The rung a member answer is on: the ladder's own primitives are its rungs. */
function memberRung(member: string, prop: string | undefined): number {
  if (member === 'Bespoke' || member === 'ThirdParty') return 4
  if (member === 'DensityScope' || member === 'ToneScope') return 2
  if (prop === 'patch') return 3
  return 1
}

/**
 * The alternatives in `message`, in the order it names them. `climb` is the
 * rule's entry in `RULE_CLIMB`: empty means the rule protects the vocabulary
 * itself, and its answers are on no rung.
 */
export function alternativesIn(message: string, climb: readonly number[]): Alternative[] {
  const laddered = climb.length > 0
  const found: Alternative[] = []
  const add = (alternative: Alternative) => {
    const same = found.some(
      (existing) =>
        existing.member === alternative.member &&
        existing.prop === alternative.prop &&
        existing.token === alternative.token &&
        existing.rung === alternative.rung,
    )
    if (!same) found.push(alternative)
  }

  for (const { member, props, token } of answersIn(message)) {
    const prop = props[0]?.written
    if (member !== undefined) {
      add({
        member,
        ...(prop ? { prop } : {}),
        ...(token ? { token } : {}),
        rung: laddered ? memberRung(member, prop) : null,
      })
    } else if (token !== undefined) {
      add({ token, rung: laddered ? TOKEN_RUNG : null })
    } else if (prop !== undefined) {
      add({ prop, rung: laddered ? 1 : null })
    }
  }

  // A rung the message names with nothing in a span, such as promotion: the
  // answer is a change to the vocabulary, not a name to write.
  if (laddered) {
    for (const [, rung] of message.replace(SPAN, '').matchAll(/\(rung (\d)\)/g)) {
      const number = Number(rung)
      if (!found.some((alternative) => alternative.rung === number)) add({ rung: number })
    }
  }
  return found
}
