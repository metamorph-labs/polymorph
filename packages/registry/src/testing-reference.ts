import type { RegistryComponent } from './vocabulary'

/**
 * What a test finds of each member and how it drives it, read from the member's behaviour
 * contract (its spec's `contract` fence, `docs/conformance.md`). The docs site's testing page
 * draws it for every member, and `get_component` and `polymorph component` answer it for one,
 * so both read the same rows.
 *
 * The contract's `role` and `name` statements say what role each part reads as and where its
 * name comes from. Its `key`, `click`, `focus` and `dismiss` statements say what drives it. The
 * conformance law runs each statement against every web framework, so a row here is a claim
 * that is checked, and a spec that changes a role changes its row. Nothing here is written by
 * hand about a member.
 */

type Statement = RegistryComponent['behaviour'][number]

/** Where a part's accessible name comes from. */
export type NameSource = { prop: string } | 'content' | null

/** One part a test finds by role. */
export interface FoundPart {
  /** The part's name in the spec's anatomy. `root` is the member itself. */
  part: string
  role: string
  /** The prop the part's name comes from, its own content, or `null` where the spec states none. */
  name: NameSource
  /**
   * The fixture entry the role is stated in, when the part exists only there (`open`), and
   * `null` when it is stated without one.
   */
  when: string | null
}

type KeyEffect = Extract<Statement, { kind: 'key' }>['effect']

/** What drives the member: a key or a click, the part it acts on, and the effect. */
export interface Drive {
  /** `Enter`, `Shift+Tab`, or `click`. */
  input: string
  effect: KeyEffect
  /** The part the input acts on. Absent for the member's own element. */
  on?: string
  /** The part a key that `focuses` puts focus in. */
  into?: string
}

export interface TestingRow {
  member: string
  tier: string
  parts: FoundPart[]
  drives: Drive[]
  /** Where focus goes when it opens, and where it goes back when it closes. */
  focus: { opens: string | null; closes: 'trigger' | 'previous' | 'nearest' | null }
  /** The gestures that close it, where it closes. */
  dismiss: 'outside' | 'escape' | 'both' | 'none' | null
}

export interface TestingReference {
  /** The members whose contract states a role for one of their parts, in registry order. */
  rows: TestingRow[]
  /** The members whose contract states no role, in registry order. */
  unstated: string[]
}

/** The state a statement holds in, or `null` when it holds in every entry the runner picks. */
const stateOf = (statement: Statement): string | null => statement.state ?? null

/** One member's row, or `null` when its contract states no role for any part. */
export function testingRow(component: RegistryComponent): TestingRow | null {
  const roles = component.behaviour.filter(
    (statement): statement is Extract<Statement, { kind: 'role' }> => statement.kind === 'role',
  )
  if (roles.length === 0) return null

  const names = new Map<string, NameSource>()
  for (const statement of component.behaviour) {
    if (statement.kind !== 'name' || names.has(statement.part)) continue
    names.set(statement.part, statement.from === 'children' ? 'content' : { prop: statement.from })
  }

  // A role stated from several entries is one part, read from its first statement.
  const parts = new Map<string, FoundPart>()
  for (const statement of roles) {
    if (parts.has(statement.part)) continue
    parts.set(statement.part, {
      part: statement.part,
      role: statement.role,
      name: names.get(statement.part) ?? null,
      when: stateOf(statement),
    })
  }

  // One drive for each input, effect and part, as the component page's keyboard table has one row.
  const drives = new Map<string, Drive>()
  let opens: string | null = null
  let closes: TestingRow['focus']['closes'] = null
  let dismiss: TestingRow['dismiss'] = null
  for (const statement of component.behaviour) {
    if (statement.kind === 'key' || statement.kind === 'click') {
      const input = statement.kind === 'key' ? statement.key : 'click'
      const on = statement.on === 'root' ? undefined : statement.on
      const id = `${input} ${statement.effect} ${on ?? ''}`
      if (drives.has(id)) continue
      drives.set(id, {
        input,
        effect: statement.effect,
        ...(on === undefined ? {} : { on }),
        ...(statement.kind === 'key' && statement.into !== undefined
          ? { into: statement.into }
          : {}),
      })
    } else if (statement.kind === 'focus') {
      if (statement.moment === 'on-open') opens ??= statement.part
      else closes ??= statement.target
    } else if (statement.kind === 'dismiss') {
      dismiss ??= statement.by
    }
  }

  return {
    member: component.name,
    tier: component.tier,
    parts: [...parts.values()],
    drives: [...drives.values()],
    focus: { opens, closes },
    dismiss,
  }
}

/** The reference for every member the registry holds. */
export function testingReference(components: readonly RegistryComponent[]): TestingReference {
  const rows: TestingRow[] = []
  const unstated: string[] = []
  for (const component of components) {
    const row = testingRow(component)
    if (row === null) unstated.push(component.name)
    else rows.push(row)
  }
  return { rows, unstated }
}

/**
 * The Testing Library query that finds a part, as a test writes it: its role, and the name it
 * takes, as the prop that gives it (`title`) or `text` for the words the part shows.
 */
export function queryFor(part: FoundPart): string {
  if (part.name === null) return `getByRole('${part.role}')`
  const name = part.name === 'content' ? 'text' : part.name.prop
  return `getByRole('${part.role}', { name: ${name} })`
}
