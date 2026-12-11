import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import {
  FrameworkMismatchError,
  planInstall,
  UnknownItemError,
  UnshippedMemberError,
  type InstallPlan,
} from '@polymorph/cli'
import {
  DEFAULT_FRAMEWORK,
  DEFAULT_PLATFORM,
  renderSystemCard,
  type Framework,
  type FrameworkEntry,
  type Platform,
  type Registry,
  type RegistryComponent,
  type RegistryDataType,
  type RegistrySystem,
} from '@polymorph/registry'
import { composeRuntimeCard } from '@polymorph/registry/runtime-card'
import type { AddressPolicy } from '@polymorph/registry/runtime-members'
import { compactTable, expandTable, type ScreenTable } from '@polymorph/registry/screen-table'
import { NEAREST_NAME, searchRegistry, type SearchFilters } from '@polymorph/registry/search'
import { queryFor, testingRow, type FoundPart } from '@polymorph/registry/testing-reference'
import { nearest } from '@polymorph/spec'
import { SPEC_ID } from '@polymorph/spec/schema'

import { installFrameworkOf, projectFramework } from './project'
import type { ToolContext } from './tools'

/**
 * The tools that look the system up: `search_components`, `get_component`,
 * `get_install_plan`, `get_system_card` and `get_theme_axes`. Each answers from
 * the registry, and none loads the red rules, the emitter or a parser, so the
 * server loads this module on the first lookup and the checks' modules on the
 * first check (`server.ts`).
 */

/**
 * The platforms and frameworks the registry maps the vocabulary to, for the
 * argument schemas of the tools that take one. Re-exported from the registry,
 * so the server names no platform of its own.
 */
export { FRAMEWORKS } from '@polymorph/registry/frameworks'
export { PLATFORMS } from '@polymorph/registry/platforms'
export { ADDRESS_POLICIES } from '@polymorph/registry/runtime-members'
export type { Framework, Platform }

/* -------------------------------------------------------------------------- */
/* search_components                                                          */
/* -------------------------------------------------------------------------- */

export interface SearchArgs {
  query?: string
  tier?: string
  origin?: 'installed' | 'vendored'
  /** Leaves out the members absent on this platform. `web` when omitted. */
  platform?: Platform
  /** Leaves out the members this web framework's vocabulary does not ship. `react` when omitted. */
  framework?: Framework
  limit?: number
}

export interface SearchHit {
  name: string
  tier: string
  origin: string
  purpose: string
  /** Why this matched, so a wrong hit is recognisably wrong. */
  matched: string
}

const DEFAULT_LIMIT = 20

/** How many nearest names an answer that matched nothing offers. */
const NEAREST_LIMIT = 3

/**
 * Discovery. An agent uses this tool first, so it decides whether the agent
 * finds the right component or invents one.
 *
 * Results are ranked, and the ranking is the core of the design. A name match
 * beats another name the alias table gives a member, which beats a purpose
 * match, which beats a prop match, because "combobox" should return Combobox
 * and not the four components that mention one in a sentence. Every hit says
 * which kind of match it was, so an agent reading a list of near misses can
 * tell a real answer from a coincidence.
 *
 * An empty query lists the catalogue. That is a real use: "what is in this
 * system" comes before "what does this system call a dropdown", and a search
 * tool that required a term would make an agent guess one.
 *
 * A query that matches nothing is answered with the members whose names are
 * nearest it (`nearest` in `@polymorph/spec`, the near answer the spec check's
 * faults give), each hit's `matched` saying so (`NEAREST_NAME`). An empty
 * answer tells an agent the system has no such member, and it builds one.
 *
 * The platform defaults to the web, where every member exists. An agent
 * building for a phone platform passes it, so a member with no rendering there
 * is never offered.
 */
export function searchComponents(context: ToolContext, args: SearchArgs = {}): SearchHit[] {
  // The ranking itself is in the registry, so the workbench's Components page
  // and this tool give the same answer to the same query. Neither front
  // computes what the registry does not know.
  const filters: SearchFilters = {
    tier: args.tier,
    origin: args.origin,
    platform: args.platform ?? DEFAULT_PLATFORM,
    framework: args.framework ?? DEFAULT_FRAMEWORK,
  }
  const hits = searchRegistry(context.registry, {
    ...filters,
    query: args.query,
    limit: args.limit ?? DEFAULT_LIMIT,
  })
  const query = (args.query ?? '').trim()
  if (hits.length > 0 || query === '') return hits

  // Every member the filters keep, so a near name is one the caller can use.
  const offered = searchRegistry(context.registry, filters)
  const names = offered.map((hit) => hit.name)
  const words = [query, ...query.split(/[\s_-]+/).filter((word) => word.length >= 4)]
  const near = [...new Set(words.flatMap((word) => nearest(word, names, 'members')))]
  return near
    .slice(0, Math.min(NEAREST_LIMIT, args.limit ?? NEAREST_LIMIT))
    .flatMap((name) => offered.filter((hit) => hit.name === name))
    .map((hit) => ({ ...hit, matched: NEAREST_NAME }))
}

/* -------------------------------------------------------------------------- */
/* get_component                                                              */
/* -------------------------------------------------------------------------- */

export interface ComponentArgs {
  /** One member: `DatePicker`, `date-picker` or `datepicker`. */
  name?: string
  /** Several members, read in one answer whose shape is `ComponentsAnswer`. */
  names?: string[]
  /**
   * The framework whose reading the answer holds. Omitted, the project's
   * (`projectFramework`), or React's when the server has no project.
   */
  framework?: Framework
  /** The actual files. Off by default: a full closure is a lot of context. */
  source?: boolean
  /** The registry's whole entry: every framework, and the paths of this repository. */
  full?: boolean
}

/**
 * A member as one framework's author reads it: the registry's entry, with
 * what only this repository or a member's own author uses left out. Those are
 * the repository's paths (`files`, `spec`, each framework's sources and states,
 * and the file closure, which `get_install_plan` answers, none of which a
 * project has), the tokens and selectors the member's recipe reads, and the
 * order its spec lists its props in. `frameworks` holds the one framework's
 * entry, and `dependencies` are that framework's members and packages.
 * `full: true` answers with the whole entry instead.
 */
export type MemberReading = Omit<
  RegistryComponent,
  'files' | 'spec' | 'tokens' | 'requiredSelectors' | 'specOrder' | 'frameworks' | 'dependencies'
> & {
  frameworks: Partial<Record<Framework, Omit<FrameworkEntry, 'shell'>>>
  dependencies: { components: string[]; packages: string[] }
  /**
   * The role and name a test finds each part by, with the Testing Library query that finds it,
   * read from the behaviour contract as the docs site's testing page reads it. Absent when the
   * contract states no role.
   */
  find?: (FoundPart & { query: string })[]
}

export interface ComponentAnswer {
  /** The member as `framework` reads it, or the registry's whole entry with `full`. */
  component: MemberReading | RegistryComponent
  /**
   * The named data types the member's props and its parts' props take, and
   * the types those name, each with its fields. A prop typed `PromptTrigger[]`
   * says nothing a model can write until the fields of `PromptTrigger` are
   * beside it.
   */
  types: RegistryDataType[]
  files?: { path: string; contents: string }[]
}

/** Several members in one answer: each member's reading, and the data types they name, once. */
export interface ComponentsAnswer {
  components: (MemberReading | RegistryComponent)[]
  types: RegistryDataType[]
  files?: { path: string; contents: string }[]
  /** A name that is no member, with the names nearest it. */
  unknown?: string[]
}

export class UnknownComponentError extends Error {
  constructor(
    readonly asked: string,
    readonly suggestions: string[],
  ) {
    super(
      suggestions.length === 0
        ? `polymorph: no component called "${asked}"`
        : `polymorph: no component called "${asked}" — did you mean ${suggestions.join(', ')}?`,
    )
    this.name = 'UnknownComponentError'
  }
}

/** `get_component` called with neither `name` nor `names`. */
export class NoComponentNamedError extends Error {
  constructor() {
    super('polymorph: name a member with `name`, or several with `names`')
    this.name = 'NoComponentNamedError'
  }
}

const fold = (name: string) => name.replace(/[^a-z0-9]/gi, '').toLowerCase()

/**
 * One component, or several: the prop surface, the lawful cells, the states,
 * and, when asked, the source those descriptions came from.
 *
 * The answer is one framework's reading. A member's entry in the registry
 * holds every framework's file closure under this repository's paths, which a
 * consumer does not have and which is up to half the entry. The framework is
 * the one asked for, or the project's, or React's.
 *
 * `source` is off by default to save context, not for safety. Dialog's own
 * three files are a few hundred lines, but its *closure* is fourteen files. An
 * agent that asked for a component and got fourteen files has spent its context
 * budget. So the default answer is the description, and the files need a
 * second, explicit request.
 *
 * A wrong name gets suggestions, not an empty result. An agent that asked for
 * `Modal` and received `[]` will conclude the system has no modal and build
 * one. The same agent told "did you mean Dialog" will not.
 */
export function getComponent(
  context: ToolContext,
  args: ComponentArgs & { names: string[] },
): ComponentsAnswer
export function getComponent(context: ToolContext, args: ComponentArgs): ComponentAnswer
export function getComponent(
  context: ToolContext,
  args: ComponentArgs,
): ComponentAnswer | ComponentsAnswer {
  const framework = args.framework ?? projectFramework(context) ?? DEFAULT_FRAMEWORK
  const asked = [...(args.name === undefined ? [] : [args.name]), ...(args.names ?? [])]
  if (asked.length === 0) throw new NoComponentNamedError()

  const found: RegistryComponent[] = []
  const unknown: UnknownComponentError[] = []
  for (const name of asked) {
    const wanted = fold(name)
    const component = context.registry.components.find((entry) => fold(entry.name) === wanted)
    if (component === undefined)
      unknown.push(new UnknownComponentError(name, suggestionsFor(context, name)))
    else if (!found.includes(component)) found.push(component)
  }
  if (found.length === 0) {
    if (unknown.length === 1) throw unknown[0] as UnknownComponentError
    throw new UnknownComponentError(
      asked.join(', '),
      [...new Set(unknown.flatMap((error) => error.suggestions))].slice(0, NEAREST_LIMIT),
    )
  }

  const reading = (component: RegistryComponent) =>
    args.full === true ? component : readingOf(component, framework)
  const types = typesOf(context, found)
  const files =
    args.source === true
      ? found.flatMap((component) => sourceOf(context, component, framework))
      : undefined

  if (args.names === undefined) {
    const component = found[0] as RegistryComponent
    return { component: reading(component), types, ...(files === undefined ? {} : { files }) }
  }
  return {
    components: found.map(reading),
    types,
    ...(files === undefined ? {} : { files }),
    ...(unknown.length === 0 ? {} : { unknown: unknown.map((error) => error.message) }),
  }
}

/** A member as one framework reads it (`MemberReading`). */
function readingOf(component: RegistryComponent, framework: Framework): MemberReading {
  const {
    files: _files,
    spec: _spec,
    tokens: _tokens,
    requiredSelectors: _requiredSelectors,
    specOrder: _specOrder,
    frameworks,
    dependencies,
    ...rest
  } = component
  const { status, reason, shell } = frameworks[framework]
  const depends = shell?.dependencies ?? dependencies
  const found = testingRow(component)?.parts ?? []
  return {
    ...rest,
    frameworks: { [framework]: reason === undefined ? { status } : { status, reason } },
    dependencies: { components: depends.components, packages: depends.packages },
    ...(found.length === 0
      ? {}
      : { find: found.map((part) => ({ ...part, query: queryFor(part) })) }),
  }
}

/**
 * The data types the members' printed prop types name, in the order they are
 * first named, followed through each type's fields and each union's members.
 */
function typesOf(context: ToolContext, components: RegistryComponent[]): RegistryDataType[] {
  const catalogue = new Map(context.registry.dataTypes.map((type) => [type.name, type]))
  const reached = new Map<string, RegistryDataType>()
  const queue: RegistryDataType[] = []
  const read = (printed: string) => {
    for (const name of printed.match(/\b[A-Z][A-Za-z0-9]*\b/g) ?? []) {
      const type = catalogue.get(name)
      if (type === undefined || reached.has(name)) continue
      reached.set(name, type)
      queue.push(type)
    }
  }
  for (const component of components) {
    for (const prop of component.props) read(prop.type)
    for (const part of component.parts) for (const prop of part.props) read(prop.type)
  }
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    for (const name of next.union ?? []) read(name)
    for (const field of next.fields) read(field.type)
  }
  return [...reached.values()]
}

/**
 * What to suggest when the name is wrong. A name is wrong in two ways.
 *
 * **A near miss**: `Dialogue`, `Combo`, `Datepicker`. The nearest names by
 * spelling (`nearest` in `@polymorph/spec`) catch these, and search does not,
 * because the invented word appears in no purpose.
 *
 * **The industry word**: `Modal` for Dialog. No edit distance connects these,
 * but the alias table does, and so does search: Dialog's purpose starts "Modal
 * interruption", so the catalogue answers with the component it has.
 *
 * So both run, nearest first. An empty result is the outcome to avoid. An
 * agent told the system has no modal will build one, which is the invisible
 * deviation the system exists to prevent.
 */
function suggestionsFor(context: ToolContext, asked: string): string[] {
  const names = context.registry.components.map((entry) => entry.name)
  const byName = nearest(asked, names, 'members', NEAREST_LIMIT)
  const bySearch = searchRegistry(context.registry, { query: asked, limit: NEAREST_LIMIT }).map(
    (hit) => hit.name,
  )
  return [...new Set([...byName, ...bySearch])].slice(0, NEAREST_LIMIT).map((name) => `"${name}"`)
}

/**
 * The files that make up this component in the framework, not its closure:
 * the member, its recipe and its states fixture. The closure is
 * `get_install_plan`'s answer. Mixing the two would turn "show me Button" into
 * seven files of layout primitives.
 */
function sourceOf(
  context: ToolContext,
  component: RegistryComponent,
  framework: Framework,
): { path: string; contents: string }[] {
  const shell = component.frameworks[framework].shell
  const paths =
    shell === undefined
      ? [component.files.source, component.files.styles, component.files.states]
      : [...shell.sources, component.files.styles, shell.states]
  return paths
    .filter((path): path is string => path !== null)
    .filter((path) => existsSync(resolve(context.root, path)))
    .map((path) => ({ path, contents: readFileSync(resolve(context.root, path), 'utf8') }))
}

/* -------------------------------------------------------------------------- */
/* get_install_plan                                                           */
/* -------------------------------------------------------------------------- */

export interface InstallPlanArgs {
  items: string[]
  dir?: string
  /**
   * The web framework whose members are vendored. Omitted, it is the one the
   * project's install manifest records, or `react`; one that differs from the
   * manifest's is refused, as `polymorph add` refuses it.
   */
  framework?: Framework
}

/**
 * What `polymorph add` would do, without doing it.
 *
 * This is the CLI's own resolver. `planInstall` is a pure function of the
 * registry and a list of names, so a protocol can expose it directly. The MCP
 * server has no separate idea of what an install is. If it had one, the two
 * would eventually disagree, and the agent would be the one to hit the
 * difference.
 *
 * The answer also describes the command: an agent that gets a plan knows what
 * `install`, or a person running `polymorph add …`, will do before it runs.
 */
export function getInstallPlan(context: ToolContext, args: InstallPlanArgs): InstallPlan {
  const framework = installFrameworkOf(context, args.framework)
  return planInstall(context.registry, args.items, {
    ...(args.dir ? { dir: args.dir } : {}),
    ...(framework === 'react' ? {} : { framework }),
  })
}

export { FrameworkMismatchError, UnknownItemError, UnshippedMemberError }

/* -------------------------------------------------------------------------- */
/* get_system_card                                                            */
/* -------------------------------------------------------------------------- */

export interface SystemCardArgs {
  /** The platform the vocabulary section is rendered for. `web` when omitted. */
  platform?: Platform
  /**
   * The web framework the card is written for. For `vue`, `svelte`, `solid`,
   * `angular` or `elements` it names that framework's packages and how a prop
   * reads there, and leaves out members with no shell in it. `react` when
   * omitted. For the run-time card, `react` or `elements`.
   */
  framework?: Framework
  /**
   * The run-time card in place of the system card: the text a host puts in a
   * model's system prompt for a screen the model writes while the product
   * runs, as `runtimeCard` from `@polymorph/screen/card` returns it.
   */
  runtime?: boolean
  /** With `runtime`: the members the host allows. The framework's default when omitted. */
  members?: string[]
  /** With `runtime`: `allowed` (the default) or `refused`, for a host that takes no address. */
  addresses?: AddressPolicy
}

/** The frameworks a screen is drawn in at run time: React's renderer, and `<poly-screen>` for every other. */
export const RUNTIME_FRAMEWORKS: readonly Framework[] = ['react', 'elements']

/** Arguments `get_system_card` cannot answer, with the sentence that says why. */
export class SystemCardError extends Error {
  constructor(message: string) {
    super(`polymorph: ${message}`)
    this.name = 'SystemCardError'
  }
}

/** The run-time table of each registry, made once: what `@polymorph/screen` ships, built from it. */
const TABLES = new WeakMap<Registry, ScreenTable>()

function runtimeTable(registry: Registry): ScreenTable {
  let table = TABLES.get(registry)
  if (table === undefined) {
    table = expandTable(compactTable(registry))
    TABLES.set(registry, table)
  }
  return table
}

/**
 * The whole vocabulary compressed for a context window: a few thousand tokens,
 * kept under the character budget in `packages/registry/src/card.test.ts`.
 *
 * For a platform other than the web, the vocabulary section leaves out the
 * members absent there and says how each adapted one renders. The card is the
 * registry's own rendering either way (`renderSystemCard`).
 *
 * With `runtime`, the run-time card instead, composed by the registry from the
 * table `@polymorph/screen` ships, which `expandTable(compactTable(registry))`
 * is: the text `runtimeCard` returns for the same framework, members and
 * addresses (`packages/mcp/src/verbs.test.ts` holds the two equal).
 */
export function getSystemCard(context: ToolContext, args: SystemCardArgs = {}): string {
  if (args.runtime !== true) {
    if (args.members !== undefined || args.addresses !== undefined) {
      throw new SystemCardError(
        '`members` and `addresses` choose the run-time card: pass `runtime: true` with them',
      )
    }
    return renderSystemCard(context.registry, {
      platform: args.platform ?? DEFAULT_PLATFORM,
      framework: args.framework ?? DEFAULT_FRAMEWORK,
    })
  }
  if ((args.platform ?? DEFAULT_PLATFORM) !== DEFAULT_PLATFORM) {
    throw new SystemCardError(
      `nothing draws a screen at run time on ${args.platform ?? ''}: a native screen is emitted ` +
        'from a spec at build time, so the run-time card is for the web',
    )
  }
  const framework = args.framework ?? DEFAULT_FRAMEWORK
  if (!RUNTIME_FRAMEWORKS.includes(framework)) {
    throw new SystemCardError(
      `${framework} has no run-time renderer of its own: a page in it draws with \`<poly-screen>\`, ` +
        'so its run-time card is `elements`’s',
    )
  }
  const table = runtimeTable(context.registry)
  if (args.members !== undefined) {
    const known = new Set([
      ...table.components.map((member) => member.name),
      ...table.exceptions.primitives.map((primitive) => primitive.name),
    ])
    const unknown = args.members.filter((name) => !known.has(name))
    if (unknown.length > 0) {
      throw new SystemCardError(
        `no member called ${unknown.map((name) => `"${name}"`).join(', ')} — \`members\` names ` +
          'members and exception primitives, and a part comes with its member',
      )
    }
  }
  return composeRuntimeCard(table, {
    framework,
    spec: SPEC_ID,
    ...(args.members === undefined ? {} : { members: args.members }),
    ...(args.addresses === undefined ? {} : { addresses: args.addresses }),
  })
}

/* -------------------------------------------------------------------------- */
/* get_theme_axes                                                             */
/* -------------------------------------------------------------------------- */

export interface ThemeArgs {
  /** Every `--pm-*` property a theme emits. Off by default, because they are most of the answer's size. */
  customProperties?: boolean
  /**
   * Each system's `tokenValues`: what every colour, space, radius, type-size,
   * size and duration token is worth with its default palette. Off by default,
   * because together they are larger than the rest of the answer.
   */
  tokenValues?: boolean
}

/** A system as the answer gives it: its `tokenValues` only when they were asked for. */
export type ThemeSystem = Omit<RegistrySystem, 'tokenValues'> & {
  tokenValues?: RegistrySystem['tokenValues']
}

export type ThemeAnswer = Omit<Registry['theme'], 'customProperties' | 'prepaint' | 'systems'> & {
  systems: ThemeSystem[]
  customProperties?: string[]
}

/**
 * The parameter space: the axes, the systems that assign them, the palettes
 * that colour them, the token scales and the colour roles.
 *
 * Systems and palettes are listed separately, not combined. Agents often ask
 * "what can I change?", so the answer states that the two lists combine
 * freely: a theme is one system paired with one palette, and every palette is
 * lawful on every system. A catalogue of every pairing would publish a
 * cross-product instead of the two decisions it is made of.
 *
 * The custom properties are behind a flag for the same reason `get_component`
 * hides source. They are the longest list in the registry, and an agent
 * writing a *screen* never needs them. They matter to whoever writes a recipe,
 * which is a different job on the other side of the boundary. Each system's
 * token values are behind a flag for the same reason. They are what a lint
 * config compares raw values with, and `polymorph init` writes them there.
 *
 * The pre-paint script is not included. It is an install detail, it is in the
 * install plan, and a theme question should not be answered with a `<script>`.
 */
export function getThemeAxes(context: ToolContext, args: ThemeArgs = {}): ThemeAnswer {
  const { customProperties, prepaint: _prepaint, systems, ...rest } = context.registry.theme
  const answer: ThemeAnswer = {
    ...rest,
    systems: args.tokenValues
      ? systems
      : systems.map(({ tokenValues: _tokenValues, ...system }) => system),
  }
  return args.customProperties ? { ...answer, customProperties } : answer
}
