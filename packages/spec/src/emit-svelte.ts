import { FRAMEWORK_VOCABULARY, type VueBinding } from '@polymorph/registry/frameworks'
import type { Registry } from '@polymorph/registry'
import type { Options } from 'prettier'

import { restParameters } from './action-type'
import type { Formatter } from './emit-core'
import { bindingReader, jsString, nodeInputs, withNodeType } from './emit-vue'
import {
  drawsNothingAt,
  isBinding,
  isDrawnFrom,
  isEach,
  isElement,
  isObjectValue,
  isWhen,
  itemNames,
  onlyWhen,
  whenAnswers,
  whenForm,
  type ScreenSpec,
  type SpecEach,
  type SpecElement,
  type SpecValue,
  type SpecWhen,
} from './schema'

/**
 * Spec to a Svelte 5 component.
 *
 * The same screen the React emitter writes, in Svelte's terms: a presentational
 * component whose `<script module>` holds the header, the imports and the
 * props interface, whose `<script>` reads the inputs with `$props()`, and whose
 * markup composes `@polymorph/svelte-ui` members. It holds no state and
 * computes nothing, for the same reason the TSX does not: the spec has no
 * expression language.
 *
 * **Every prop keeps its React name** (`docs/frameworks.md`), read with the type
 * the registry prints for it (`vueBinding`). A callback is a prop (`onClick`),
 * as a Svelte member takes it. A node-typed prop is a snippet: its value is
 * written as `{#snippet foo()}…{/snippet}` inside the member's tags, a string
 * included, and `children` is the content between them. A structured value is
 * an expression, and an element inside one (`emptyState.secondaryAction`) is
 * a snippet declared at the top of the markup and named where the value holds
 * it. An input is read by its name, because `$props()` is destructured. A
 * snippet declared inside a member's tags is in scope for everything else
 * there, so one whose name is an input's (ListPage's `summary` beside the
 * input `summary`) is declared at the top under another name and passed as an
 * attribute instead.
 *
 * **No whitespace stands between two nodes.** Svelte keeps one space for any
 * whitespace between sibling nodes, where React drops it. So a line break is
 * written inside a tag: before the `>` or `/>` that ends it, or inside the
 * braces of a block tag (`{/snippet\n}`), where Svelte reads no text. Text and
 * the expressions beside it are written on one line.
 *
 * **Text is written as text** only when Svelte reads it back unchanged: no tag,
 * expression or entity character and no whitespace it would collapse. Anything
 * else is a string literal in braces, with every character the markup reads
 * specially escaped (`jsString`).
 *
 * **An input that is a node** (`ReactNode` from `react` in the spec) is a
 * `Snippet` here (`withNodeType`): it is drawn with `{@render results()}` where
 * the spec binds it, and passed as it is to a member's node-typed prop.
 *
 * Prettier formats the two scripts with the target's config. It has no Svelte
 * parser here, so the markup is laid out by this file, to the config's
 * `printWidth`.
 */

/** The module every emitted Svelte screen imports its members and their types from. */
export const SVELTE_IMPORT_SOURCE = FRAMEWORK_VOCABULARY.svelte

/** The React vocabulary, whose type names the Svelte vocabulary exports under the same names. */
const REACT_IMPORT_SOURCE = FRAMEWORK_VOCABULARY.react

/**
 * A piece of markup, laid out. The first line is written where the markup
 * starts, and every other line carries its own indent. `tail` is what ends it
 * (`/>`, `>`, `}`), held back so the parent can put a line break before it,
 * inside the tag. `flat` is the whole piece on one line, tail included.
 */
interface Markup {
  lines: string[]
  tail: string
  flat: string
}

interface Walk {
  /** The members the markup names, by owner. */
  used: Set<string>
  read: (component: string, name: string) => VueBinding
  /** The snippets declared at the top of the markup, in order. */
  hoisted: Markup[]
  /**
   * The name of each snippet declared at the top, by what it holds: an element
   * a value holds, or a member's node prop, keyed by `<prop>` under the member.
   * The same value always names the same snippet.
   */
  names: Map<SpecElement, Map<string, string>>
  /** The inputs, which a snippet declared inside a member's tags would hide. */
  inputs: Set<string>
  /** Names in the markup's scope: the inputs, the hoisted snippets and the items. */
  taken: Set<string>
  width: number
  /** The items of the `$each`es around what is being written, innermost last. */
  items: string[]
  /** Each input's written type, by name: an action's parameters are read from it. */
  types: ReadonlyMap<string, string>
  /** The inputs that are a node, each a snippet the markup renders. */
  nodes: ReadonlySet<string>
  /**
   * The snippets declared inside each `$each` around what is being written, innermost last:
   * a snippet that reads an item is declared in its list's block, where the item is in scope.
   */
  local: { indent: number; snippets: Markup[] }[]
}

/**
 * The component, formatted. `header` is the doc comment the React emitter writes, `states` the
 * constant of the states' data or `null`, which the module script exports, and `format` formats
 * each script as TypeScript.
 */
export async function svelteScreen(
  written: ScreenSpec,
  registry: Registry,
  header: string,
  states: string | null,
  local: Options | null,
  format: Formatter,
): Promise<string> {
  const spec = withNodeType(written, 'svelte')
  const inputs = new Set(spec.inputs.map((input) => input.name))
  const walk: Walk = {
    used: new Set(),
    read: bindingReader(registry),
    hoisted: [],
    names: new Map(),
    inputs,
    taken: new Set([...inputs, ...itemNames(spec.root)]),
    width: local?.printWidth ?? 80,
    items: [],
    types: new Map(spec.inputs.map((input) => [input.name, input.type])),
    nodes: nodeInputs(spec, 'svelte'),
    local: [],
  }
  const root = elementMarkup(spec.root, walk, 0)
  const markup = topLevel([...walk.hoisted, root], walk)

  const typescript = { ...local, parser: 'typescript' }
  const module = await format(
    [
      header,
      ...imports(spec, walk),
      '',
      propsInterface(spec),
      '',
      ...(states === null ? [] : [states, '']),
    ].join('\n'),
    typescript,
  )
  const instance =
    spec.inputs.length === 0
      ? null
      : await format(
          `let { ${spec.inputs.map((input) => input.name).join(', ')} }: ${spec.name}Props = $props()\n`,
          typescript,
        )

  return [
    '<script module lang="ts">',
    module.trimEnd(),
    '</script>',
    '',
    ...(instance === null ? [] : ['<script lang="ts">', instance.trimEnd(), '</script>', '']),
    markup,
    '',
  ].join('\n')
}

/* -------------------------------------------------------------------------- */
/* The scripts                                                                */
/* -------------------------------------------------------------------------- */

/** As the React emitter writes them, from `@polymorph/svelte-ui`. */
function imports(spec: ScreenSpec, walk: Walk): string[] {
  // A type the React vocabulary exports is a type the Svelte vocabulary exports.
  const declared = new Map<string, Set<string>>()
  for (const [module, names] of Object.entries(spec.types ?? {})) {
    const target = module === REACT_IMPORT_SOURCE ? SVELTE_IMPORT_SOURCE : module
    declared.set(target, new Set([...(declared.get(target) ?? []), ...names]))
  }
  const inline = [...(declared.get(SVELTE_IMPORT_SOURCE) ?? [])]
    .filter((name) => !walk.used.has(name))
    .sort()
  const members = [...[...walk.used].sort(), ...inline.map((name) => `type ${name}`)]

  return [
    `import { ${members.join(', ')} } from '${SVELTE_IMPORT_SOURCE}'`,
    ...[...declared]
      .filter(([module]) => module !== SVELTE_IMPORT_SOURCE)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([module, names]) => `import type { ${[...names].sort().join(', ')} } from '${module}'`),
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

/** Prose made safe inside a block comment, as the React emitter makes it. */
const inComment = (text: string) => text.replace(/\*\//g, '*\\/')

/* -------------------------------------------------------------------------- */
/* The markup                                                                 */
/* -------------------------------------------------------------------------- */

const pad = (depth: number) => ' '.repeat(depth)

/** The declared exception, as a comment written against the element it explains. */
function exceptionComment(node: SpecElement): string {
  if (node.exception === undefined) return ''
  const text = `Rung ${node.exception.rung}, declared: ${node.exception.because}`
  // A comment ends at `-->` (or `--!>`). A backslash breaks the sequence; the
  // comment then reads `--\>`.
  return `<!-- ${text.replace(/--(!?)>/g, '--$1\\>')} -->`
}

/** What React draws nothing for. */
const drawsNothing = (value: SpecValue): boolean => value === null || typeof value === 'boolean'

/** A value as the nodes it holds, a list flattened. */
const nodesOf = (value: SpecValue): SpecValue[] =>
  ((Array.isArray(value) ? value : [value]).flat(Infinity as 1) as SpecValue[]).filter(
    (item) => !drawsNothing(item),
  )

/**
 * One element: its attributes, the snippets its node props are written as,
 * then its content. It is written on one line when that fits; otherwise its
 * attributes go one to a line when they do not fit beside its name, and each
 * snippet and child starts a line of its own, after the tail of the one before.
 */
function elementMarkup(node: SpecElement, walk: Walk, indent: number): Markup {
  walk.used.add(node.component.split('.')[0] ?? node.component)

  const attributes: { name: string; value: SpecValue }[] = []
  const snippets: { name: string; params: string; nodes: SpecValue[] }[] = []
  let content: SpecValue[] = []
  for (const [name, value] of Object.entries(node.props ?? {})) {
    const reading = walk.read(node.component, name)
    if (reading.kind === 'slot' && reading.name === 'default') {
      content = nodesOf(value)
    } else if (reading.kind === 'slot' && onlyWhen(value) !== null) {
      attributes.push({ name, value: { $: choice(name, onlyWhen(value) as SpecWhen, walk) } })
    } else if (reading.kind === 'slot' || reading.kind === 'scoped-slot') {
      if (drawsNothing(value)) continue
      // A structured value is an expression; a render function or a node handed
      // in as an input is the snippet itself.
      if (
        isObjectValue(value) ||
        (reading.kind === 'scoped-slot' && isBinding(value)) ||
        (isBinding(value) && walk.nodes.has(value.$))
      ) {
        attributes.push({ name, value })
      } else if (walk.inputs.has(name)) {
        attributes.push({ name, value: { $: hoist(node, name, nodesOf(value), walk) } })
      } else {
        snippets.push({ name, params: '', nodes: nodesOf(value) })
      }
    } else {
      attributes.push({ name, value })
    }
  }
  if ((node.children ?? []).length > 0) content = nodesOf(node.children ?? [])

  const comment = exceptionComment(node)
  const name = node.component
  const items = (depth: number): Markup[] => [
    ...snippets.map((snippet) =>
      block(
        `{#snippet ${snippet.name}(${snippet.params})`,
        '}',
        '{/snippet',
        '}',
        children(snippet.nodes, walk, depth + 2),
        depth,
        walk,
      ),
    ),
    ...children(content, walk, depth),
  ]

  const flatAttributes = attributes.map(({ name, value }) => attribute(name, value, walk, 0, true))
  const flatOpen = `${comment}<${name}${flatAttributes.map((written) => ` ${written}`).join('')}`
  const inner = items(indent + 2)
  if (inner.length === 0) {
    const fits = indent + flatOpen.length + 3 <= walk.width
    if (fits) return { lines: [flatOpen], tail: '/>', flat: `${flatOpen} />` }
    return {
      lines: openLines(comment, name, attributes, walk, indent),
      tail: '/>',
      flat: `${flatOpen} />`,
    }
  }

  const flat = `${flatOpen}>${inner.map((item) => item.flat).join('')}</${name}>`
  if (indent + flat.length <= walk.width) {
    return { lines: [flat.slice(0, -1)], tail: '>', flat }
  }
  const open =
    indent + flatOpen.length + 1 <= walk.width
      ? [flatOpen]
      : openLines(comment, name, attributes, walk, indent)
  return { ...joined(open, '>', `</${name}`, inner, indent + 2), tail: '>', flat }
}

/** `<Name` with each attribute on a line of its own, laid out at its depth. */
function openLines(
  comment: string,
  name: string,
  attributes: { name: string; value: SpecValue }[],
  walk: Walk,
  indent: number,
): string[] {
  return [
    `${comment}<${name}`,
    ...attributes.flatMap(({ name: prop, value }) => {
      const [first = '', ...rest] = attribute(prop, value, walk, indent + 2, false).split('\n')
      return [`${pad(indent + 2)}${first}`, ...rest]
    }),
  ]
}

/**
 * A block tag (`{#snippet foo()}…{/snippet}`) or anything shaped like one:
 * an opening, the character that ends it, the items inside, a closing and its
 * tail. One line when it fits.
 */
function block(
  open: string,
  openEnd: string,
  close: string,
  tail: string,
  inner: Markup[],
  indent: number,
  walk: Walk,
): Markup {
  const flat = `${open}${openEnd}${inner.map((item) => item.flat).join('')}${close}${tail}`
  if (indent + flat.length <= walk.width) {
    return { lines: [flat.slice(0, -tail.length)], tail, flat }
  }
  return { ...joined([open], openEnd, close, inner, indent + 2), tail, flat }
}

/**
 * An opening's lines, then each item on a line of its own at `depth`, each
 * line starting with the tail of what came before it, then the closing: so
 * every line break falls inside a tag. An item that is text is followed on its
 * own line, because a break after text would be read as a space.
 */
function joined(
  open: string[],
  openEnd: string,
  close: string,
  inner: Markup[],
  depth: number,
): { lines: string[] } {
  const lines = [...open]
  let pending = openEnd
  let afterText = false
  for (const item of inner) {
    const [first = '', ...rest] = item.lines
    if (afterText) lines[lines.length - 1] += `${pending}${first}`
    else lines.push(`${pad(depth)}${pending}${first}`)
    lines.push(...rest)
    pending = item.tail
    afterText = item.tail === ''
  }
  if (afterText) lines[lines.length - 1] += `${pending}${close}`
  else lines.push(`${pad(depth)}${pending}${close}`)
  return { lines }
}

/**
 * Content: elements one to a line, or, when any of it is text, a number or a
 * binding, one run on a single line with nothing between its parts.
 */
function children(nodes: SpecValue[], walk: Walk, depth: number): Markup[] {
  if (nodes.every((item) => isElement(item) || isDrawnFrom(item))) {
    return nodes.map((item) =>
      isElement(item)
        ? elementMarkup(item, walk, depth)
        : drawnFrom(item as SpecEach | SpecWhen, walk, depth),
    )
  }
  let afterText = false
  const text = nodes
    .map((item) => {
      if (typeof item === 'string') {
        // A string after a string is its own node in React; here it is an
        // expression, which never merges with the text before it.
        const literal = isLiteralText(item) && !afterText
        afterText = literal
        return literal ? item : `{${jsString(item)}}`
      }
      afterText = false
      if (isElement(item)) return elementMarkup(item, walk, 0).flat
      if (isEach(item) || isWhen(item)) return drawnFrom(item, walk, 0).flat
      if (isBinding(item) && walk.nodes.has(item.$)) return `{@render ${item.$}()}`
      if (isBinding(item)) return `{${item.$}}`
      return `{${JSON.stringify(item)}}`
    })
    .join('')
  return [{ lines: [text], tail: '', flat: text }]
}

/**
 * `$each` and `$when` as Svelte's blocks: `{#each list as item (key)}…{/each}`
 * keyed by the item's key, or by the item, and `{#if …}…{:else}…{/if}` for a
 * boolean's two cases, or `{#if …}…{:else if …}…{/if}` comparing the input
 * with each literal. Each line break falls inside a block tag's braces, where
 * Svelte reads no text.
 */
function drawnFrom(form: SpecEach | SpecWhen, walk: Walk, indent: number): Markup {
  if (isEach(form)) {
    walk.taken.add(form.as)
    walk.items.push(form.as)
    walk.local.push({ indent: indent + 2, snippets: [] })
    try {
      const key = form.key === undefined ? form.as : `${form.as}.${form.key}`
      const element = elementMarkup(form.element, walk, indent + 2)
      // The snippets the element's slots choose between, declared before it in the block.
      const inner = [...(walk.local.at(-1)?.snippets ?? []), element]
      return block(
        `{#each ${form.$each} as ${form.as} (${key})`,
        '}',
        '{/each',
        '}',
        inner,
        indent,
        walk,
      )
    } finally {
      walk.items.pop()
      walk.local.pop()
    }
  }
  const chosen = whenForm(form)
  const segments: { open: string; value: SpecValue | undefined }[] =
    chosen.kind === 'boolean'
      ? [
          { open: `{#if ${chosen.negated ? '!' : ''}${form.$when}`, value: chosen.then },
          ...(chosen.otherwise === undefined ? [] : [{ open: '{:else', value: chosen.otherwise }]),
        ]
      : chosen.cases.map(([literal, value], index) => ({
          open: `${index === 0 ? '{#if' : '{:else if'} ${form.$when} === ${jsString(literal)}`,
          value,
        }))
  const inners = segments.map(({ value }) =>
    children(value === undefined ? [] : nodesOf(value), walk, indent + 2),
  )
  const flat =
    segments
      .map(
        ({ open }, index) => `${open}}${(inners[index] ?? []).map((item) => item.flat).join('')}`,
      )
      .join('') + '{/if}'
  if (indent + flat.length <= walk.width) return { lines: [flat.slice(0, -1)], tail: '}', flat }
  let lines: string[] = []
  segments.forEach(({ open }, index) => {
    const close = index + 1 < segments.length ? (segments[index + 1]?.open ?? '') : '{/if'
    lines = joined(index === 0 ? [open] : lines, '}', close, inners[index] ?? [], indent + 2).lines
  })
  return { lines, tail: '}', flat }
}

/**
 * The markup's top level: the snippets hoisted for elements inside values,
 * then the screen's root element, each joined to the tail of the one before.
 */
function topLevel(items: Markup[], walk: Walk): string {
  const [only] = items
  if (items.length === 1 && only !== undefined && only.flat.length <= walk.width) return only.flat
  const lines: string[] = []
  let pending = ''
  for (const item of items) {
    const [first = '', ...rest] = item.lines
    lines.push(`${pending}${first}`, ...rest)
    pending = item.tail
  }
  lines.push(pending)
  return lines.join('\n')
}

/**
 * Whether text can be written between tags unchanged: words separated by single
 * spaces, with nothing Svelte reads as a tag, an expression or an entity.
 */
function isLiteralText(text: string): boolean {
  return /^[^\s<>{}&]+( [^\s<>{}&]+)*$/.test(text)
}

/* -------------------------------------------------------------------------- */
/* Attributes and the expressions they hold                                   */
/* -------------------------------------------------------------------------- */

/**
 * `title="Inbox"`, `columns={4}`, `stickyHeader`, `onClick={onNewTicket}`. A
 * string is a static attribute only when Svelte reads it unchanged: a quoted
 * value still opens an expression at `{` and decodes an entity at `&`.
 */
function attribute(name: string, value: SpecValue, walk: Walk, indent: number, flat: boolean) {
  if (value === true) return name
  if (typeof value === 'string' && /^[^"&{}<>\r\n]*$/.test(value)) return `${name}="${value}"`
  return `${name}={${expression(value, walk, indent, flat, name)}}`
}

/**
 * A value as an expression. Strings are single-quoted with every character the
 * markup reads specially escaped. An element is the snippet hoisted for it,
 * named by where it sits. A structure goes on one line when it fits, and one
 * field or item to a line when it does not.
 */
function expression(
  value: SpecValue,
  walk: Walk,
  indent: number,
  flat: boolean,
  key: string,
): string {
  if (Array.isArray(value)) {
    const items = value.map((item) => expression(item, walk, indent + 2, flat, key))
    return structure('[', items, ']', indent, flat, walk)
  }
  if (isElement(value)) return hoist(value, key, [value], walk)
  if (isBinding(value)) {
    if (value.with === undefined) return value.$
    // An action called with the items first, then as many of the event's arguments as it takes.
    const rest = restParameters(walk.types.get(value.$.split('.')[0] ?? ''), value.with.length, [
      ...walk.items,
      ...walk.taken,
    ])
    return `(${rest.join(', ')}) => ${value.$}(${[...value.with, ...rest].join(', ')})`
  }
  if (isObjectValue(value)) {
    const fields = Object.entries(value.$object).map(
      ([field, item]) => `${quoteKey(field)}: ${expression(item, walk, indent + 2, flat, field)}`,
    )
    return structure('{', fields, '}', indent, flat, walk)
  }
  if (typeof value === 'string') return jsString(value)
  return JSON.stringify(value)
}

function structure(
  open: string,
  items: string[],
  close: string,
  indent: number,
  flat: boolean,
  walk: Walk,
): string {
  if (items.length === 0) return `${open}${close}`
  const spaced = open === '{' ? ' ' : ''
  const line = `${open}${spaced}${items.join(', ')}${spaced}${close}`
  if (flat || (!line.includes('\n') && indent + line.length + 16 <= walk.width)) return line
  return [
    open,
    ...items.map((item) => `${pad(indent + 2)}${item},`),
    `${pad(indent)}${close}`,
  ].join('\n')
}

/**
 * A snippet declared at the top of the markup, and its name: for an element a
 * value holds (`secondaryActionSnippet` for the `secondaryAction` of an
 * `emptyState`), or for a member's node prop whose name is an input's
 * (`summarySnippet`). `holder` and `key` say where it is used, so the same
 * place always names the same snippet.
 */
function hoist(holder: SpecElement, key: string, nodes: SpecValue[], walk: Walk): string {
  const byKey = walk.names.get(holder) ?? new Map<string, string>()
  walk.names.set(holder, byKey)
  const known = byKey.get(key)
  if (known !== undefined) return known
  const base = `${key.replace(/[^A-Za-z0-9_$]/g, '')}Snippet`
  let name = base
  for (let count = 2; walk.taken.has(name); count += 1) name = `${base}${count}`
  walk.taken.add(name)
  byKey.set(key, name)
  // Its place is claimed before its content is laid out, so a snippet the
  // content declares comes after it.
  const at = walk.hoisted.length
  walk.hoisted.push({ lines: [], tail: '', flat: '' })
  walk.hoisted[at] = block(
    `{#snippet ${name}()`,
    '}',
    '{/snippet',
    '}',
    children(nodes, walk, 2),
    0,
    walk,
  )
  return name
}

/**
 * A slot whose one value is a `$when`, as the expression its attribute holds: the snippet of
 * the answer that holds, and `undefined` while no answer draws, so the member reads the slot as
 * not given, as it reads one the spec leaves out. A snippet declared inside the member's tags
 * would always be given. Each answer's snippet is declared at the top of the markup, or, inside
 * a `$each`, in the list's block before the element, where the item is in scope; a snippet in a
 * block is not a prop of the member around the block.
 */
function choice(name: string, when: SpecWhen, walk: Walk): string {
  // Declared in the order of the answers, before the expression names them.
  const answers = whenAnswers(when)
    .filter(({ value }) => !drawsNothingAt(value))
    .map(({ test, value }) => ({
      condition:
        typeof test === 'string'
          ? `${when.$when} === ${jsString(test)}`
          : test
            ? when.$when
            : `!${when.$when}`,
      snippet: declare(name, nodesOf(value), walk),
    }))
  return answers.reduceRight(
    (rest, { condition, snippet }) => `${condition} ? ${snippet} : ${rest}`,
    'undefined',
  )
}

/** A snippet of `nodes`, declared where `choice` says, and its name. */
function declare(key: string, nodes: SpecValue[], walk: Walk): string {
  const base = `${key.replace(/[^A-Za-z0-9_$]/g, '')}Snippet`
  let name = base
  for (let count = 2; walk.taken.has(name); count += 1) name = `${base}${count}`
  walk.taken.add(name)
  const scope = walk.local.at(-1)
  const into = scope?.snippets ?? walk.hoisted
  const indent = scope?.indent ?? 0
  // Its place is claimed before its content is laid out, so a snippet the content declares
  // comes after it.
  const at = into.length
  into.push({ lines: [], tail: '', flat: '' })
  into[at] = block(
    `{#snippet ${name}()`,
    '}',
    '{/snippet',
    '}',
    children(nodes, walk, indent + 2),
    indent,
    walk,
  )
  return name
}

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/

/** As the React emitter quotes an object key: `__proto__` computed, anything else by need. */
function quoteKey(key: string): string {
  if (key === '__proto__') return `[${jsString(key)}]`
  return IDENTIFIER.test(key) ? key : jsString(key)
}
