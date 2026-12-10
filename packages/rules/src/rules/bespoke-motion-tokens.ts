import type { Rule } from 'eslint'
import valueParser from 'postcss-value-parser'

import motion from '../../../../design/motion/motion.json' with { type: 'json' }
import { fit } from './advice'
import {
  BINDING,
  boundExpression,
  reportedTemplate,
  withAngularTemplate,
  type AngularBoundAttribute,
  type AngularTextAttribute,
} from './angular'
import { insideBespoke, insideThirdParty } from './jsx'
import { cssProperty, type Declaration } from './layout'
import {
  angularStyle,
  jsxStyle,
  svelteDirectiveStyle,
  svelteStyle,
  vueStyle,
  type LiftedStyle,
} from './lifted-style'
import {
  reportedMarkup,
  withMarkup,
  type SvelteAttribute,
  type SvelteShorthandAttribute,
  type SvelteStyleDirective,
} from './svelte'
import { boundName, reported, withTemplate, type VueAttribute } from './vue'

/**
 * Motion written inside a rung-4 boundary reads the theme's motion tokens.
 *
 * A `<Bespoke>` zone lifts `style`, so a zone may write a transition or an
 * animation. A duration or an easing written as a literal there does not follow
 * the motion temperament: it keeps its length at `expressive` and keeps moving
 * at `none`, where every member stops. So inside a zone, and inside a
 * `<ThirdParty>` boundary that hosts its library, a duration in `transition`,
 * `transition-duration`, `animation` or `animation-duration` is a
 * `var(--pm-motion-duration-*)`, and an easing in `transition`,
 * `transition-timing-function`, `animation` or `animation-timing-function` is a
 * `var(--pm-motion-easing-*)`.
 *
 * A boundary is read as a zone is, because the boundary lifts `style` on the
 * element that holds the library's component, and a transition there leaves
 * the temperament in the same way. A boundary that hosts nothing lifts nothing:
 * `no-raw-styles` reports the `style` there, and this rule says nothing.
 * Outside both, `no-raw-styles` reports every `style`, so this rule says
 * nothing there either.
 *
 * **What is read.** The `style` forms `lifted-style.ts` reads, in TSX, a Vue
 * template, Svelte markup and an Angular template, plus an Angular unit binding
 * (`[style.transition-duration.ms]="300"`). A vendor prefix is read as the
 * property it prefixes. What passes: a zero time, `none`, the CSS-wide
 * keywords, `auto`, any `var()` (its fallback is not read, because the token
 * decides whenever the theme is installed), and whatever is not written out. A
 * shorthand item that reads a custom property other than a motion token has
 * times in no known place, so its times are not read. Delays are not checked,
 * because a delay is a sequencing decision the theme has no token for.
 *
 * **What is not read.** Motion a script starts (`element.animate`, a motion
 * library's props) and whether a zone has a reduced-motion branch. The
 * reviewer checks both (`docs/rules.md`).
 *
 * **The answer.** A duration is named by the duration class whose value at the
 * standard temperament is nearest, read from `design/motion/motion.json`, the
 * file the theme derives the tokens from. An easing is named by its role: a
 * curve that decelerates into place enters, one that accelerates away exits,
 * and any other curve, or one that cannot be read, is `standard`. No rung
 * answers the rule, because the answer is always the token, and nothing is
 * fixed, because the nearest class is a suggestion: a 200ms fade may be a
 * control's or a surface's.
 */

type EasingRole = 'enter' | 'exit' | 'standard'

/** One duration token and its value at the standard temperament, in ms. */
interface DurationToken {
  name: string
  ms: number
}

const STANDARD_SCALE = motion.temperaments.standard.durationScale

/**
 * The duration classes, enter and exit, as the theme derives them
 * (`packages/theme/src/derive.ts`): the base, times the exit ratio for an
 * exit, times the temperament's scale, rounded to the millisecond. In
 * ascending order, so a tie names the shorter first.
 */
export const DURATION_TOKENS: readonly DurationToken[] = Object.entries(motion.durationsMs)
  .flatMap(([name, base]) => [
    { name: `--pm-motion-duration-${name}`, ms: Math.round(base * STANDARD_SCALE) },
    {
      name: `--pm-motion-duration-${name}-exit`,
      ms: Math.round(base * motion.exitRatio * STANDARD_SCALE),
    },
  ])
  .sort((a, b) => a.ms - b.ms)

/** The properties read, by what they hold. */
const SHORTHANDS = new Set(['transition', 'animation'])
const DURATIONS = new Set(['transition-duration', 'animation-duration'])
const TIMING = new Set(['transition-timing-function', 'animation-timing-function'])

/** A whole value that sets no time and no curve of its own. */
const PASSING = new Set(['inherit', 'initial', 'unset', 'revert', 'revert-layer', 'none', 'auto'])

const TIME = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(ms|s)$/i

/** The math functions whose arguments can hold a time. */
const MATH = new Set(['calc', 'min', 'max', 'clamp'])

/** The easing keywords, with the curve each is (`null` for a step). */
const EASING_KEYWORDS: Readonly<Record<string, readonly number[] | null>> = {
  ease: [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
  linear: [0, 0, 1, 1],
  'step-start': null,
  'step-end': null,
}

const EASING_FUNCTIONS = new Set(['cubic-bezier', 'steps', 'linear'])

/** Past this many characters a reported value is shortened, so the message keeps its answer. */
const WRITTEN_LIMIT = 40

/** What the rule finds in one declaration. */
export type MotionFinding =
  | { kind: 'duration'; text: string; ms: number }
  | { kind: 'easing'; text: string; role: EasingRole }

/** A property as the rule reads it: kebab-case, with no vendor prefix. */
function motionProperty(property: string): string {
  return cssProperty(property)
    .toLowerCase()
    .replace(/^-(?:webkit|moz|ms|o)-|^ms-/, '')
}

/** A value's comma-separated items, each without its spaces and comments. */
function items(value: string): valueParser.Node[][] {
  const found: valueParser.Node[][] = [[]]
  for (const node of valueParser(value).nodes) {
    if (node.type === 'div' && node.value === ',') found.push([])
    else if (node.type !== 'space' && node.type !== 'comment') found[found.length - 1]?.push(node)
  }
  return found.filter((item) => item.length > 0)
}

/** The custom property a `var()` reads, lowercased, or `''`. */
function varName(node: valueParser.FunctionNode): string {
  const first = node.nodes.find((child) => child.type === 'word')
  return first?.value.toLowerCase() ?? ''
}

/**
 * Whether a curve decelerates (`enter`), accelerates (`exit`), or neither. A
 * curve whose control points are both on or above the diagonal decelerates,
 * and both on or below it accelerates. A straight line is neither.
 */
export function easingRole(curve: readonly number[] | null): EasingRole {
  if (curve === null || curve.length !== 4 || curve.some((n) => !Number.isFinite(n))) {
    return 'standard'
  }
  const [x1, y1, x2, y2] = curve as [number, number, number, number]
  if (x1 === y1 && x2 === y2) return 'standard'
  if (y1 >= x1 && y2 >= x2) return 'enter'
  if (y1 <= x1 && y2 <= x2) return 'exit'
  return 'standard'
}

/** The curve a `cubic-bezier()` writes, or `null` when an argument is not a number. */
function bezierCurve(node: valueParser.FunctionNode): number[] | null {
  const numbers = node.nodes.filter((child) => child.type === 'word').map((child) => child.value)
  if (numbers.length !== 4 || numbers.some((n) => !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(n))) {
    return null
  }
  return numbers.map(Number)
}

/** The easing a node writes out as a keyword or a function, or `null`. */
function easingOf(node: valueParser.Node): MotionFinding | null {
  if (node.type === 'word') {
    const keyword = node.value.toLowerCase()
    if (!Object.hasOwn(EASING_KEYWORDS, keyword)) return null
    return { kind: 'easing', text: node.value, role: easingRole(EASING_KEYWORDS[keyword] ?? null) }
  }
  if (node.type !== 'function' || !EASING_FUNCTIONS.has(node.value.toLowerCase())) return null
  const curve = node.value.toLowerCase() === 'cubic-bezier' ? bezierCurve(node) : null
  return { kind: 'easing', text: valueParser.stringify(node), role: easingRole(curve) }
}

/** The literal times a node writes, inside a math function included. */
function literalTimes(node: valueParser.Node): string[] {
  if (node.type === 'word') return TIME.test(node.value) ? [node.value] : []
  if (node.type === 'function' && MATH.has(node.value.toLowerCase())) {
    return node.nodes.flatMap(literalTimes)
  }
  return []
}

/** A time written as a literal, as a finding, or `null` when it is zero. */
function durationFinding(text: string): MotionFinding | null {
  const match = TIME.exec(text)
  if (match === null) return null
  const amount = Number(match[1]) * ((match[2] as string).toLowerCase() === 's' ? 1000 : 1)
  return amount === 0 || !Number.isFinite(amount)
    ? null
    : { kind: 'duration', text, ms: Math.abs(amount) }
}

/**
 * The node that gives a shorthand item its duration: the first time in it,
 * which CSS reads as the duration (the second is the delay). A motion token
 * counts as a time in its place. A custom property that is no motion token
 * could be either time, so an item that reads one has no duration to read.
 */
function durationSlot(item: readonly valueParser.Node[]): valueParser.Node | null {
  for (const node of item) {
    if (node.type === 'function' && node.value.toLowerCase() === 'var') {
      const name = varName(node)
      if (name.startsWith('--pm-motion-easing-')) continue
      return name.startsWith('--pm-motion-') ? node : null
    }
    if (node.type === 'word' && TIME.test(node.value)) return node
    if (node.type === 'function' && MATH.has(node.value.toLowerCase())) return node
  }
  return null
}

/** What a declaration writes as a literal duration or easing, in the order written. */
export function motionFindings(property: string, value: string): MotionFinding[] {
  const name = motionProperty(property)
  const shorthand = SHORTHANDS.has(name)
  if (!shorthand && !DURATIONS.has(name) && !TIMING.has(name)) return []
  const found: MotionFinding[] = []
  for (const item of items(value)) {
    const [only] = item
    if (item.length === 1 && only?.type === 'word' && PASSING.has(only.value.toLowerCase())) {
      continue
    }
    const duration = shorthand ? durationSlot(item) : null
    for (const node of item) {
      if (shorthand || TIMING.has(name)) {
        const easing = easingOf(node)
        if (easing !== null) found.push(easing)
      }
      if (DURATIONS.has(name) || node === duration) {
        for (const text of literalTimes(node)) {
          const finding = durationFinding(text)
          if (finding !== null) found.push(finding)
        }
      }
    }
  }
  return found
}

/** `var(--pm-…)`, as a code span. */
const varOf = (name: string): string => `\`var(${name})\``

/**
 * The nearest duration class, as the token rules name the nearest token: `It
 * is …` for the exact value, `Nearest is …` otherwise, and both classes when
 * two are equally near.
 */
export function nearestDurationSentence(ms: number): string {
  let best: DurationToken | null = null
  let also: DurationToken | null = null
  for (const token of DURATION_TOKENS) {
    const gap = Math.abs(token.ms - ms)
    const bestGap = best === null ? Number.POSITIVE_INFINITY : Math.abs(best.ms - ms)
    if (gap < bestGap) {
      best = token
      also = null
    } else if (gap === bestGap && best !== null && token.ms !== best.ms && also === null) {
      also = token
    }
  }
  const named = (token: DurationToken) => `${varOf(token.name)} (${token.ms}ms)`
  if (best === null) return 'Read a `var(--pm-motion-duration-*)` token.'
  if (also !== null) return `It is between ${named(best)} and ${named(also)}.`
  return `${Math.abs(best.ms - ms) < 0.5 ? 'It is' : 'Nearest is'} ${named(best)}.`
}

const DURATION_REASON = 'The token follows the motion temperament and is 0 at `none`.'
const EASING_REASON = "The token is the theme's curve for that role."

/** A value as the report writes it, shortened past the limit. */
const written = (text: string): string =>
  text.length > WRITTEN_LIMIT ? `${text.slice(0, WRITTEN_LIMIT - 1)}…` : text

export const bespokeMotionTokens: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Motion written inside a zone reads the motion tokens, so it follows the temperament.',
    },
    schema: [],
    messages: {
      duration: 'Unexpected duration `{{text}}` in `{{property}}`. {{advice}}',
      easing: 'Unexpected easing `{{text}}` in `{{property}}`. {{advice}}',
    },
  },

  create(context) {
    const insideZone = (node: Rule.Node): boolean =>
      insideBespoke(context, node) || insideThirdParty(context, node)

    /** Reports each literal duration and easing a `style` writes, once per property and value. */
    function check(node: Rule.Node, style: LiftedStyle | readonly Declaration[]): void {
      if (!insideZone(node)) return
      const declarations = 'declarations' in style ? style.declarations : style
      const seen = new Set<string>()
      for (const { property, value, written: as } of declarations) {
        if (typeof value !== 'string') continue
        for (const finding of motionFindings(property, value)) {
          const key = `${finding.kind}\u0000${property}\u0000${finding.text}`
          if (seen.has(key)) continue
          seen.add(key)
          const text = written(finding.text)
          const head = `Unexpected ${finding.kind} \`${text}\` in \`${as}\`.`
          const advice =
            finding.kind === 'duration'
              ? fit(head, [nearestDurationSentence(finding.ms), DURATION_REASON])
              : fit(head, [
                  `Its role is ${finding.role}: ${varOf(`--pm-motion-easing-${finding.role}`)}.`,
                  EASING_REASON,
                ])
          context.report({
            node,
            messageId: finding.kind,
            data: { text, property: as, advice },
          })
        }
      }
    }

    /** An Angular style attribute or binding, or `null` for any other attribute. */
    function angularDeclarations(
      node: AngularTextAttribute | AngularBoundAttribute,
    ): LiftedStyle | readonly Declaration[] | null {
      if (node.type === 'TextAttribute') return node.name === 'style' ? angularStyle(node) : null
      const type = node.__originalType
      if (type === BINDING.style) {
        // `[style.transition-duration.ms]="300"`: the unit is the binding's.
        const expression = boundExpression(node)
        if (node.unit !== null && expression?.type === 'LiteralPrimitive') {
          const amount = expression['value']
          if (typeof amount === 'number' || typeof amount === 'string') {
            const property = cssProperty(node.name)
            return [{ property, value: `${amount}${node.unit}`, written: node.name }]
          }
        }
        return angularStyle(node)
      }
      if (type !== BINDING.property && type !== BINDING.attribute) return null
      return node.name === 'style' || node.name === 'ngStyle' ? angularStyle(node) : null
    }

    const angularTemplate = {
      TextAttribute(node: AngularTextAttribute) {
        const style = angularDeclarations(node)
        if (style !== null) check(reportedTemplate(node), style)
      },
      BoundAttribute(node: AngularBoundAttribute) {
        const style = angularDeclarations(node)
        if (style !== null) check(reportedTemplate(node), style)
      },
    }

    const vueTemplate = {
      VAttribute(node: VueAttribute) {
        if (boundName(node) === 'style') check(reported(node), vueStyle(node))
      },
    }

    const svelteMarkup = {
      SvelteAttribute(node: SvelteAttribute) {
        if (node.key.name === 'style') check(reportedMarkup(node), svelteStyle(node))
      },
      SvelteShorthandAttribute(node: SvelteShorthandAttribute) {
        if (node.key.name === 'style') check(reportedMarkup(node), svelteStyle(node))
      },
      SvelteStyleDirective(node: SvelteStyleDirective) {
        check(reportedMarkup(node), svelteDirectiveStyle(node))
      },
    }

    const script: Rule.RuleListener = {
      JSXAttribute(node: Rule.Node) {
        const name = (node as unknown as { name?: { name?: unknown } }).name?.name
        if (name !== 'style' && name !== 'css') return
        check(node, jsxStyle((node as unknown as { value?: unknown }).value))
      },
    }

    return withAngularTemplate(
      context,
      withMarkup(context, withTemplate(context, script, vueTemplate), svelteMarkup),
      angularTemplate,
    )
  },
}
