import type { ComponentType } from 'react'

import { selectVocabulary } from '@polymorph/screen/select'
import type { ScreenVocabulary } from '@polymorph/screen'

/**
 * The components a screen is drawn with, by member name.
 *
 * The React foundation knows no member, so the host passes a selective map
 * made with `createScreenMembers`, a vendored copy, or a map of its own. A
 * compound part is read from its member
 * (`members.Table.Row`), or from a key of its own (`members['Table.Row']`),
 * which is how a map of lazy components gives one.
 */
export type ScreenMembers = Readonly<Record<string, unknown>>

/** One tree-shakeable member and the generated run-time metadata it needs. */
export interface ScreenMemberDefinition<Component = unknown> {
  readonly name: string
  readonly component: Component
  readonly vocabulary: ScreenVocabulary
}

/** A member exported by `@polymorph/react-ui/screen`. */
export function defineScreenMember<Component>(
  name: string,
  component: Component,
  vocabulary: ScreenVocabulary,
): ScreenMemberDefinition<Component> {
  return { name, component, vocabulary }
}

type ComponentsOf<Definitions extends Readonly<Record<string, ScreenMemberDefinition>>> = {
  readonly [Name in keyof Definitions]: Definitions[Name]['component']
}

/** The selected vocabulary attached to a component map without becoming one of its members. */
export interface ScreenMemberSelection {
  readonly names: readonly string[]
  readonly vocabulary: ScreenVocabulary
}

const SELECTIONS = new WeakMap<object, ScreenMemberSelection>()

/**
 * Makes the component map a `ScreenView` draws from tree-shakeable member
 * definitions. The map is also the allowlist: a screen cannot name a member
 * the application did not import here.
 */
export function createScreenMembers<
  const Definitions extends Readonly<Record<string, ScreenMemberDefinition>>,
>(definitions: Definitions): ComponentsOf<Definitions> & ScreenMembers {
  const components: Record<string, unknown> = {}
  const fragments: ScreenVocabulary[] = []
  const names: string[] = []
  for (const [name, definition] of Object.entries(definitions)) {
    if (definition.name !== name) {
      throw new Error(
        `createScreenMembers: \`${name}\` contains the definition for \`${definition.name}\``,
      )
    }
    components[name] = definition.component
    fragments.push(definition.vocabulary)
    names.push(name)
  }
  const members = Object.freeze(components) as ComponentsOf<Definitions> & ScreenMembers
  SELECTIONS.set(members, { names: Object.freeze(names), vocabulary: selectVocabulary(fragments) })
  return members
}

/** The selective metadata attached by `createScreenMembers`, when present. */
export function selectionFor(members: ScreenMembers): ScreenMemberSelection | null {
  return SELECTIONS.get(members) ?? null
}

/** Whether a value has the run-time vocabulary's public shape. */
function isVocabulary(value: unknown): value is ScreenVocabulary {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<ScreenVocabulary>
  return (
    typeof candidate.version === 'string' &&
    Array.isArray(candidate.components) &&
    Array.isArray(candidate.exceptions?.primitives)
  )
}

/**
 * The vocabulary a custom member map carries as `SCREEN_VOCABULARY`.
 * A selective map carries its metadata in `SELECTIONS` instead.
 */
export function vocabularyFor(members: ScreenMembers): ScreenVocabulary | null {
  const vocabulary = own(members, 'SCREEN_VOCABULARY')
  return isVocabulary(vocabulary) ? vocabulary : null
}

/**
 * A component the renderer draws: a function, or one of React's component
 * objects (`memo`, `lazy`). Its props are the member's own, and the walk
 * passes only those.
 */
export type MemberComponent = ComponentType<Record<string, unknown>>

/** The own property of a value, never one it inherits: `constructor` names nothing. */
function own(value: unknown, key: string): unknown {
  if ((typeof value !== 'object' && typeof value !== 'function') || value === null) return undefined
  return Object.prototype.hasOwnProperty.call(value, key)
    ? (value as Record<string, unknown>)[key]
    : undefined
}

/**
 * Whether a value is a component. A component object (`memo`, `forwardRef`,
 * `lazy`) carries React's `$$typeof`; a plain object that holds parts is not
 * one.
 */
function isComponent(value: unknown): value is MemberComponent {
  return (
    typeof value === 'function' ||
    (typeof value === 'object' && value !== null && '$$typeof' in value)
  )
}

/**
 * The component that draws `'A'` or `'A.B'`, or `null` when the members hold
 * none. A part is the member's property of that name, by the validator's rule
 * that a name has one segment or two.
 */
export function componentFor(members: ScreenMembers, name: string): MemberComponent | null {
  const direct = own(members, name)
  if (isComponent(direct)) return direct
  const segments = name.split('.')
  const [owner, part] = segments
  if (segments.length !== 2 || owner === undefined || part === undefined) return null
  const found = own(own(members, owner), part)
  return isComponent(found) ? found : null
}
