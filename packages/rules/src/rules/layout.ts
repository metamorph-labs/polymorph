import { cssProperty, nearestLength, spaceStep, type TokenValues } from '../stylelint/catalogue.js'
import { either, ZONE } from './advice'

/**
 * Reads style declarations back into the members and props that replace them.
 *
 * Three reports use it: a `style` object on a plain element, a `className` of
 * utility classes, and a stylesheet an application imports. Each found a set
 * of declarations, and most of them are spacing and flow, which the layout
 * primitives already carry as typed props: `display: flex` is `<Inline>`,
 * `padding: 16px` is `p={5}`. Naming that rewrite is the report's answer.
 *
 * It names a rewrite and never applies one. `<div style={{ display: 'flex' }}>`
 * becomes `<Inline>`, but `Inline` also aligns, wraps and spaces its children
 * by default, so whether it is the same layout is the author's call.
 */

/** One declaration as the code wrote it. */
export interface Declaration {
  /** The CSS property, kebab-case. */
  property: string
  /** A literal value, or `null` when it is computed at runtime. */
  value: string | number | null
  /** How the code spelled it, for the report: `gap`, `paddingTop`, `p-4`. */
  written: string
}

/**
 * A decision a declaration makes that no layout prop carries, by the answer it
 * has: a member's prop (`colour`, `size`, `truncate`, `scroll`), a member that
 * makes it (`sticky`, `measure`), a layout prop that makes it another way
 * (`grow`, `align`, `fill`), or none, so a zone (`tracks`, `other`).
 */
export type NeedKind =
  | 'colour'
  | 'size'
  | 'weight'
  | 'type'
  | 'align'
  | 'truncate'
  | 'scroll'
  | 'grow'
  | 'sticky'
  | 'measure'
  | 'fill'
  | 'tracks'
  | 'motion'
  | 'other'

/** One need, with the declarations that state it, as written. */
export interface Need {
  kind: NeedKind
  written: string[]
  /** The member and prop that make it, as a code span, where the declaration's value says which. */
  answer?: string
}

export interface LayoutReading {
  /** The members and props that replace the declarations, as code spans. */
  replacement: string | null
  /** The declarations the replacement carries, as written. */
  carried: string[]
  /**
   * A margin's space step, `…` when it is not one, `auto` when it centres the
   * box, `0` when it is none, or `null` with no margin.
   */
  margin: string | null
  /** Declarations no layout prop carries, as written. */
  unmapped: string[]
  /** What kind of decision the first unmapped declaration is. */
  unmappedKind: NeedKind | null
  /** Each decision no layout prop carries, in the order the declarations make them. */
  needs: Need[]
}

const ALIGN: Record<string, string> = {
  start: 'start',
  'flex-start': 'start',
  center: 'center',
  end: 'end',
  'flex-end': 'end',
  stretch: 'stretch',
  baseline: 'baseline',
}

const JUSTIFY: Record<string, string> = {
  start: 'start',
  'flex-start': 'start',
  center: 'center',
  end: 'end',
  'flex-end': 'end',
  'space-between': 'between',
}

/** The column counts `Grid` takes (`design/components/grid.md`). */
export const GRID_COLUMNS = [1, 2, 3, 4, 6, 12]

/** A surface: a bordered, filled or raised box, which is what `Card` is. */
const SURFACE = /^(border(-[a-z]+)*|box-shadow|background(-color)?|outline)$/

const COLOUR = /^(color|fill|stroke|accent-color|caret-color)$/
const TYPE = /^(font(-[a-z]+)?|line-height|letter-spacing|word-spacing|text-[a-z-]+)$/
const MOTION = /^(transition|animation)(-[a-z-]+)?$/
/** A cut line: what `Text`'s `lines` draws. */
const TRUNCATE = /^(text-overflow|(-webkit-)?line-clamp)$/
/** A box's offset from where the flow puts it. */
const OFFSET = /^(top|right|bottom|left|inset(-[a-z-]+)?|z-index)$/
/** A box's own width or height: no token is one. */
export const BOX_SIZE =
  /^(min-|max-)?(width|height|block-size|inline-size)$|^(flex-basis|column-width)$/

/**
 * The member a type step belongs to. Text has two sizes; the larger steps are
 * headings, and the largest are an opener's title.
 */
export const TYPE_MEMBERS: Record<string, string> = {
  'text-xs': '`<Text size="sm">`',
  'text-sm': '`<Text size="sm">`',
  'text-md': '`<Text>`',
  'text-lg': '`<Heading level={3}>`',
  'text-xl': '`<Heading level={2}>`',
  'text-2xl': '`<PageHeader title="…">`',
  'text-3xl': '`<PageHeader title="…">`',
  'display-sm': '`<Hero title="…">`',
  'display-md': '`<Hero title="…">`',
  'display-lg': '`<Hero title="…">`',
}

/** The members a type size is nearest to, one or two on a tie, as code spans. */
export function typeMembers(
  value: string | number | null,
  values: TokenValues | undefined,
): string[] {
  if (value === null) return []
  const near = nearestLength(value, values, 'font-size')
  const memberOf = (name: string | undefined) => {
    const step = name === undefined ? null : /^--pm-(text|display)-([a-z0-9]+)-size$/.exec(name)
    return step ? TYPE_MEMBERS[`${step[1]}-${step[2]}`] : undefined
  }
  return [
    ...new Set(
      [memberOf(near?.name), memberOf(near?.also?.name)].filter((name) => name !== undefined),
    ),
  ]
}

/** The answer for a type size: the member its step belongs to, or the two that set type. */
export const TYPE_ANSWER = '`<Text size="sm">` or `<Heading level={3}>`'

/**
 * The space step a length is, as the number a layout prop takes, or `…`. A
 * negative length is no step: no layout prop takes one.
 */
export function stepOf(value: string | number | null, values: TokenValues | undefined): string {
  if (value === null) return '…'
  const near = nearestLength(value, values, 'padding')
  const step = near && near.exact && !near.negative ? spaceStep(near.name) : null
  return step === null ? '…' : String(step)
}

/** `0 12px` -> `['0', '12px']`, so a two-value padding becomes `py` and `px`. */
function parts(value: string | number | null): (string | number | null)[] {
  if (typeof value !== 'string') return [value]
  return value.trim().split(/\s+/)
}

/** The layout primitives, each with the props it takes that a declaration can set. */
export type LayoutMember = 'Stack' | 'Inline' | 'Grid'

/**
 * The layout primitive and props the declarations are, and what they decide
 * that no layout prop carries. `member` is the primitive the declarations are
 * written on, when they are written on one; otherwise their flow picks it.
 */
export function readLayout(
  declarations: readonly Declaration[],
  values: TokenValues | undefined,
  member?: LayoutMember,
): LayoutReading {
  const props = new Map<string, string>()
  const carried: string[] = []
  const unmapped: string[] = []
  const needs: Need[] = []
  let margin: string | null = null
  let flow: 'row' | 'column' | 'grid' | null = null
  let surface = false

  const carry = (declaration: Declaration, prop?: string, value?: string) => {
    carried.push(declaration.written)
    if (prop !== undefined && value !== undefined && !props.has(prop)) props.set(prop, value)
  }
  const need = (declaration: Declaration, kind: NeedKind, answer?: string) => {
    unmapped.push(declaration.written)
    const found = needs.find((entry) => entry.kind === kind)
    if (found === undefined) needs.push({ kind, written: [declaration.written], answer })
    else if (!found.written.includes(declaration.written)) found.written.push(declaration.written)
  }
  const text = (value: string | number | null) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value
  // A line cut short is a decision of its own, of which `overflow: hidden` is a part.
  const cut = declarations.some(
    ({ property, value }) =>
      TRUNCATE.test(property) || (property === 'white-space' && text(value) === 'nowrap'),
  )
  const sticky = declarations.some(
    ({ property, value }) => property === 'position' && text(value) === 'sticky',
  )

  for (const declaration of declarations) {
    const { property, value } = declaration
    const lower = text(value)

    if (property === 'display' && (lower === 'flex' || lower === 'inline-flex')) {
      flow ??= 'row'
      carry(declaration)
    } else if (property === 'display' && (lower === 'grid' || lower === 'inline-grid')) {
      flow = 'grid'
      carry(declaration)
    } else if (property === 'flex-direction' && typeof lower === 'string') {
      flow = lower.startsWith('column') ? 'column' : 'row'
      carry(declaration)
    } else if (property === 'flex-wrap' && lower === 'wrap') {
      carry(declaration, 'wrap', '')
    } else if (/^(row-|column-)?gap$/.test(property)) {
      carry(declaration, 'gap', `{${stepOf(value, values)}}`)
    } else if (property === 'padding') {
      const [first, second, ...more] = parts(value)
      if (second === undefined || more.length > 0) {
        carry(declaration, 'p', `{${more.length > 0 ? '…' : stepOf(first ?? null, values)}}`)
      } else {
        carry(declaration, 'py', `{${stepOf(first ?? null, values)}}`)
        props.set('px', `{${stepOf(second, values)}}`)
      }
    } else if (/^padding-(inline|left|right)/.test(property)) {
      carry(declaration, 'px', `{${stepOf(value, values)}}`)
    } else if (/^padding-(block|top|bottom)/.test(property)) {
      carry(declaration, 'py', `{${stepOf(value, values)}}`)
    } else if (property === 'align-items' && typeof lower === 'string' && ALIGN[lower]) {
      carry(declaration, 'align', `"${ALIGN[lower]}"`)
    } else if (property === 'justify-content' && typeof lower === 'string' && JUSTIFY[lower]) {
      carry(declaration, 'justify', `"${JUSTIFY[lower]}"`)
    } else if (property === 'grid-template-columns') {
      const count = equalTracks(lower)
      flow = 'grid'
      if (count === null && typeof lower === 'string') need(declaration, 'tracks')
      else
        carry(
          declaration,
          'columns',
          `{${count !== null && GRID_COLUMNS.includes(count) ? count : '…'}}`,
        )
    } else if (/^margin/.test(property)) {
      const sides = parts(value).map(text)
      margin = sides.includes('auto')
        ? 'auto'
        : sides.every((side) => side === 0 || side === '0' || side === '0px')
          ? '0'
          : stepOf(
              parts(value).find((side) => text(side) !== '0' && text(side) !== 0) ?? null,
              values,
            )
      carried.push(declaration.written)
    } else if (SURFACE.test(property)) {
      surface = true
      carry(declaration)
    } else if (COLOUR.test(property)) {
      need(declaration, 'colour')
    } else if (property === 'font-size') {
      const members = typeMembers(value, values)
      need(declaration, 'size', members.length > 0 ? either(members) : undefined)
    } else if (property === 'font-weight') {
      need(declaration, 'weight')
    } else if (property === 'text-align') {
      need(declaration, 'align', typeof lower === 'string' ? lower : undefined)
    } else if (
      TRUNCATE.test(property) ||
      (property === 'white-space' && lower === 'nowrap') ||
      (cut && /^overflow(-x)?$/.test(property) && lower === 'hidden')
    ) {
      const clamp = /line-clamp$/.test(property) ? Number(lower) : 1
      need(
        declaration,
        'truncate',
        `\`<Text lines={${Number.isInteger(clamp) && clamp > 0 ? clamp : 1}}>\``,
      )
    } else if (TYPE.test(property)) {
      need(declaration, 'type')
    } else if (
      /^overflow(-[xy]|-inline|-block)?$/.test(property) &&
      /^(auto|scroll)$/.test(String(lower))
    ) {
      need(declaration, 'scroll')
    } else if (
      /^flex(-grow)?$/.test(property) &&
      lower !== 'none' &&
      lower !== 0 &&
      lower !== '0'
    ) {
      need(declaration, 'grow')
    } else if (sticky && (property === 'position' || OFFSET.test(property))) {
      need(declaration, 'sticky')
    } else if (/^max-(width|inline-size)$/.test(property)) {
      need(declaration, 'measure')
    } else if (/^(width|inline-size)$/.test(property) && lower === '100%') {
      need(declaration, 'fill')
    } else if (MOTION.test(property)) {
      need(declaration, 'motion')
    } else {
      need(declaration, 'other')
    }
  }

  const primitive: LayoutMember =
    member ?? (flow === 'grid' ? 'Grid' : flow === 'row' ? 'Inline' : 'Stack')
  // `wrap` and `baseline` are Inline's, `columns` Grid's, and `justify` is
  // not Grid's: its tracks place the cells (`design/components/grid.md`).
  const own = (prop: string, value: string) =>
    (prop !== 'wrap' || primitive === 'Inline') &&
    (prop !== 'columns' || primitive === 'Grid') &&
    (prop !== 'justify' || primitive !== 'Grid') &&
    (prop !== 'align' || value !== '"baseline"' || primitive === 'Inline')
  // A card's padding is the theme's inset, so the card carries it unasked.
  const kept = [...props].filter(
    ([prop, value]) => own(prop, value) && !(surface && ['p', 'px', 'py'].includes(prop)),
  )
  const attributes = kept.map(([prop, value]) => (value === '' ? ` ${prop}` : ` ${prop}=${value}`))
  const layout =
    flow !== null || kept.length > 0 ? `\`<${primitive}${attributes.join('')}>\`` : null

  const replacement = surface
    ? layout === null
      ? '`<Card>`'
      : `\`<Card>\` around ${layout}`
    : layout

  return { replacement, carried, margin, unmapped, unmappedKind: needs[0]?.kind ?? null, needs }
}

/** The number of equal tracks a `grid-template-columns` is, or `null`: `repeat(3, 1fr)`, `1fr 1fr`. */
function equalTracks(value: string | number | null): number | null {
  if (typeof value !== 'string') return null
  const repeat = /^repeat\(\s*(\d+)\s*,\s*(?:1fr|minmax\(0,\s*1fr\))\s*\)$/.exec(value)
  if (repeat) return Number(repeat[1])
  const tracks = value.split(/\s+/)
  return tracks.every((track) => track === '1fr') ? tracks.length : null
}

/**
 * The keys each member's `patch` takes: `LayoutPatch` on the three layout primitives and
 * `CardPatch` on `Card` (`docs/rules.md`, rung 3). A layout primitive takes the same keys as its
 * own props, which answer at rung 1, so only `Card`'s are answered with its patch.
 * `packages/registry/src/patch.test.ts` holds the members to the ones whose props include `patch`.
 */
export const PATCH_KEYS: Readonly<Record<string, readonly string[]>> = {
  Stack: ['gap', 'p', 'px', 'py'],
  Inline: ['gap', 'p', 'px', 'py'],
  Grid: ['gap', 'p', 'px', 'py'],
  Card: ['p', 'px', 'py', 'radius'],
}

/** A patch a member's class or style reads as: the declarations it carries, and its keys. */
export interface PatchReading {
  /** The declarations the patch carries, as written. */
  read: string[]
  /** The patch object's entries, as code: `p: 0, radius: 'sm'`. */
  entries: string
}

/**
 * What a class or a style on a member sets that the member's `patch` takes, or `null` when it
 * sets none of the member's keys. A padding is `p`, or `py` and `px` for two values; a gap is
 * `gap`; a corner radius is `radius`, its nearest step.
 */
export function patchOf(
  declarations: readonly Declaration[],
  keys: readonly string[],
  values: TokenValues | undefined,
): PatchReading | null {
  const entries = new Map<string, string>()
  const read: string[] = []
  const set = (key: string, value: string) => {
    if (!keys.includes(key) || entries.has(key)) return false
    entries.set(key, value)
    return true
  }
  for (const declaration of declarations) {
    const { property, value } = declaration
    let taken = false
    if (property === 'padding') {
      const [first, second, ...more] = parts(value)
      if (more.length > 0) continue
      if (second === undefined) taken = set('p', stepOf(first ?? null, values))
      else {
        taken = set('py', stepOf(first ?? null, values))
        taken = set('px', stepOf(second, values)) || taken
      }
    } else if (/^padding-(inline|left|right)/.test(property)) {
      taken = set('px', stepOf(value, values))
    } else if (/^padding-(block|top|bottom)/.test(property)) {
      taken = set('py', stepOf(value, values))
    } else if (/^(row-|column-)?gap$/.test(property)) {
      taken = set('gap', stepOf(value, values))
    } else if (/^border(-[a-z]+)*-radius$/.test(property)) {
      const near = value === null ? null : nearestLength(value, values, 'border-radius')
      const step = near?.name.startsWith('--pm-radius-') ? near.name.slice(12) : null
      taken = set('radius', step === null ? '…' : `'${step}'`)
    }
    if (taken) read.push(declaration.written)
  }
  if (entries.size === 0) return null
  return {
    read,
    entries: [...entries].map(([key, value]) => `${key}: ${value}`).join(', '),
  }
}

/**
 * A margin's answer, as one sentence, or `''` when the declarations set none. A
 * member sets no space around itself: the space between members is the `gap`
 * of the `Stack`, `Inline` or `Grid` that holds them, as the spec checker
 * answers a margin prop. An `auto` margin centres the box, which the parent's
 * `align` does, and a margin of 0 is what a member has already.
 */
export function marginAdvice(reading: LayoutReading): string {
  switch (reading.margin) {
    case null:
      return ''
    case 'auto':
      return 'An `auto` margin centres it: `<Stack align="center">` around it does (rung 1).'
    case '0':
      return 'A member sets no margin, so a margin of 0 can go.'
    default:
      return (
        "A margin is the parent's gap: " +
        `\`<Stack gap={${reading.margin}}>\` or \`<Inline gap={${reading.margin}}>\` around it (rung 1).`
      )
  }
}

/** `` `a` ``, `` `a` and `b` ``, `` `a`, `b` and more ``. */
function named(written: readonly string[]): string {
  const [first, second, ...rest] = written.map((name) => `\`${name}\``)
  if (first === undefined) return ''
  if (rest.length > 0) return `${first}, ${second} and more`
  return either([first, ...(second ? [second] : [])], 'and')
}

/**
 * The need a raw length's property states, where it is not a space step, a
 * radius, a size, a border or a type size, which have answers of their own:
 * part of a type step, a grid track, an offset or a readable width. `null` for
 * a property whose length is a space step.
 */
export function lengthNeed(property: string | undefined): NeedKind | null {
  if (property === undefined) return null
  if (/^(line-height|letter-spacing|word-spacing|text-indent)$/.test(property)) return 'type'
  if (/^grid-(template|auto)-(columns|rows)$/.test(property)) return 'tracks'
  if (/^max-(width|inline-size)$/.test(property)) return 'measure'
  if (OFFSET.test(property) || /^(transform|translate)$/.test(property)) return 'other'
  return null
}

/**
 * The props that set a member's look, as the member is written with them. A
 * class or a style on the member is answered with these, because the member
 * takes no other. `answers.test.ts` holds each prop to the member's own.
 */
export const MEMBER_LOOKS: Readonly<Record<string, string>> = {
  Text: '`<Text size="…" tone="…" lines={…}>`',
  Heading: '`<Heading level={…} size="…">`',
  Button: '`<Button variant="…" tone="…" size="…">`',
  Link: '`<Link variant="…" tone="…" size="…">`',
  Badge: '`<Badge tone="…" variant="…">`',
  Alert: '`<Alert tone="…">`',
  Avatar: '`<Avatar size="…">`',
  Icon: '`<Icon size="…">`',
  Input: '`<Input size="…">`',
  Select: '`<Select size="…">`',
  Separator: '`<Separator orientation="…">`',
  Hero: '`<Hero align="…">`',
}

/** The answer to one need, as one sentence. */
export function needSentence(need: Need): string {
  const what = named(need.written)
  const many = need.written.length > 1
  switch (need.kind) {
    case 'colour':
      return `${what}: \`<Text tone="secondary">\` and a control's \`tone="…"\` set colour (rung 1).`
    case 'size':
      return `${what}: ${need.answer ?? TYPE_ANSWER} sets that type step (rung 1).`
    case 'weight':
      return `${what}: emphasis is \`<strong>\` inside \`<Text>\`, and a title is \`<Heading level={…}>\` (rung 1).`
    case 'type':
      return `${what} ${many ? 'are' : 'is'} part of the type step, which ${TYPE_ANSWER} sets whole (rung 1).`
    case 'align':
      if (need.answer === 'center' || need.answer === 'end' || need.answer === 'right') {
        const align = need.answer === 'center' ? 'center' : 'end'
        return (
          `${what} has no member prop: \`<Stack align="${align}">\` moves the block (rung 1), ` +
          `and aligned lines go in a ${ZONE} zone (rung 4).`
        )
      }
      return `${what}: a member's text starts at the start edge already, so it can go.`
    case 'truncate':
      return `${what}: ${need.answer ?? '`<Text lines={1}>`'} cuts the text with an ellipsis (rung 1).`
    case 'scroll':
      return `${what}: \`<ScrollArea label="…">\` scrolls what overflows the box it is given (rung 1).`
    case 'grow':
      return `${what}: \`<Inline justify="between">\` spaces a row's children to its ends (rung 1).`
    case 'sticky':
      return (
        `${what}: \`<SiteHeader sticky>\`, \`<Table stickyHeader>\` and ` +
        `\`<DetailPage stickyAside>\` stay in view (rung 1).`
      )
    case 'measure':
      return (
        `${what}: a page archetype (\`<FormPage>\`, \`<DetailPage>\`) or ` +
        `\`<AppShell contentLayout="page">\` sets a readable width (rung 1).`
      )
    case 'fill':
      return `${what}: \`<Stack>\` stretches its children to its width already (rung 1).`
    case 'tracks':
      return `${what}: \`<Grid columns={…}>\` draws equal tracks, so unequal ones go in a ${ZONE} zone (rung 4).`
    case 'motion':
      return `${what}: motion is the member's own, so compose the member or use a ${ZONE} zone.`
    default:
      return (
        `${what} ${many ? 'have' : 'has'} no member prop: write ${many ? 'them' : 'it'} as ` +
        `\`style\` inside a ${ZONE} zone (rung 4).`
      )
  }
}

/** The answers to what the declarations decide that no layout prop carries, one sentence each. */
export function needAdvice(reading: LayoutReading): string[] {
  return reading.needs.map(needSentence)
}

/** The answer to the first decision no layout prop carries, or `''`. */
export function unmappedAdvice(reading: LayoutReading): string {
  return needAdvice(reading)[0] ?? ''
}

/* -------------------------------------------------------------------------- */
/* Utility classes                                                            */
/* -------------------------------------------------------------------------- */

/** One Tailwind spacing unit, in px: `p-4` is 16px. */
const UNIT_PX = 4

/** `4` -> 16, `0.5` -> 2, `px` -> 1, `[12px]` -> `12px`. */
function utilityLength(amount: string): string | number | null {
  if (amount === 'px') return 1
  const arbitrary = /^\[(.+)\]$/.exec(amount)
  if (arbitrary) return arbitrary[1] ?? null
  const units = Number(amount)
  return Number.isNaN(units) ? null : units * UNIT_PX
}

const SPACING_CLASS: [RegExp, string][] = [
  [/^gap(-[xy])?-(.+)$/, 'gap'],
  [/^p-(.+)$/, 'padding'],
  [/^px-(.+)$/, 'padding-inline'],
  [/^p[lr]-(.+)$/, 'padding-inline'],
  [/^py-(.+)$/, 'padding-block'],
  [/^p[tb]-(.+)$/, 'padding-block'],
  [/^-?m[xytrbl]?-(.+)$/, 'margin'],
]

/**
 * The declarations a list of utility classes stands for, as far as a class
 * name says: `flex gap-2 p-4` is a row, an 8px gap and 16px of padding. Names
 * that say nothing readable (`inbox-row`, a CSS module key) are left out, and
 * the report falls back to the element's role.
 */
export function classDeclarations(classes: string): Declaration[] {
  const found: Declaration[] = []
  for (const written of classes.split(/\s+/).filter(Boolean)) {
    // A variant prefix (`md:`, `hover:`) changes when, not what.
    const name = written.slice(written.lastIndexOf(':') + 1)
    const add = (property: string, value: string | number | null) =>
      found.push({ property, value, written })

    if (name === 'flex' || name === 'inline-flex') add('display', 'flex')
    else if (name === 'grid' || name === 'inline-grid') add('display', 'grid')
    else if (name === 'flex-col' || name === 'flex-column') add('flex-direction', 'column')
    else if (name === 'flex-row') add('flex-direction', 'row')
    else if (name === 'flex-wrap') add('flex-wrap', 'wrap')
    else if (/^grid-cols-\d+$/.test(name))
      add('grid-template-columns', `repeat(${name.slice(10)}, 1fr)`)
    else if (/^items-(start|center|end|stretch|baseline)$/.test(name))
      add('align-items', name.slice(6))
    else if (/^justify-(start|center|end|between)$/.test(name)) {
      const value = name.slice(8)
      add('justify-content', value === 'between' ? 'space-between' : value)
    } else if (/^(border|rounded|shadow|card|panel|bg)(-|$)/.test(name)) add('border', null)
    else if (/^text-(left|center|right|justify|start|end)$/.test(name))
      add('text-align', name.slice(5))
    else if (name === 'truncate') add('text-overflow', 'ellipsis')
    else if (/^line-clamp-\d+$/.test(name)) add('line-clamp', name.slice(11))
    else if (
      /^font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)$/.test(name)
    )
      add('font-weight', null)
    else if (/^(text-(xs|sm|base|lg|[2-9]?xl)|font-[a-z]+)$/.test(name)) add('font-size', null)
    else if (/^leading-/.test(name)) add('line-height', null)
    else if (/^tracking-/.test(name)) add('letter-spacing', null)
    else if (/^text-[a-z]+(-\d+)?$/.test(name)) add('color', null)
    else if (/^overflow(-[xy])?-(auto|scroll|hidden)$/.test(name))
      add(name.replace(/-(auto|scroll|hidden)$/, ''), name.slice(name.lastIndexOf('-') + 1))
    else if (/^(static|relative|absolute|fixed|sticky)$/.test(name)) add('position', name)
    else if (/^-?(top|right|bottom|left|inset(-[xy])?)-/.test(name))
      add(name.replace(/^-/, '').replace(/-.*$/, ''), null)
    else if (/^z-/.test(name)) add('z-index', null)
    else if (name === 'w-full') add('width', '100%')
    else if (/^max-w-/.test(name)) add('max-width', null)
    else if (/^(min-)?[wh]-/.test(name))
      add(name.startsWith('h') || name.startsWith('min-h') ? 'height' : 'width', null)
    else if (name === 'flex-1' || name === 'grow' || name === 'flex-grow') add('flex', 1)
    else if (/^-?m[xytrbl]?-auto$/.test(name)) add('margin', 'auto')
    else {
      const spacing = SPACING_CLASS.find(([pattern]) => pattern.test(name))
      if (spacing) {
        const [pattern, property] = spacing
        const amount = pattern.exec(name)?.slice(1).filter(Boolean).pop() ?? ''
        add(property, utilityLength(amount))
      }
    }
  }
  return found
}

/** Whether the class list names a button style: `btn`, `btn-primary`, `button`. */
export function namesButton(classes: string): boolean {
  return classes.split(/\s+/).some((name) => /^(btn|button)(-|$)/.test(name))
}

/**
 * The class that names a badge style, or `null`: `badge`, `badge-success`,
 * `pill`, `chip`, `tag`.
 */
export function badgeClass(classes: string): string | null {
  return (
    classes
      .split(/\s+/)
      .find((name) => /^(badge|pill|chip|tag)(-|$)/.test(name.slice(name.lastIndexOf(':') + 1))) ??
    null
  )
}

/* -------------------------------------------------------------------------- */
/* Elements                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * The member a plain element's role maps to, when the element says. A styled
 * `<p>` is `Text`, a styled `<h2>` is `Heading`. A box (`div`, `section`) could
 * be any layout primitive or a card, so it gets the list. A `<span>` is not
 * here: `Text` renders a `<p>`, which cannot stand where a span does, so a
 * span gets `INLINE_ADVICE`.
 */
export const ELEMENT_MEMBERS: Record<string, string> = {
  p: '`<Text>`',
  h1: '`<PageHeader title="…">` or `<Hero title="…">`',
  h2: '`<Heading level={2}>`',
  h3: '`<Heading level={3}>`',
  h4: '`<Heading level={4}>`',
  h5: '`<Heading level={4}>`',
  h6: '`<Heading level={4}>`',
  a: '`<Link href="…">`',
  hr: '`<Separator>`',
  code: '`<Code>`',
  pre: '`<CodeBlock>`',
  kbd: '`<Kbd>`',
  table: '`<Table>`',
  ul: '`<Stack as="ul">`',
  ol: '`<Stack as="ol">`',
  label: '`<FormField label="…">`',
}

export const BOX_MEMBERS = '`<Stack>`, `<Inline>`, `<Grid>` or `<Card>`'

/**
 * What a styled `<span>` is: inline content of the paragraph around it, whose
 * size and tone the enclosing `Text` sets. `Text`'s spec gives inline emphasis
 * to its children (`<strong>`, `Code`).
 */
export const INLINE_ADVICE =
  'A <span> is inline content: the enclosing `<Text>` sets its size and tone, and emphasis is ' +
  '`<strong>` or `<Code>` inside it (rung 1).'

/** Converts a style object's key, as written, to its CSS property. */
export { cssProperty }
