/**
 * The media features a view answers in place of the browser: reduced motion asked for, and forced
 * colours (with the more contrast that comes with them). A page cannot set what the browser says
 * of the person's settings, so the frame answers for it in the two places a page asks.
 *
 * - A stylesheet asks in its `@media` rules. While a view is on, each rule that names one of these
 *   features has its condition written again with the view's answer in place of the feature
 *   (`simulatedMedia`), where it stands in the sheet, so the cascade keeps its order. A rule is
 *   given its own condition back when the view is turned off.
 * - A script asks `matchMedia`. The frame's `matchMedia` answers a query that names one of these
 *   features as the view says, and tells each list it handed out when its answer changes, as the
 *   browser does when a person changes the setting. The motion engine reads reduced motion so.
 *
 * Every other feature, such as the width, is the browser's own answer.
 */

/** What the frame answers for the person's settings while views are on. */
export interface Simulated {
  /** `prefers-reduced-motion: reduce`. */
  reducedMotion: boolean
  /** `forced-colors: active`, and `prefers-contrast: more`, which a forced palette is. */
  forcedColors: boolean
}

export const NOT_SIMULATED: Simulated = { reducedMotion: false, forcedColors: false }

/**
 * A feature that every screen matches and one that none does. `grid` is 0 for a bitmap screen,
 * which every screen is, and its negation reads the same in every engine, so `not` keeps its sense.
 */
const ALWAYS = '(grid: 0)'
const NEVER = '(grid: 1)'

/** A feature in a condition: its name and, in the form `(name: value)`, its value. */
const FEATURE =
  /\(\s*(prefers-reduced-motion|forced-colors|prefers-contrast)\s*(?::\s*([a-z-]+)\s*)?\)/gi

/** Whether a media condition names a feature a view answers. */
export const namesSimulated = (condition: string): boolean => {
  FEATURE.lastIndex = 0
  return FEATURE.test(condition)
}

/** The value each feature has while its view is on. A feature named alone asks for it. */
const ON_VALUE: Record<string, string> = {
  'prefers-reduced-motion': 'reduce',
  'forced-colors': 'active',
  'prefers-contrast': 'more',
}

/**
 * A media condition with the view's answer in place of each feature it answers: a feature the view
 * makes true is written as one that always matches, and one it makes false as one that never
 * does. A feature whose view is off is left to the browser.
 */
export function simulatedMedia(condition: string, on: Simulated): string {
  return condition.replace(FEATURE, (whole, name: string, value: string | undefined) => {
    const feature = name.toLowerCase()
    const answered = feature === 'prefers-reduced-motion' ? on.reducedMotion : on.forcedColors
    if (!answered) return whole
    const wanted = ON_VALUE[feature]
    return value === undefined || value.toLowerCase() === wanted ? ALWAYS : NEVER
  })
}

const sameAnswer = (a: Simulated, b: Simulated) =>
  a.reducedMotion === b.reducedMotion && a.forcedColors === b.forcedColors

/** Each rule's own condition, kept while a view writes another in its place. */
const conditions = new WeakMap<CSSMediaRule, string>()
/** The condition written in each rule, as written, so an unchanged one is not written again. */
const written = new WeakMap<CSSMediaRule, string>()

/** The rules a sheet holds, or none when the sheet keeps them from the page. */
function rulesOf(sheet: CSSStyleSheet): CSSRuleList | null {
  try {
    return sheet.cssRules
  } catch {
    return null
  }
}

function answerIn(rules: CSSRuleList, on: Simulated): void {
  for (const rule of rules) {
    if (rule instanceof CSSMediaRule) {
      const own = conditions.get(rule) ?? rule.media.mediaText
      if (namesSimulated(own)) {
        conditions.set(rule, own)
        const wanted = simulatedMedia(own, on)
        if ((written.get(rule) ?? own) !== wanted) {
          rule.media.mediaText = wanted
          written.set(rule, wanted)
        }
      }
    }
    if (rule instanceof CSSImportRule) {
      const imported = rule.styleSheet === null ? null : rulesOf(rule.styleSheet)
      if (imported !== null) answerIn(imported, on)
    } else if ('cssRules' in rule && rule.cssRules instanceof CSSRuleList) {
      answerIn(rule.cssRules, on)
    }
  }
}

/** Writes the view's answer into every `@media` rule of the document's sheets that asks. */
export function answerSheets(on: Simulated): void {
  for (const sheet of document.styleSheets) {
    const rules = rulesOf(sheet)
    if (rules !== null) answerIn(rules, on)
  }
}

/** A list `matchMedia` hands out for a query that names a feature a view answers. */
class AnsweredList extends EventTarget {
  onchange: ((this: MediaQueryList, event: MediaQueryListEvent) => unknown) | null = null
  #last: boolean

  constructor(
    readonly media: string,
    private readonly ask: (query: string) => boolean,
  ) {
    super()
    this.#last = ask(media)
  }

  get matches(): boolean {
    return this.ask(this.media)
  }

  addListener(listener: ((this: MediaQueryList, event: MediaQueryListEvent) => unknown) | null) {
    if (listener !== null) this.addEventListener('change', listener as EventListener)
  }

  removeListener(listener: ((this: MediaQueryList, event: MediaQueryListEvent) => unknown) | null) {
    if (listener !== null) this.removeEventListener('change', listener as EventListener)
  }

  /** Tells the list's listeners when its answer has changed since it last told them. */
  check(): void {
    const now = this.matches
    if (now === this.#last) return
    this.#last = now
    const event = new MediaQueryListEvent('change', { matches: now, media: this.media })
    this.onchange?.call(this as unknown as MediaQueryList, event)
    this.dispatchEvent(event)
  }
}

/** What the frame's `matchMedia` answers, and how it is told that the views changed. */
export interface AnsweredMedia {
  /** Answers as `on` says from now on, and tells each list whose answer changes. */
  set(on: Simulated): void
}

/**
 * Puts the frame's own `matchMedia` in place of the browser's: it answers a query that names a
 * feature a view answers as the views say, and hands any other query to the browser.
 */
export function answerMatchMedia(): AnsweredMedia {
  const browser = window.matchMedia.bind(window)
  let on = NOT_SIMULATED
  const lists = new Set<WeakRef<AnsweredList>>()
  const ask = (query: string) => browser(simulatedMedia(query, on)).matches

  const checkAll = () => {
    for (const reference of lists) {
      const list = reference.deref()
      if (list === undefined) lists.delete(reference)
      else list.check()
    }
  }

  window.matchMedia = (query: string): MediaQueryList => {
    if (!namesSimulated(query)) return browser(query)
    const list = new AnsweredList(query, ask)
    lists.add(new WeakRef(list))
    return list as unknown as MediaQueryList
  }

  // A list's answer also changes when the person changes the setting, or the frame's width does.
  for (const query of [
    '(prefers-reduced-motion: reduce)',
    '(forced-colors: active)',
    '(prefers-contrast: more)',
  ]) {
    browser(query).addEventListener('change', checkAll)
  }
  window.addEventListener('resize', checkAll)

  return {
    set(next) {
      if (sameAnswer(on, next)) return
      on = next
      checkAll()
    },
  }
}
