import { unionParts } from '@polymorph/registry/frameworks'

/**
 * Whether a printed TypeScript type is a callback, read from its text.
 *
 * The validator asks it of a screen's inputs and of a member's props on a
 * native platform, the emitters ask it, and the run-time walk asks it of every
 * input and prop it draws. It lives apart from `validate.ts` so the walk loads
 * this and not the validator. `validate.ts` re-exports it.
 */

/**
 * The text without the parentheses around all of it, and without the space
 * `trim` removes inside each pair. Each bracket's closer is found in one pass,
 * so a text of `n` nested pairs costs `n`, not `n²`: a screen declares its
 * input types, and the walk reads them while the screen streams.
 */
export function unwrap(text: string): string {
  const blank = (at: number) => (text[at] as string).trim() === ''
  let start = 0
  let end = text.length - 1
  while (start <= end && blank(start)) start += 1
  while (end >= start && blank(end)) end -= 1
  if (text[start] !== '(') return text.slice(start, end + 1)
  const closes = closers(text, start)
  while (start <= end && text[start] === '(' && closes[start] === end) {
    start += 1
    end -= 1
    while (start <= end && blank(start)) start += 1
    while (end >= start && blank(end)) end -= 1
  }
  return text.slice(start, end + 1)
}

/**
 * For each opening bracket from `from` on, the index of the bracket that closes
 * it as `closingParen` counts them, or -1: brackets of every kind share one
 * depth, and `>` after `=` closes nothing.
 */
function closers(text: string, from: number): Int32Array {
  const closes = new Int32Array(text.length).fill(-1)
  const open: number[] = []
  for (let at = from; at < text.length; at += 1) {
    const char = text[at] as string
    if ('(<{['.includes(char)) open.push(at)
    else if (')}]'.includes(char) || (char === '>' && text[at - 1] !== '=')) {
      const opener = open.pop()
      if (opener !== undefined) closes[opener] = at
    }
  }
  return closes
}

/** The index of the bracket that closes the one at 0, or -1. */
function closingParen(text: string): number {
  let depth = 0
  for (let at = 0; at < text.length; at += 1) {
    const char = text[at] as string
    if ('(<{['.includes(char)) depth += 1
    else if (')}]'.includes(char) || (char === '>' && text[at - 1] !== '=')) {
      depth -= 1
      if (depth === 0) return at
    }
  }
  return -1
}

/** Whether one branch of a printed type is a function type: `(…) => R`, generic or not. */
function isFunctionText(part: string): boolean {
  let text = unwrap(part)
  if (text.startsWith('<')) {
    const end = closingParen(text)
    if (end === -1) return false
    text = text.slice(end + 1).trim()
  }
  if (!text.startsWith('(')) return false
  const end = closingParen(text)
  return (
    end !== -1 &&
    text
      .slice(end + 1)
      .trim()
      .startsWith('=>')
  )
}

/**
 * The names of a written function type's parameters, in order, or `null` when
 * the type is not one function written out: `(ticket: Ticket, value: string)
 * => void` gives `ticket` and `value`. A destructured parameter has no name and
 * is `null` in its place. `null` and `undefined` beside the function are read
 * past, as an optional action's type holds them.
 */
export function parameterNames(type: string): (string | null)[] | null {
  const parts = unionParts(type).filter((part) => part !== 'null')
  const [only] = parts
  if (parts.length !== 1 || only === undefined || !isFunctionText(only)) return null
  let text = unwrap(only)
  if (text.startsWith('<')) text = text.slice(closingParen(text) + 1).trim()
  const inside = text.slice(1, closingParen(text))
  const names: (string | null)[] = []
  let depth = 0
  let start = 0
  for (let at = 0; at <= inside.length; at += 1) {
    const char = inside[at]
    if (char !== undefined && '(<{['.includes(char)) depth += 1
    else if (
      char !== undefined &&
      (')}]'.includes(char) || (char === '>' && inside[at - 1] !== '='))
    )
      depth -= 1
    else if ((char === ',' || char === undefined) && depth === 0) {
      const parameter = inside.slice(start, at).trim()
      start = at + 1
      if (parameter === '') continue
      names.push(/^(?:\.\.\.)?([A-Za-z_$][\w$]*)\??\s*(?::|$)/.exec(parameter)?.[1] ?? null)
    }
  }
  return names
}

/**
 * The parameters a function that calls an action writes after the arguments
 * it passes first: the action's own names for the rest of its parameters, each
 * made apart from `taken`, or none when the action's type is not written out.
 */
export function restParameters(
  type: string | undefined,
  passed: number,
  taken: readonly string[],
): string[] {
  const names = type === undefined ? null : parameterNames(type)
  if (names === null) return []
  const used = new Set(taken)
  return names.slice(passed).map((name, index) => {
    const base = name ?? `argument${index + 1}`
    let written = base
    for (let count = 2; used.has(written); count += 1) written = `${base}${count}`
    used.add(written)
    return written
  })
}

/**
 * React's handler aliases, `ReactEventHandler<T>` and `CompositionEventHandler<T>`
 * among them: each is a function of one DOM event, named rather than written
 * out.
 */
export const EVENT_HANDLER_ALIAS = /^(?:React\.)?[A-Z]\w*EventHandler(?:<.*>)?$/s

/**
 * The function types the vocabulary exports by name, which the registry prints
 * by that name rather than written out. Each is a localization seam, a
 * function of the member's facts that returns words, as TagInput's
 * `removeLabel` is, so a prop of one takes an action. `action-type.test.ts`
 * holds the set to the vocabulary's exported function aliases.
 */
export const VOCABULARY_FUNCTION_ALIASES: ReadonlySet<string> = new Set([
  'CommandSpoken',
  'StatDeltaLabel',
  'StepperSpoken',
  'TagInputCountLabel',
  'TagInputRemovedLabel',
])

/**
 * Whether a printed or written TypeScript type is a function, alone or in a
 * union with `null` or `undefined`: an action among a screen's inputs, an
 * event among a member's props. A union of functions (`DatePicker`'s
 * `onChange`, one per granularity) is an event too, and so is one of React's
 * handler aliases (`EVENT_HANDLER_ALIAS`) or of the vocabulary's function
 * aliases (`VOCABULARY_FUNCTION_ALIASES`). Read from the text, because this
 * half has no compiler; the brackets are tracked, so
 * `(sort: DataTableSort) => void` is one function and `DataTableColumn<Row>[]`
 * none.
 */
export function isActionType(type: string): boolean {
  // A function's result runs to the end of the text: `() => void | Promise<void>`
  // is one function, not a union with a promise.
  if (isFunctionText(type)) return true
  const solid = unionParts(type).filter((part) => part !== 'null')
  return (
    solid.length > 0 &&
    solid.every(
      (part) =>
        isFunctionText(part) ||
        EVENT_HANDLER_ALIAS.test(unwrap(part)) ||
        VOCABULARY_FUNCTION_ALIASES.has(unwrap(part)),
    )
  )
}
