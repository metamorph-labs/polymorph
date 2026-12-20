import type { ForcedState } from './frame-look'

/**
 * Hover, focus and pressed, drawn in the specimen frame without a pointer or a key.
 *
 * A states fixture reaches every state a prop can set, and none of these three: a stylesheet
 * draws them on `:hover`, `:focus-visible` and `:active`, which only a person's pointer or key
 * turns on. So the frame copies each rule that names one of those pseudo-classes, right after the
 * rule, in the same layer and under the same conditions, with the pseudo-class written as an
 * attribute of the same weight (`[data-pm-force-hover]`). It then puts the attribute on every
 * control of the gallery. A real hover is on the element and on each element around it, so the
 * copy matches an element marked, or one that holds one (`:has`), as the pseudo-class does.
 *
 * The copies match nothing while no element is marked, except a copy under `:not()`, which
 * matches what its rule matches already. The rules themselves are never changed.
 */

/** The attribute each forced pseudo-class is written as. */
export const FORCE_ATTRIBUTES = {
  hover: 'data-pm-force-hover',
  active: 'data-pm-force-active',
  focus: 'data-pm-force-focus',
} as const

const HOVER = `[${FORCE_ATTRIBUTES.hover}]`
const ACTIVE = `[${FORCE_ATTRIBUTES.active}]`
const FOCUS = `[${FORCE_ATTRIBUTES.focus}]`

/** The pseudo-classes a copy rewrites, each with what it is written as. */
const REWRITES: readonly [RegExp, string][] = [
  [/:hover(?![\w-])/g, `:is(${HOVER}, :has(${HOVER}))`],
  [/:active(?![\w-])/g, `:is(${ACTIVE}, :has(${ACTIVE}))`],
  [/:focus-within(?![\w-])/g, `:is(${FOCUS}, :has(${FOCUS}))`],
  [/:focus-visible(?![\w-])/g, FOCUS],
  [/:focus(?![\w-])/g, FOCUS],
]

const NAMES_STATE = /:(?:hover|active|focus|focus-visible|focus-within)(?![\w-])/

/** A selector with each forced pseudo-class written as its attribute, or `null` when it names none. */
export function forcedSelector(selector: string): string | null {
  if (!NAMES_STATE.test(selector)) return null
  return REWRITES.reduce((text, [pattern, written]) => text.replace(pattern, written), selector)
}

/** A rule that holds rules: a sheet, an at-rule, or a style rule with nested rules. */
interface RuleList {
  cssRules: CSSRuleList
  insertRule(rule: string, index?: number): number
}

const holdsRules = (rule: CSSRule): rule is CSSRule & RuleList =>
  'cssRules' in rule && typeof (rule as Partial<RuleList>).insertRule === 'function'

/** The rules a copy has been made for, and the copies, so a list is walked again safely. */
const seen = new WeakSet<CSSRule>()

/** Adds a copy after each rule of a list that names a forced pseudo-class, at every depth. */
function copyRules(list: RuleList): void {
  for (let index = 0; index < list.cssRules.length; index += 1) {
    const rule = list.cssRules[index] as CSSRule
    if (seen.has(rule)) continue
    seen.add(rule)
    if (rule instanceof CSSStyleRule) {
      const selector = forcedSelector(rule.selectorText)
      if (selector !== null) {
        const body = rule.cssText.slice(rule.cssText.indexOf('{'))
        try {
          list.insertRule(`${selector} ${body}`, index + 1)
          const copy = list.cssRules[index + 1]
          if (copy !== undefined) seen.add(copy)
          index += 1
        } catch {
          // A copy the engine does not parse, such as `:has()` inside `:has()`, is left out.
        }
      }
    }
    if (holdsRules(rule)) copyRules(rule)
  }
}

/** Copies the forced rules of every stylesheet the document holds now. */
export function copyForcedRules(document: Document): void {
  for (const sheet of document.styleSheets) {
    try {
      copyRules(sheet)
    } catch {
      // A sheet from another origin cannot be read. The frame's own sheets are all its origin's.
    }
  }
}

/** Whether a person can reach an element with the keyboard: what can be hovered, focused, pressed. */
const reachable = (element: HTMLElement): boolean =>
  element.tabIndex >= 0 &&
  !element.hasAttribute('disabled') &&
  element.getAttribute('aria-disabled') !== 'true'

/**
 * Marks every control inside `root` as `state`, and unmarks the rest: pressed is hovered too, as
 * a pointer's press is. `null` unmarks everything.
 */
export function markForced(root: Element, state: ForcedState | null): void {
  const names: string[] =
    state === null
      ? []
      : state === 'hover'
        ? [FORCE_ATTRIBUTES.hover]
        : state === 'pressed'
          ? [FORCE_ATTRIBUTES.hover, FORCE_ATTRIBUTES.active]
          : [FORCE_ATTRIBUTES.focus]
  const all = Object.values(FORCE_ATTRIBUTES)
  for (const element of root.querySelectorAll<HTMLElement>('*')) {
    const marked = names.length > 0 && reachable(element)
    for (const name of all) {
      const wanted = marked && names.includes(name)
      if (wanted && !element.hasAttribute(name)) element.setAttribute(name, '')
      else if (!wanted && element.hasAttribute(name)) element.removeAttribute(name)
    }
  }
}

/**
 * Keeps `root` drawn in `state`: copies the rules once, again when a stylesheet arrives, and marks
 * the controls again whenever the gallery draws new ones. Returns the function that stops it and
 * unmarks every control.
 */
export function holdForced(
  document: Document,
  root: Element,
  state: ForcedState | null,
): () => void {
  if (state === null) {
    markForced(root, null)
    return () => {}
  }
  copyForcedRules(document)
  markForced(root, state)
  let scheduled = false
  const again = () => {
    if (scheduled) return
    scheduled = true
    requestAnimationFrame(() => {
      scheduled = false
      copyForcedRules(document)
      markForced(root, state)
    })
  }
  const sheets = new MutationObserver(again)
  sheets.observe(document.head, { childList: true, subtree: true, characterData: true })
  const drawn = new MutationObserver(again)
  drawn.observe(root, { childList: true, subtree: true })
  return () => {
    sheets.disconnect()
    drawn.disconnect()
    markForced(root, null)
  }
}
