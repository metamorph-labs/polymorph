import type { ProjectRegistry, ScreenValue } from '@polymorph/project'

import { propWords } from '../screen/layers'

/**
 * What the inspector offers for each prop of a member, read from the registry's prop types.
 *
 * A prop gets a control only where its type names its values: a closed set of words or numbers
 * is a choice, `true` and `false` a switch, a text a field, a number a number field. A design
 * value, such as a spacing step, is a choice of the system's own steps, never a length typed in.
 * A prop that takes a node is a place that holds other elements, which the layers show and the
 * inspector lists. A handler takes one of the screen's actions. Data shaped for code is edited in
 * the Data section, and a prop the ladder owns (`patch`) gets no control.
 */

/** The kind of control a prop gets. */
export type FieldKind =
  | { kind: 'choice'; options: readonly (string | number)[] }
  /** A choice among many words, such as an icon's role, which a person searches. */
  | { kind: 'search'; options: readonly string[] }
  | { kind: 'switch' }
  | { kind: 'text' }
  | { kind: 'number' }

/** Where a prop's control is listed: the simple groups first, the others behind "More". */
export type FieldGroup = 'content' | 'look' | 'behaviour' | 'accessibility'

export interface PropField {
  name: string
  /** The prop's name in words: `trailingIcon` is "Trailing icon". */
  words: string
  control: FieldKind
  required: boolean
  group: FieldGroup
  /** The type the vocabulary gives the prop. */
  type: string
}

/** A prop that takes a node: a place that holds other elements. */
export interface PlaceField {
  name: string
  words: string
  required: boolean
  type: string
}

/** A prop a press or a change runs (`onClick`), which takes one of the screen's actions. */
export type EventField = PlaceField

/** What a member's props offer the inspector. */
export interface MemberFields {
  fields: PropField[]
  places: PlaceField[]
  events: EventField[]
}

/**
 * A prop as the registry types it. Its doc line is written for code, so the inspector shows the
 * prop's name in words and its default instead.
 */
interface RegistryProp {
  readonly name: string
  readonly type: string
  readonly optional: boolean
}

/** A choice of more words than this is searched, not listed. */
const SEARCHED = 16

/** Props no designer sets here: the ladder's own, and attributes only code reads. */
const NOT_HERE = new Set(['patch', 'className', 'style', 'id', 'key', 'ref', 'children'])

/** The parts of a union at its top level: `"a" | ((x: "b") => void)` is two parts. */
export function unionParts(type: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let index = 0; index < type.length; index += 1) {
    const char = type[index]
    if (char === '(' || char === '<' || char === '{' || char === '[') depth += 1
    else if (char === ')' || char === '>' || char === '}' || char === ']') depth -= 1
    else if (char === '|' && depth === 0) {
      parts.push(type.slice(start, index).trim())
      start = index + 1
    }
  }
  parts.push(type.slice(start).trim())
  return parts.filter((part) => part !== '' && part !== 'undefined' && part !== 'null')
}

const STRING_LITERAL = /^"([^"\\]*)"$/
const NUMBER_LITERAL = /^-?\d+(\.\d+)?$/
const NODE_TYPES = /^(ReactNode|ReactElement\b|JSX\.Element|Element\b)/

/** What a prop's type makes of it: a control, a place, or nothing here. */
export function readType(type: string): FieldKind | 'place' | null {
  if (type.includes('=>')) return null
  // A checkbox's third look, neither on nor off, is its group's to say, so it reads as a switch.
  const parts = unionParts(type).filter((part) => part !== '"indeterminate"')
  if (parts.length === 0) return null
  if (parts.some((part) => NODE_TYPES.test(part))) return 'place'
  if (parts.every((part) => part === 'false' || part === 'true' || part === 'boolean')) {
    return { kind: 'switch' }
  }
  if (parts.includes('string')) {
    return parts.every((part) => part === 'string' || STRING_LITERAL.test(part))
      ? { kind: 'text' }
      : null
  }
  if (parts.length === 1 && parts[0] === 'number') return { kind: 'number' }
  if (parts.every((part) => STRING_LITERAL.test(part))) {
    const options = parts.map((part) => (STRING_LITERAL.exec(part) as RegExpExecArray)[1] as string)
    return options.length > SEARCHED ? { kind: 'search', options } : { kind: 'choice', options }
  }
  if (parts.every((part) => NUMBER_LITERAL.test(part))) {
    return { kind: 'choice', options: parts.map(Number).sort((a, b) => a - b) }
  }
  return null
}

/** Choices that say what an element does, not how it looks. */
const BEHAVIOUR_CHOICES = new Set(['type', 'mode', 'selectionMode', 'presentation', 'filter'])

/**
 * Text props that wire an element to code or to other elements, not words a person reads: a
 * locale, an id two charts share, a field's form name. They are listed behind "More".
 */
const WIRING_TEXT = /^(locale|syncId|name|form|id|htmlFor|testId|key|href|target|rel)$|Id$|Key$/

/** The group a prop's control is listed in. */
function groupOf(name: string, control: FieldKind): FieldGroup {
  if (name.startsWith('aria-') || name === 'as' || name === 'role') return 'accessibility'
  if (control.kind === 'text' && WIRING_TEXT.test(name)) return 'behaviour'
  if (control.kind === 'text') return 'content'
  if (control.kind === 'switch' || BEHAVIOUR_CHOICES.has(name)) return 'behaviour'
  return 'look'
}

/**
 * A member's fields, in the order its spec names its props (the registry's `specOrder`), then
 * the rest by name. A part's props (`Row.selected`) are the part's, not the member's.
 */
export function memberFields(member: {
  readonly props: readonly RegistryProp[]
  readonly specOrder?: readonly string[]
}): MemberFields {
  const order = member.specOrder ?? []
  const rank = (name: string) => {
    const at = order.indexOf(name)
    return at === -1 ? order.length : at
  }
  const props = [...member.props]
    .filter((prop) => !prop.name.includes('.') && !prop.name.startsWith('data-'))
    .filter((prop) => !NOT_HERE.has(prop.name))
    .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name, 'en'))
  const fields: PropField[] = []
  const places: PlaceField[] = []
  const events: EventField[] = []
  for (const prop of props) {
    if (/^on[A-Z]/.test(prop.name)) {
      events.push({
        name: prop.name,
        words: propWords(prop.name),
        required: !prop.optional,
        type: prop.type,
      })
      continue
    }
    const read = readType(prop.type)
    if (read === null) continue
    const words = propWords(prop.name)
    if (read === 'place') {
      places.push({ name: prop.name, words, required: !prop.optional, type: prop.type })
      continue
    }
    fields.push({
      name: prop.name,
      words,
      control: read,
      required: !prop.optional,
      group: groupOf(prop.name, read),
      type: prop.type,
    })
  }
  return { fields, places, events }
}

type Member = ProjectRegistry['components'][number] & {
  readonly props: readonly RegistryProp[]
  readonly specOrder?: readonly string[]
  readonly spec?: string | null
}

/**
 * The member a registry names, or `undefined`. A part (`AppShell.NavItem`) is read as a member
 * with the part's own props, and no spec: its member's spec states the defaults of the member's
 * props, not the part's.
 */
export function memberOf(registry: ProjectRegistry, name: string): Member | undefined {
  const found = registry.components.find((component) => component.name === name) as
    Member | undefined
  if (found !== undefined) return found
  const dot = name.indexOf('.')
  if (dot === -1) return undefined
  const owner = registry.components.find((component) => component.name === name.slice(0, dot)) as
    | (Member & { readonly parts?: readonly { name: string; props: readonly RegistryProp[] }[] })
    | undefined
  const part = owner?.parts?.find((each) => each.name === name.slice(dot + 1))
  if (owner === undefined || part === undefined) return undefined
  return { ...owner, name, props: part.props, specOrder: [], spec: null }
}

/** Words for the values designers see often, which their code names shorten. */
const VALUE_WORDS: Record<string, string> = {
  xs: 'Extra small',
  sm: 'Small',
  md: 'Medium',
  lg: 'Large',
  xl: 'Extra large',
  '2xl': 'Extra extra large',
  ltr: 'Left to right',
  rtl: 'Right to left',
}

/** A value in words: `sm` is "Small", `sort-asc` "Sort asc", `true` "on". */
export function valueWords(value: unknown): string {
  if (value === true) return 'on'
  if (value === false) return 'off'
  if (typeof value === 'number') return String(value)
  if (typeof value !== 'string') return 'set'
  const known = VALUE_WORDS[value]
  if (known !== undefined) return known
  return propWords(value)
}

/** Whether a value is bound to the screen's data (`{ "$": "email" }`), and to which input. */
export function boundTo(value: ScreenValue | undefined): string | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const binding = (value as unknown as Record<string, unknown>)['$']
  return typeof binding === 'string' ? binding : null
}
