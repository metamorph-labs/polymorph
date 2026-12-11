import {
  readElements,
  type Alternative,
  type Diagnostic,
  type VerifyOptions,
  type WrittenAttribute,
  type WrittenElement,
} from '@polymorph/rules/verify'
import {
  FRAMEWORK_FOUNDATION,
  FRAMEWORK_VOCABULARY,
  type Framework,
} from '@polymorph/registry/frameworks'

import { angularMemberSelector } from './emit-angular'
import { checkMember, type MemberFault, type SpecVocabulary } from './validate'

/**
 * Code checked against the registry: each member a file writes, each prop it
 * gives one and each literal value.
 *
 * The red rules ask whether code makes a design decision, and pass code that
 * names a member the vocabulary lacks (`<Modal>`), a prop a member does not
 * take (`<Stack padding={4}>`) or a value a prop does not hold
 * (`<Badge tone="red">`). A compiler would refuse each, and an agent that
 * validates before it compiles would be told the code is lawful. So the same
 * check a spec gets (`checkMember` in `validate.ts`) runs over what code
 * writes, read by `readElements` in `@polymorph/rules/verify`, and each fault
 * names the nearest lawful answer in the words a spec's fault uses.
 *
 * **What is checked.** An element is a member when its name is imported from a
 * vocabulary or a foundation package (`@polymorph/react-ui`, …, or the module
 * the caller names), from a vendored member's own file (`./actions/Button`),
 * when an Angular template names it by its selector (`pm-button`), or when a
 * fragment with no imports writes a member's name it does not declare. The
 * frameworks read are React and Solid (TSX), Vue (a single-file component's
 * template), Svelte (a component's markup) and Angular (a component's
 * template). An elements page is HTML, which nothing here reads.
 *
 * **What is left alone.** A component the file declares or imports from
 * elsewhere; a name the vocabulary package exports that is not a member
 * (`Toaster`, `PageTransitions`); a prop that is not the member's to declare
 * (`key`, `ref`, `aria-*`, `data-*`, the `patch` escape) or a style, which the
 * red rules answer; a value computed when the page runs; and every required
 * prop of an element that spreads props it does not list. An icon name that
 * is not a house role is left alone when a brand's icon declaration could add
 * it (lower kebab case, `damson`), because the declaration is the project's and
 * is not read here; `arrowLeft` or `Trash` is reported. A name a vendored
 * import or a selector does not resolve is not reported, because only a
 * vocabulary package's own names are known to be the vocabulary's.
 */

/** The check's own rules, as a red rule's report names its rule. */
export const CODE_CHECKS = {
  member: 'registry/member',
  prop: 'registry/prop',
  value: 'registry/value',
  required: 'registry/required',
} as const

/** What each of the check's rules is for, and the ladder rungs that answer it, as the registry's laws say it for a red rule. */
export const CODE_LAWS: readonly { name: string; summary: string; climb: readonly number[] }[] = [
  {
    name: CODE_CHECKS.member,
    summary: 'Code composes members the vocabulary has, under the names it gives them.',
    climb: [4, 5],
  },
  {
    name: CODE_CHECKS.prop,
    summary: 'A member is given only the props it declares.',
    climb: [1, 3, 4],
  },
  {
    name: CODE_CHECKS.value,
    summary: 'A prop is given a value its type holds, and a variant and tone the grid has.',
    climb: [1, 2, 3],
  },
  {
    name: CODE_CHECKS.required,
    summary: 'A member is given every prop it requires, and content only where it takes it.',
    climb: [1],
  },
]

/**
 * The names a vocabulary or foundation package exports that are not members
 * and have no props the registry records: the page-transition hosts, the
 * provider marks, the toast host and the Solid and Svelte foundations'
 * helpers. `code.test.ts` holds the list to the packages' exports.
 */
export const NOT_MEMBERS: ReadonlySet<string> = new Set([
  'BrandMark',
  'Each',
  'Glyph',
  'Held',
  'Keyed',
  'PageTransition',
  'PageTransitions',
  'Portal',
  'Render',
  'ResolvedSlot',
  'SlotOutlet',
  'SlotScope',
  'SlotText',
  'Toaster',
])

/** Props no member declares and no check reads: framework keys, accessibility and data attributes, the patch escape and styles. */
const UNREAD = new Set(['key', 'ref', 'patch', 'className', 'class', 'classList', 'style', 'css'])

const unread = (prop: string): boolean => UNREAD.has(prop) || /^(aria|data)-/.test(prop)

/** The registry a check reads: the spec check's vocabulary, with each member's other exports and files. */
export type CodeVocabulary = SpecVocabulary & {
  readonly components: readonly (SpecVocabulary['components'][number] & {
    readonly exports?: readonly { readonly name: string; readonly kind: string }[]
    readonly files?: { readonly source?: string }
  })[]
}

export interface CodeOptions extends Pick<VerifyOptions, 'filename' | 'surface'> {
  /** The web framework the code is written in. `react` when absent. */
  framework?: Framework
  /**
   * The module the project imports its members from, beside the vocabulary
   * packages, or `null` for a project that vendors them.
   */
  vocabulary?: string | null
}

export interface CodeCheck {
  /** One per fault, in the shape of a red rule's report. */
  faults: Diagnostic[]
  /** Set when the code could not be read. */
  fatal: string | null
}

/** The names a check resolves, made once for each registry. */
interface Names {
  /** Members, primitives and parts, by the name a file writes. */
  readonly members: ReadonlySet<string>
  /** A name a vocabulary package exports and the check does not judge. */
  readonly unjudged: ReadonlySet<string>
  /** A member's file's name, without its extension, to the names it exports. */
  readonly files: ReadonlyMap<string, ReadonlySet<string>>
  /** An Angular selector to the member or part it names. */
  readonly selectors: ReadonlyMap<string, string>
}

const NAMES = new WeakMap<CodeVocabulary, Names>()

function namesOf(registry: CodeVocabulary): Names {
  const cached = NAMES.get(registry)
  if (cached !== undefined) return cached
  const members = new Set<string>()
  const unjudged = new Set<string>(NOT_MEMBERS)
  const files = new Map<string, Set<string>>()
  const selectors = new Map<string, string>()
  const file = (source: string | undefined, name: string) => {
    const base = source === undefined ? undefined : fileOf(source)
    if (base === undefined) return
    files.set(base, new Set([...(files.get(base) ?? []), name]))
  }
  for (const component of registry.components) {
    members.add(component.name)
    selectors.set(angularMemberSelector(component.name), component.name)
    file(component.files?.source, component.name)
    for (const part of component.parts) {
      const name = `${component.name}.${part.name}`
      members.add(name)
      selectors.set(angularMemberSelector(name), name)
    }
    for (const exported of component.exports ?? []) {
      if (exported.name === component.name) continue
      unjudged.add(exported.name)
      file(component.files?.source, exported.name)
    }
  }
  for (const primitive of registry.exceptions.primitives) {
    members.add(primitive.name)
    selectors.set(angularMemberSelector(primitive.name), primitive.name)
  }
  const names = { members, unjudged, files, selectors }
  NAMES.set(registry, names)
  return names
}

/** The packages a member is imported from: each framework's vocabulary and foundation. */
const PACKAGES = new Set([
  ...Object.values(FRAMEWORK_VOCABULARY),
  ...Object.values(FRAMEWORK_FOUNDATION),
])

/** Whether a module is one of the packages, or a subpath of one (`@polymorph/react/screen`). */
const inPackage = (module: string, packages: ReadonlySet<string>): 'root' | 'subpath' | null =>
  packages.has(module)
    ? 'root'
    : [...packages].some((name) => module.startsWith(`${name}/`))
      ? 'subpath'
      : null

/**
 * A member's file as a vendored copy keeps it: its tier's directory and its
 * name, without the extension (`actions/Button`). `polymorph add` copies a
 * member into a directory of its tier, so a file of the same name elsewhere
 * (`screens/SettingsPage`) is the application's own.
 */
function fileOf(path: string): string | undefined {
  const [file, tier] = path
    .replace(/\.[a-z]+$/, '')
    .split('/')
    .reverse()
  return file === undefined || tier === undefined || file === '' ? undefined : `${tier}/${file}`
}

/** How an element is judged: as a member, as a name the vocabulary lacks, or not at all. */
type Judged = { kind: 'member'; name: string } | { kind: 'unknown'; name: string } | null

function judged(element: WrittenElement, names: Names, packages: ReadonlySet<string>): Judged {
  const { source } = element
  if (source.kind === 'selector') {
    const name = names.selectors.get(element.name)
    return name === undefined ? null : { kind: 'member', name }
  }
  const [head = element.name] = element.name.split('.')
  if (names.unjudged.has(head)) return null
  if (source.kind === 'none') {
    return names.members.has(head) ? { kind: 'member', name: element.name } : null
  }
  if (source.kind !== 'import') return null
  const known = names.members.has(element.name) || names.members.has(head)
  const from = inPackage(source.module, packages)
  // A package's root exports the vocabulary, so a name it does not have is a
  // fault. A subpath exports other things too (`@polymorph/react/screen`).
  if (from === 'root') {
    return known ? { kind: 'member', name: element.name } : { kind: 'unknown', name: element.name }
  }
  if (from === 'subpath') return known ? { kind: 'member', name: element.name } : null
  // A vendored member is imported from its own file, in its tier's directory.
  const file = fileOf(source.module.replace(/\/$/, ''))
  return file !== undefined && names.files.get(file)?.has(source.imported) === true && known
    ? { kind: 'member', name: element.name }
    : null
}

/** A written value as the spec check reads one: a literal, or an object no check reads. */
const valueOf = (attribute: WrittenAttribute): unknown =>
  'literal' in attribute.value ? attribute.value.literal : {}

/**
 * Checks code against the registry. See the top of this file for what is
 * read and what is left alone.
 */
export function checkCode(
  registry: CodeVocabulary,
  source: string,
  options: CodeOptions = {},
): CodeCheck {
  const framework = options.framework ?? 'react'
  const read = readElements(source, {
    framework,
    ...(options.filename === undefined ? {} : { filename: options.filename }),
    ...(options.surface === undefined ? {} : { surface: options.surface }),
  })
  if (read.fatal !== null) return { faults: [], fatal: read.fatal }
  const names = namesOf(registry)
  const packages =
    typeof options.vocabulary === 'string' ? new Set([...PACKAGES, options.vocabulary]) : PACKAGES
  // In TSX, content is the `children` prop, and a member is a function whose
  // required props must all be given. A template gives a node as a slot and an
  // event as a listener, so only its data props are held.
  const tsx = framework === 'react' || framework === 'solid'

  const faults: Diagnostic[] = []
  for (const element of read.elements) {
    const judgement = judged(element, names, packages)
    if (judgement === null) continue
    const props: Record<string, unknown> = {}
    for (const attribute of element.attributes) {
      if (attribute.prop === null || unread(attribute.prop)) continue
      props[attribute.prop] = valueOf(attribute)
    }
    for (const slot of element.slots) props[slot] ??= {}
    const written = {
      component: judgement.name,
      props,
      children: element.children,
      complete: !element.spread,
    }
    const found = checkMember(registry, written, {
      framework: framework === 'elements' ? 'react' : framework,
      required: tsx ? 'all' : 'data',
      brandIcons: true,
    })
    for (const fault of found) faults.push(diagnosticOf(fault, element))
  }
  return { faults, fatal: null }
}

/** A fault as a red rule's report: at the attribute it is about, or at the element. */
function diagnosticOf(fault: MemberFault, element: WrittenElement): Diagnostic {
  const at =
    (fault.prop === null
      ? undefined
      : element.attributes.find((attribute) => attribute.prop === fault.prop)) ?? element
  return {
    rule: CODE_CHECKS[fault.kind],
    message: fault.message,
    line: at.line,
    column: at.column,
    endLine: at.endLine,
    endColumn: at.endColumn,
    fix: null,
    alternatives: distinct(fault.offers).flatMap((offer): Alternative[] =>
      offer.member === undefined && offer.prop === undefined
        ? []
        : [
            {
              ...(offer.member === undefined ? {} : { member: offer.member }),
              ...(offer.prop === undefined ? {} : { prop: offer.prop }),
              rung: 1,
            },
          ],
    ),
    severity: 'error',
  }
}

/** The offers a fault makes, each member and prop once: a value offered twice is one answer here. */
function distinct(offers: MemberFault['offers']): MemberFault['offers'] {
  const seen = new Set<string>()
  return offers.filter((offer) => {
    const key = `${offer.member ?? ''} ${offer.prop ?? ''}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
