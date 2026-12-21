import { FRAMEWORK_VOCABULARY, type Framework } from '@polymorph/registry/frameworks'
import type { Registry } from '@polymorph/registry'
import type { Options as FormatOptions } from 'prettier'

import { restParameters } from './action-type'
import { absentNulls, admitsNull, readDataType, type SpecDataType } from './data-type'
import { angularScreen } from './emit-angular'
import { kotlinPackageOf, kotlinScreen } from './emit-kotlin'
import { MissingContractError } from './emit-native'
import { svelteScreen } from './emit-svelte'
import { swiftScreen } from './emit-swift'
import { MissingRegistryError, vueScreen, withNodeType } from './emit-vue'
import { lowerScreen, type LowerOptions } from './lower'
import {
  drawsNothingAt,
  isBinding,
  isDrawnFrom,
  isEach,
  isElement,
  isObjectValue,
  isWhen,
  onlyWhen,
  SCREEN_STATE_INPUT,
  stateLiteral,
  whenForm,
  type Binding,
  type ScreenPairing,
  type ScreenSpec,
  type SpecEach,
  type SpecElement,
  type SpecValue,
  type SpecWhen,
} from './schema'
import type { TypeScript } from './typescript-api'
import type { NativePackage } from './validate'

/**
 * Spec to TSX.
 *
 * The output is a *presentational component*. It takes what it needs as props
 * and renders a tree. This split is the emitter's one real design decision, and
 * the format forces it. A spec has no expression language, so it cannot hold
 * state, write a handler body or derive a value, and its output does not
 * compute either. Behaviour stays in a hand-written container that renders the
 * emitted view.
 *
 * This is also the split that testable React codebases use. The part a machine
 * writes is exactly the part with no decisions in it.
 *
 * **A lawful spec has no place to write a red-rule violation.** It has no field
 * for a `style` prop, a `className`, a stylesheet import, a raw `<div>` or a
 * motion binding. Validation requires each field this file prints as code (a
 * component's name, a binding, an input's type, an imported name) to be exactly
 * that (`validate.ts`, `input-type.ts`). A lawful spec can still *contain*
 * something the rules read as a design value, such as a label whose text is a
 * colour. So every entry point that writes an emitted file lints it first
 * (`lawful.ts`). `spec.test.ts` runs every shipped screen through the same
 * `@polymorph/rules/verify`.
 *
 * **Text is printed as text.** A spec's prose (its purpose, an input's doc, an
 * exception's reason) goes into comments, and its strings go into attributes and
 * between tags. Each of those places gives some characters a special meaning. A
 * comment ends at its terminator, an attribute decodes entities, and tag content
 * drops the whitespace around a line break. So each is written in a form where
 * the file says exactly what the author typed, and no sentence can close the
 * comment it sits in. The places that hold *code* (a component's name, a
 * binding, an input's type, an imported name) are not escaped here, because
 * code cannot be escaped into something else. Validation requires each to be
 * exactly what it claims to be.
 *
 * Prettier formats the result, because emitted code that fails
 * `prettier --check` cannot be committed.
 *
 * **This module reads no file and imports no compiler.** The formatter and
 * TypeScript's parser are passed in (`EmitTools`), so the same emitters run on
 * a server and in a page. `emit.ts` is the entry for node, which passes
 * Prettier, the consumer's Prettier config and TypeScript;
 * `emit-browser.ts` is the entry for a page, which is passed Prettier's
 * standalone build and loads each member package as data.
 *
 * **The framework is an option, not a field.** The same spec emits a Vue
 * single-file component with `{ framework: 'vue' }` (`emit-vue.ts`) and a
 * Svelte one with `{ framework: 'svelte' }` (`emit-svelte.ts`), each of which
 * reads each prop's type from the registry passed beside it, so it knows an
 * event or a node from a prop. `{ framework: 'solid' }` writes the TSX below
 * for Solid: the members come from `@polymorph/solid-ui`, and the inputs are
 * read from `props` instead of destructured. `{ framework: 'angular' }` writes
 * a standalone component with its template inline (`emit-angular.ts`), which
 * reads the registry as the Vue and Svelte emitters do. `{ framework:
 * 'elements' }` is refused (`ELEMENTS_UNEMITTED`).
 *
 * **The platform is a field.** A spec for `ios` emits SwiftUI (`emit-swift.ts`)
 * and one for `android` Jetpack Compose (`emit-kotlin.ts`): a model, an
 * actions record and a stateless view, against the platform's member package
 * passed as `native`. A native screen is held to the native screen contract's
 * law instead of the red rules, which read TSX, Vue, Svelte and Angular.
 */

/** The module every emitted file imports its members from. */
export const IMPORT_SOURCE = '@polymorph/react-ui'

/**
 * Why no screen is emitted for the elements. A spec's inputs include callbacks
 * and node renderers (`onRowClick`, a column's `cell`), and an HTML page has no
 * syntax that binds either to a member: a page sets them from a script beside
 * its markup. A spec is still validated against the elements vocabulary, and a
 * page is written from the system card.
 */
export const ELEMENTS_UNEMITTED =
  'a screen is not emitted for elements: HTML has no way to bind a screen’s callbacks and ' +
  'node renderers, which a page sets from a script beside its markup — write the page from ' +
  'the system card (`get_system_card` with `framework: "elements"`)'

/** A screen asked for in a framework no emitter writes. */
export class UnemittedFrameworkError extends Error {
  constructor(readonly framework: Framework) {
    super(ELEMENTS_UNEMITTED)
    this.name = 'UnemittedFrameworkError'
  }
}

/** The module an emitted Solid screen imports its members and their types from. */
export const SOLID_IMPORT_SOURCE = FRAMEWORK_VOCABULARY.solid

/**
 * How a TSX screen is written for React or for Solid. The tree is the same
 * JSX, because a Solid member takes the React member's props under the same
 * names (`docs/frameworks.md`).
 */
interface TsxDialect {
  /** The module the members and the vocabulary's types are imported from. */
  source: string
  /**
   * `destructure`: `function Inbox({ tickets }: InboxProps)`, and a binding is
   * the input's name. `props`: `function Inbox(props: InboxProps)`, and a
   * binding reads `props.tickets`, because a destructured Solid prop is read
   * once and does not follow its updates.
   */
  inputs: 'destructure' | 'props'
}

const REACT_DIALECT: TsxDialect = { source: IMPORT_SOURCE, inputs: 'destructure' }
const SOLID_DIALECT: TsxDialect = { source: SOLID_IMPORT_SOURCE, inputs: 'props' }

/**
 * The text in every emitted file's header. It is exported because it also
 * identifies an emitted file later. A tool that writes a screen to disk may
 * replace a file that contains this text, because it is regenerating its own
 * output. It may not replace a file without it, because that is someone's
 * hand-written source.
 */
export const EMITTED_MARKER = 'Emitted from a screen spec'

export interface EmitOptions {
  /**
   * Where the emitted file will live. Used to resolve the *consumer's* Prettier
   * config, so the output matches the repository it is written into, not this
   * one. Emitted code that fails the local `prettier --check` cannot be
   * committed. A Kotlin screen declares the package its directory names under
   * the source root (`kotlinPackageOf`).
   */
  filepath?: string
  /** The web framework the screen is written for. `react` when absent. */
  framework?: Framework
  /**
   * The registry the screen was validated against. The Vue, Svelte and Angular
   * emitters read each prop's printed type from it; the React and Solid
   * emitters need none.
   */
  registry?: Registry
  /**
   * The member package of a native screen's platform: its generated contract
   * and the members it draws (`readNativePackage(root, platform)`). An `ios` or
   * `android` screen's members, their props and their types are read from it;
   * no other screen needs it.
   */
  native?: NativePackage
  /**
   * The design project's blocks, by id, for a screen that places one
   * (`$block`). The screen is lowered before it is emitted (`lower.ts`).
   */
  blocks?: LowerOptions['blocks']
  /**
   * The text each of the design project's assets is written as, by id: its
   * path, or the address it is served at, for a screen that names one
   * (`$asset`).
   */
  assets?: LowerOptions['assets']
}

/** Formats a source with Prettier's options: Prettier's `format`, or its standalone build's. */
export type Formatter = (source: string, options: FormatOptions) => Promise<string>

/** What the emitters need from the place they run in. */
export interface EmitTools {
  /**
   * Formats the written file. In a page it is Prettier's standalone build with the plugins for
   * TypeScript, Vue and Angular's templates bound, so it writes what Prettier writes on a server.
   */
  format: Formatter
  /**
   * The consumer's Prettier options for the file at `filepath`, or `null` for Prettier's
   * defaults. Called once, after the checks that need no formatting. In node they are read from
   * the config beside the file; a page has no files, and passes the options it holds.
   */
  options?: (filepath: string | undefined) => Promise<FormatOptions | null>
  /**
   * TypeScript's compiler API, which reads an input's type for Angular, SwiftUI and Compose.
   * Called only for a screen of those that has inputs, so a page loads the compiler only then.
   */
  typescript: () => Promise<TypeScript>
}

/**
 * A screen's source, written with the tools the caller passes. `emitScreen` in `emit.ts` and in
 * `emit-browser.ts` call it, each with the tools of the place it runs in.
 */
export async function emitWith(
  written: ScreenSpec,
  options: EmitOptions,
  tools: EmitTools,
): Promise<string> {
  // What a design project adds is lowered away first, so each emitter reads the format it always
  // has. The pairing and the states' data are written beside the screen, from the spec as written.
  const spec = lowerScreen(written, {
    ...(options.blocks === undefined ? {} : { blocks: options.blocks }),
    ...(options.assets === undefined ? {} : { assets: options.assets }),
  })
  const around: Around = {
    theme: written.theme,
    states: statesOf(written, spec, options.registry?.dataTypes),
  }
  // Only the Angular, Swift and Kotlin emitters read an input's type, and only when there is one.
  const typescript = async () => (spec.inputs.length === 0 ? null : tools.typescript())

  if (spec.platform === 'ios' || spec.platform === 'android') {
    const native = options.native
    if (native === undefined) throw new MissingContractError(spec.platform)
    if (native.platform !== spec.platform) {
      throw new MissingContractError(spec.platform, native.platform)
    }
    // A native emitter has no place for sample data, so a native screen's states are not written.
    const wears = around.theme === undefined ? '' : ` ${wearing(around.theme)}`
    return spec.platform === 'ios'
      ? swiftScreen(spec, native, EMITTED_MARKER, wears, await typescript())
      : kotlinScreen(
          spec,
          native,
          EMITTED_MARKER,
          wears,
          kotlinPackageOf(options.filepath),
          await typescript(),
        )
  }
  if (options.framework === 'elements') throw new UnemittedFrameworkError(options.framework)
  const local = tools.options === undefined ? null : await tools.options(options.filepath)
  const states = statesConstant(spec.name, around.states)

  if (options.framework === 'vue') {
    if (options.registry === undefined) throw new MissingRegistryError()
    return tools.format(vueScreen(spec, options.registry, header(spec, around), states), {
      ...local,
      parser: 'vue',
    })
  }
  if (options.framework === 'svelte') {
    if (options.registry === undefined) throw new MissingRegistryError('svelte')
    return svelteScreen(spec, options.registry, header(spec, around), states, local, tools.format)
  }
  if (options.framework === 'angular') {
    if (options.registry === undefined) throw new MissingRegistryError('angular')
    return angularScreen(
      spec,
      options.registry,
      header(spec, around),
      states,
      local,
      tools.format,
      await typescript(),
    )
  }

  // A Solid screen takes a node as Solid's `JSX.Element`.
  const code =
    options.framework === 'solid'
      ? tsxScreen(withNodeType(spec, 'solid'), SOLID_DIALECT, around, states)
      : tsxScreen(spec, REACT_DIALECT, around, states)
  return tools.format(code, { ...local, parser: 'typescript' })
}

/* -------------------------------------------------------------------------- */
/* What a design project adds, written beside the screen                      */
/* -------------------------------------------------------------------------- */

/** What the spec as written says around its tree: the pairing it wears and its states' data. */
interface Around {
  theme: ScreenPairing | undefined
  /** Each state's data by its literal, with the `screenState` it is drawn in when it decides any. */
  states: [literal: string, data: Record<string, unknown>][]
}

/**
 * Each state's data, keyed by its literal (`stateLiteral`). When the lowered screen decides by
 * `screenState`, each state's entry names it first, so spreading an entry draws that state. A
 * `null` that stands for a field left out (`absentNulls`) is left out, as the picture draws it, so
 * the constant satisfies the props it is typed by. The vocabulary's data types say which fields
 * of a named type may be left out; without them, only a type written out is read.
 */
function statesOf(
  written: ScreenSpec,
  lowered: ScreenSpec,
  dataTypes: readonly SpecDataType[] = [],
): Around['states'] {
  const decides = lowered.inputs.some((input) => input.name === SCREEN_STATE_INPUT)
  const types = new Map(written.inputs.map((input) => [input.name, input.type]))
  return (written.states ?? []).map((state) => {
    const literal = stateLiteral(state)
    const data: Record<string, unknown> = {}
    for (const [name, value] of Object.entries(state.data)) {
      const type = types.get(name)
      const shape = type === undefined ? null : readDataType(type, dataTypes)
      // A null for a whole input whose type takes none leaves the input out of the state.
      if (value === null && shape !== null && !admitsNull(shape)) continue
      data[name] = shape === null ? value : absentNulls(value, shape)
    }
    return [literal, decides ? { [SCREEN_STATE_INPUT]: literal, ...data } : data]
  })
}

/** The sentence a header says the pairing in. */
const wearing = (theme: ScreenPairing): string =>
  `The screen wears the system \`${theme.system}\` and the palette \`${theme.palette}\`.`

/**
 * The states' data as a constant beside the component, typed by its props, or `null` for a screen
 * with no states. A container or a story spreads one entry to draw the screen in that state.
 */
function statesConstant(name: string, states: Around['states']): string | null {
  if (states.length === 0) return null
  const entries = states.map(
    ([literal, data]) => `  ${JSON.stringify(literal)}: ${JSON.stringify(data)},`,
  )
  return [
    '/** The data of each state the screen is designed in, by the state’s name. */',
    `export const ${name}States = {`,
    ...entries,
    `} satisfies Record<string, Partial<${name}Props>>`,
  ].join('\n')
}

/** The TSX file, unformatted. */
function tsxScreen(
  spec: ScreenSpec,
  dialect: TsxDialect,
  around: Around,
  states: string | null,
): string {
  const walk: TsxWalk = {
    used: new Set(),
    dialect,
    items: [],
    inputs: new Map(spec.inputs.map((input) => [input.name, input.type])),
    iterates: false,
  }
  const body = element(spec.root, walk, 2, false)

  return [
    header(spec, around),
    '',
    ...imports(spec, walk),
    '',
    propsInterface(spec),
    '',
    ...(states === null ? [] : [states, '']),
    // Zero inputs is a literal-first document, such as a screen Studio starts
    // from empty. An empty destructuring would be a parameter with nothing in
    // it, so the component takes no arguments, and the empty Props interface
    // remains the declared surface.
    spec.inputs.length === 0
      ? `export function ${spec.name}() {`
      : `export function ${spec.name}(${dialect.inputs === 'props' ? 'props' : destructure(spec)}: ${spec.name}Props) {`,
    '  return (',
    body,
    '  )',
    '}',
    '',
  ].join('\n')
}

/* -------------------------------------------------------------------------- */
/* The file around the tree                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Prose made safe inside a block comment. The one sequence that would end the
 * comment early is broken up, and still reads the same to a person.
 */
const inComment = (text: string) => text.replace(/\*\//g, '*\\/')

function header(spec: ScreenSpec, around: Around): string {
  return [
    '/**',
    // One comment line per line of prose, so a purpose that runs to a second
    // line stays inside the block's left margin.
    ...inComment(spec.purpose)
      .split(/\r\n|\n|\r/)
      .map((line) => ` * ${line}`),
    ' *',
    ` * ${EMITTED_MARKER} (\`${spec.spec}\`). Composition and bindings only:`,
    ' * this file holds no state, computes nothing, and expresses no style — the',
    ' * container that renders it owns all three.',
    ...(around.theme === undefined ? [] : [' *', ` * ${inComment(wearing(around.theme))}`]),
    ' */',
  ].join('\n')
}

/**
 * Every import the file needs: the members the tree mentions, and the types the
 * props interface names.
 *
 * The types are declared, not derived, because nothing else knows them. A
 * screen's inputs mention its own domain's types (`Ticket`) and some of the
 * vocabulary's (`DataTableColumn`), and the element tree knows about neither.
 * The merge *is* derived. A type from `@polymorph/react-ui` joins the existing
 * value import instead of opening a second import from the same module. Each
 * module gets one import, with the type names marked inline, as this
 * repository's own files write it. For Solid, a type the spec imports from
 * `@polymorph/react-ui` is imported from `@polymorph/solid-ui`, which exports
 * it under the same name. `For`, which a Solid screen draws a list with, shares
 * one import with a type from `solid-js`.
 */
function imports(spec: ScreenSpec, walk: TsxWalk): string[] {
  const source = walk.dialect.source
  const declared = Object.entries(spec.types ?? {})
    .map(([module, names]) => [module === IMPORT_SOURCE ? source : module, names] as const)
    .sort(([a], [b]) => a.localeCompare(b))
  // A name imported as a value is already in scope. Naming it twice on one line
  // would be a duplicate binding, not a stricter import.
  const inline = [...new Set(declared.find(([module]) => module === source)?.[1] ?? [])]
    .filter((name) => !walk.used.has(name))
    .sort()

  const members = [...[...walk.used].sort(), ...inline.map((name) => `type ${name}`)]
  const solidTypes = [...new Set(declared.find(([module]) => module === 'solid-js')?.[1] ?? [])]
  const forList = walk.iterates
    ? [
        `import { ${['For', ...solidTypes.sort().map((name) => `type ${name}`)].join(', ')} } from 'solid-js'`,
      ]
    : []

  return [
    ...forList,
    `import { ${members.join(', ')} } from '${source}'`,
    ...declared
      .filter(([module]) => module !== source && !(walk.iterates && module === 'solid-js'))
      .map(
        ([module, names]) =>
          `import type { ${[...new Set(names)].sort().join(', ')} } from '${module}'`,
      ),
  ]
}

function propsInterface(spec: ScreenSpec): string {
  if (spec.inputs.length === 0) return `export interface ${spec.name}Props {}`

  const fields = spec.inputs.flatMap((input) => [
    ...(input.doc === undefined ? [] : [`  /** ${inComment(input.doc)} */`]),
    `  ${input.name}: ${input.type}`,
  ])
  return [`export interface ${spec.name}Props {`, ...fields, '}'].join('\n')
}

function destructure(spec: ScreenSpec): string {
  return spec.inputs.length === 0 ? '' : `{ ${spec.inputs.map((input) => input.name).join(', ')} }`
}

/* -------------------------------------------------------------------------- */
/* The tree                                                                   */
/* -------------------------------------------------------------------------- */

const pad = (depth: number) => ' '.repeat(depth)

/** What the walk of the tree collects, and how it writes an input. */
interface TsxWalk {
  /** The members the tree names, by owner: what the file imports. */
  used: Set<string>
  dialect: TsxDialect
  /** The items of the `$each`es around the element being written, innermost last. */
  items: string[]
  /** Each input's written type, by name: an action's parameters are read from it. */
  inputs: ReadonlyMap<string, string>
  /** Whether a Solid screen draws a list, so it imports `For`. */
  iterates: boolean
}

/**
 * A binding as the component reads it: `tickets` in React, `props.tickets` in
 * Solid, and an item of an enclosing `$each` by its own name in both.
 */
const read = (path: string, walk: TsxWalk): string =>
  walk.dialect.inputs === 'props' && !walk.items.includes(path.split('.')[0] ?? path)
    ? `props.${path}`
    : path

/**
 * A binding in an event: the action itself, or, with `with`, a function that
 * calls it with the items first and then as many of the event's arguments as
 * the action takes after them (`(value) => onRename(ticket, value)`).
 */
function handlerOf(binding: Binding, walk: TsxWalk): string {
  if (binding.with === undefined) return read(binding.$, walk)
  const passed = binding.with.map((path) => read(path, walk))
  const rest = restParameters(walk.inputs.get(binding.$.split('.')[0] ?? ''), passed.length, [
    ...walk.items,
    ...walk.inputs.keys(),
  ])
  return `(${rest.join(', ')}) => ${read(binding.$, walk)}(${[...passed, ...rest].join(', ')})`
}

/** Whether a value is drawn in place of elements: an element, a list or a choice. */
const drawsElements = (item: SpecValue): boolean =>
  !Array.isArray(item) && (isElement(item) || isDrawnFrom(item))

/**
 * A value as one JSX expression, where a `$when` holds it or a `$each` draws
 * it: an element, a fragment for a list, text as a string literal, a binding
 * as what it reads, and `null` for nothing.
 */
function expressionOf(raw: SpecValue | undefined, walk: TsxWalk, depth: number): string {
  if (raw === undefined || raw === null || typeof raw === 'boolean') return 'null'
  if (Array.isArray(raw)) {
    const items = (raw.flat(Infinity as 1) as SpecValue[]).filter(
      (item) => item !== null && typeof item !== 'boolean',
    )
    if (items.length === 0) return 'null'
    if (items.length === 1) return expressionOf(items[0], walk, depth)
    return [`<>`, drawn(items, walk, depth + 2), `${pad(depth)}</>`].join('\n')
  }
  if (isElement(raw)) return element(raw, walk, depth, false).trim()
  if (isEach(raw)) return eachOf(raw, walk, depth)
  if (isWhen(raw)) return whenOf(raw, walk, depth)
  if (isBinding(raw)) return read(raw.$, walk)
  if (typeof raw === 'string') return quote(raw)
  return JSON.stringify(raw)
}

/**
 * `$each`: one element for each item. React maps the list and keys each
 * element by the item's `key`, or by the item itself. Solid draws it with
 * `<For>`, which follows each item by itself and takes no key.
 */
function eachOf(each: SpecEach, walk: TsxWalk, depth: number): string {
  const list = read(each.$each, walk)
  walk.items.push(each.as)
  try {
    if (walk.dialect.inputs === 'props') {
      walk.iterates = true
      const body = element(each.element, walk, depth + 2, false).trim()
      return `<For each={${list}}>{(${each.as}) => (${body})}</For>`
    }
    const key = each.key === undefined ? each.as : `${each.as}.${each.key}`
    const body = element(each.element, walk, depth + 2, false, [`key={${key}}`]).trim()
    return `${list}.map((${each.as}) => (${body}))`
  } finally {
    walk.items.pop()
  }
}

/**
 * `$when`: the case its value names. A boolean's `true` and `false` are the
 * two sides of a conditional; a union of string literals compares the input
 * with each case in turn. A value no case names draws nothing.
 */
function whenOf(when: SpecWhen, walk: TsxWalk, depth: number, nothing = 'null'): string {
  const subject = read(when.$when, walk)
  const form = whenForm(when)
  const branch = (value: SpecValue | undefined) =>
    value === undefined || drawsNothingAt(value) ? nothing : `(${expressionOf(value, walk, depth)})`
  if (form.kind === 'boolean') {
    const test = form.negated ? `!${subject}` : subject
    return `${test} ? ${branch(form.then)} : ${branch(form.otherwise)}`
  }
  return form.cases.reduceRight(
    (rest, [literal, value]) => `${subject} === ${quote(literal)} ? ${branch(value)} : ${rest}`,
    nothing,
  )
}

/**
 * One element.
 *
 * `walk.used` collects the imports as a side effect of the walk. This is the only
 * reliable way, because the components a screen needs are exactly those the
 * tree mentions, and a list kept beside the tree would be a second thing to
 * keep in sync. A compound part adds its owner, so `SettingsRow.Group` imports
 * `SettingsRow`.
 *
 * `inJsx` says whether the element sits among another element's children. It
 * decides only how a declared exception's comment is written, because
 * `{/* … *\/}` is a comment only there. At the root of the `return`, or as the
 * value of a prop, the same braces would be an object literal, so a plain
 * comment is used.
 */
function element(
  node: SpecElement,
  walk: TsxWalk,
  depth: number,
  inJsx: boolean,
  leading: string[] = [],
): string {
  const [owner = node.component] = node.component.split('.')
  walk.used.add(owner)

  const props = Object.entries(node.props ?? {})
  const children = node.children ?? []

  // `leading` is what the element is written with before its props: the key a list gives it.
  const attributes = [
    ...leading.map((written) => `${pad(depth + 2)}${written}`),
    ...props.map(([name, value]) => `${pad(depth + 2)}${attribute(name, value, walk, depth + 2)}`),
  ]
  const open =
    attributes.length === 0
      ? `<${node.component}`
      : `<${node.component}\n${attributes.join('\n')}\n${pad(depth)}`

  const comment =
    node.exception === undefined ? '' : `${exceptionComment(node.exception, depth, inJsx)}\n`

  if (children.length === 0) {
    return `${comment}${pad(depth)}${open}${attributes.length === 0 ? ' />' : '/>'}`
  }

  const rendered = drawn(children, walk, depth + 2)
  return [
    `${comment}${pad(depth)}${open}${attributes.length === 0 ? '>' : '>'}`,
    rendered,
    `${pad(depth)}</${node.component}>`,
  ].join('\n')
}

/**
 * The declared exception, as a comment placed before the deviation.
 *
 * `pnpm inventory` counts exceptions from the *code* (`Bespoke`,
 * `DensityScope`, `patch`), so the comment does not make the exception
 * declared. It carries the `because` through the emit. A human needs that
 * reason, and it would otherwise be lost once the spec and the file are read
 * separately.
 */
function exceptionComment(
  exception: { rung: number; because: string },
  depth: number,
  inJsx: boolean,
): string {
  const comment = `/* Rung ${exception.rung}, declared: ${inComment(exception.because)} */`
  return `${pad(depth)}${inJsx ? `{${comment}}` : comment}`
}

function attribute(name: string, raw: SpecValue, walk: TsxWalk, depth: number): string {
  // `prop` with no value is `prop={true}` in JSX, and the shorter form is what a
  // hand-written call site would say.
  if (raw === true) return name

  // `title="Inbox"`, not `title={'Inbox'}`. Both are the same JSX, but a person
  // writes the first. Code that looks machine-generated is read as output, not
  // source, and this is source the consumer owns. The expression form is used
  // for anything a double-quoted attribute cannot hold verbatim. JSX attributes
  // have no escape sequences, and they decode character references, so `&amp;`
  // written there is not read back as `&amp;`.
  if (typeof raw === 'string' && !/["\r\n\\]/.test(raw) && !ENTITY.test(raw)) {
    return `${name}="${raw}"`
  }

  return `${name}={${value(raw, walk, depth, false).trim()}}`
}

/**
 * A value, in the position it appears in.
 *
 * `asChild` is the one thing that changes. A string in a prop is a JSX
 * expression (`title={'Inbox'}` → `title="Inbox"`), and a string in the children
 * position is text.
 *
 * A list is handled by its contents. Among children it is just more children.
 * In a prop, a list that holds an element is a fragment (`actions={<>…</>}`),
 * and its items are written as that fragment's children. A list that holds no
 * element is data, and is written as an array: `value={['a', 'b']}`.
 */
function value(raw: SpecValue, walk: TsxWalk, depth: number, asChild: boolean): string {
  // A prop whose one value is a `$when` is `undefined` while no answer draws, so the member
  // reads the prop as not given, as it reads one the spec leaves out. `null` would be a value.
  const only = asChild ? null : onlyWhen(raw)
  if (only !== null) return whenOf(only, walk, depth, 'undefined')

  if (Array.isArray(raw)) {
    if (asChild) return drawn(raw, walk, depth + 2)

    if (raw.some(drawsElements)) {
      return [`<>`, drawn(raw, walk, depth + 2), `${pad(depth)}</>`].join('\n')
    }

    const items = raw.map(
      (item) => `${pad(depth + 2)}${value(item, walk, depth + 2, false).trim()},`,
    )
    return ['[', ...items, `${pad(depth)}]`].join('\n')
  }

  if (isElement(raw)) return element(raw, walk, depth, asChild)

  if (isEach(raw) || isWhen(raw)) {
    const written = expressionOf(raw, walk, depth)
    return asChild ? `${pad(depth)}{${written}}` : written
  }

  if (isBinding(raw)) {
    return asChild ? `${pad(depth)}{${read(raw.$, walk)}}` : handlerOf(raw, walk)
  }

  if (isObjectValue(raw)) {
    const fields = Object.entries(raw.$object).map(
      ([key, item]) =>
        `${pad(depth + 2)}${quoteKey(key)}: ${value(item, walk, depth + 2, false).trim()},`,
    )
    return ['{', ...fields, `${pad(depth)}}`].join('\n')
  }

  if (typeof raw === 'string') return asChild ? `${pad(depth)}${jsxText(raw)}` : quote(raw)
  return asChild ? `${pad(depth)}{${JSON.stringify(raw)}}` : JSON.stringify(raw)
}

/**
 * Children, one to a line.
 *
 * The line break between them matters. JSX reads two lines of text as one text
 * with a space where the break was, so `['Total:', '42']` written as two lines
 * would render "Total: 42" where the spec has two adjacent strings. So a string
 * that follows a string is written as an expression, which is a separate child
 * and adds no space next to its neighbour. A list among children is just more
 * children, so it is flattened.
 */
function drawn(items: SpecValue[], walk: TsxWalk, depth: number): string {
  let afterText = false
  return (items.flat(Infinity as 1) as SpecValue[])
    .map((item) => {
      if (typeof item !== 'string') {
        afterText = false
        return value(item, walk, depth, true)
      }
      const literal = isLiteralText(item) && !afterText
      afterText = literal
      return `${pad(depth)}${literal ? item : `{${quote(item)}}`}`
    })
    .join('\n')
}

/* -------------------------------------------------------------------------- */
/* Spelling                                                                   */
/* -------------------------------------------------------------------------- */

/** `&amp;`, `&#38;`, `&#x26;`: JSX decodes each of these to one character. */
const ENTITY = /&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);/i

/**
 * Single quotes, matching the repo. Apostrophes in prose are escaped. Line
 * breaks are escaped too, because a string literal cannot hold one, and an
 * unescaped break would end the literal. A tab is also escaped: it is legal as
 * written, but invisible.
 */
function quote(text: string): string {
  const escaped = text
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
  return `'${escaped}'`
}

/**
 * Whether text can be written between tags unchanged.
 *
 * JSX text is mostly literal. The exceptions are what it reads differently from
 * how it is written: the four characters that start a tag or an expression, a
 * character reference it would decode, and whitespace that it trims and
 * collapses (at either end, in a run, or any kind other than an ordinary
 * space). Words separated by single spaces pass. Anything else goes in an
 * expression container, where a string is exactly its characters, which is
 * also what a person would write.
 */
function isLiteralText(text: string): boolean {
  return /^[^\s<>{}]+( [^\s<>{}]+)*$/.test(text) && !ENTITY.test(text)
}

/**
 * A text value in the children position. See `drawn`, which also knows what
 * came before it.
 */
function jsxText(text: string): string {
  return isLiteralText(text) ? text : `{${quote(text)}}`
}

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/

/**
 * `__proto__` is the one key an object literal does not treat as a key. Written
 * bare or quoted, it sets the prototype. Computed, it is an ordinary property.
 */
function quoteKey(key: string): string {
  if (key === '__proto__') return `[${quote(key)}]`
  return IDENTIFIER.test(key) ? key : quote(key)
}
