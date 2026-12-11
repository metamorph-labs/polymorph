import type { Rule } from 'eslint'

import {
  angularElementName,
  BINDING,
  boundExpression,
  EVENT,
  SELECTOR_PREFIX,
  withAngularTemplate,
  type AngularBoundAttribute,
  type AngularBoundEvent,
  type AngularElement,
  type AngularNode,
} from './rules/angular'
import {
  svelteElementName,
  svelteImports,
  withMarkup,
  type SvelteAttribute,
  type SvelteDirective,
  type SvelteElement,
  type SvelteMustacheTag,
  type SvelteNode,
} from './rules/svelte'
import {
  isVueBuiltIn,
  isVueFile,
  withTemplate,
  type VueAttribute,
  type VueDirectiveKey,
  type VueElement,
  type VueExpression,
  type VueIdentifier,
  type VueLiteral,
} from './rules/vue'

/**
 * The elements a file writes, as data: each tag that could be a member, the
 * module its name comes from, and the props it is given.
 *
 * `validate` checks code against the registry with this. The red rules ask
 * whether code makes a design decision; this reader asks only what it wrote, so
 * a judge can say whether each member exists, takes each prop and takes each
 * value. It reads TSX (React's and Solid's), a Vue single-file component's
 * template, a Svelte component's markup and an Angular template, through the
 * parsers the red rules read them with (`verify.ts`).
 *
 * A prop is named as the registry names it, which is React's name: Vue's
 * `@open-change` is `onOpenChange` and its `:default-value` `defaultValue`,
 * Angular's `(click)` is `onClick`. A value is a literal the reader can read
 * (a string, a number, a boolean, `null`) or `computed`: anything else, which
 * no check reads. What a framework writes that sets no prop (a directive, a
 * `key`, a class binding) has no prop name.
 */

/** A value as written: a literal, or something computed when the page runs. */
export type WrittenValue =
  { readonly literal: string | number | boolean | null } | { readonly computed: true }

/** One attribute of an element. */
export interface WrittenAttribute {
  /** As written: `variant`, `:variant`, `@click`, `[variant]`, `(click)`. */
  readonly written: string
  /** The prop it sets, as the registry names it, or `null` when it sets none the check reads. */
  readonly prop: string | null
  readonly value: WrittenValue
  readonly line: number
  readonly column: number
  readonly endLine: number
  readonly endColumn: number
}

/** Where a name comes from: an import, a declaration in the file, or neither. */
export type WrittenSource =
  | { readonly kind: 'import'; readonly module: string; readonly imported: string }
  | { readonly kind: 'local' }
  | { readonly kind: 'selector' }
  | { readonly kind: 'none' }

/** One element that could be a member. */
export interface WrittenElement {
  /** The tag as written: `Button`, `Card.Header`, `data-table`, `pm-tabs-list`. */
  readonly tag: string
  /**
   * The name it is resolved by: the imported name, with a part after a dot
   * (`Card.Header` for `<C.Header>` when `C` is `Card` imported under another
   * name). For an Angular selector, the selector itself, which the judge
   * resolves against the registry.
   */
  readonly name: string
  readonly source: WrittenSource
  readonly attributes: readonly WrittenAttribute[]
  /** A spread, `v-bind="…"` or `v-model`: props the reader cannot list. */
  readonly spread: boolean
  /** Whether it has content: text, an element or an expression, outside a named slot. */
  readonly children: boolean
  /** The named slots it fills: Vue's `<template #footer>`, Svelte's `{#snippet footer()}`, Angular's `slot="footer"`. */
  readonly slots: readonly string[]
  readonly line: number
  readonly column: number
  readonly endLine: number
  readonly endColumn: number
}

type Located = {
  loc?: { start: { line: number; column: number }; end: { line: number; column: number } } | null
}

/** A place not read yet. The reader reports each node, and ESLint gives the place in the file. */
const UNPLACED = { line: 0, column: 0, endLine: 0, endColumn: 0 } as const

/** The message the reader reports at an element (`element 3`) or an attribute (`attribute 3 1`). */
export const READ_MARK = /^(element|attribute) (\d+)(?: (\d+))?$/

const COMPUTED: WrittenValue = { computed: true }

type Expression = { type: string; [key: string]: unknown } | null | undefined

/**
 * A literal an expression holds: `'x'`, `4`, `-1`, `true`, `null`, a template
 * with no substitution. Anything else is computed.
 */
function literalOf(expression: Expression): WrittenValue {
  if (expression === null || expression === undefined) return COMPUTED
  if (expression.type === 'Literal') {
    const value = expression['value']
    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      return expression['regex'] === undefined && expression['bigint'] === undefined
        ? { literal: value }
        : COMPUTED
    }
    return COMPUTED
  }
  if (expression.type === 'TemplateLiteral') {
    const quasis = expression['quasis'] as { value: { cooked: string | null } }[]
    const expressions = expression['expressions'] as unknown[]
    const [only] = quasis
    return expressions.length === 0 && quasis.length === 1 && typeof only?.value.cooked === 'string'
      ? { literal: only.value.cooked }
      : COMPUTED
  }
  if (expression.type === 'UnaryExpression' && expression['operator'] === '-') {
    const argument = literalOf(expression['argument'] as Expression)
    return 'literal' in argument && typeof argument.literal === 'number'
      ? { literal: -argument.literal }
      : COMPUTED
  }
  if (
    expression.type === 'TSAsExpression' ||
    expression.type === 'TSSatisfiesExpression' ||
    expression.type === 'TSNonNullExpression'
  ) {
    return literalOf(expression['expression'] as Expression)
  }
  return COMPUTED
}

/* -------------------------------------------------------------------------- */
/* Names: imports and declarations                                            */
/* -------------------------------------------------------------------------- */

type Statement = { type: string; [key: string]: unknown }

/** Each name a program imports: its module and the name it is imported as (`*` for a namespace). */
function importsIn(body: readonly Statement[]): Map<string, { module: string; imported: string }> {
  const found = new Map<string, { module: string; imported: string }>()
  for (const statement of body) {
    if (statement.type !== 'ImportDeclaration') continue
    const module = String((statement['source'] as { value: unknown }).value)
    for (const specifier of statement['specifiers'] as {
      type: string
      local: { name: string }
      imported?: { name?: string; value?: string }
    }[]) {
      const imported =
        specifier.type === 'ImportSpecifier'
          ? (specifier.imported?.name ?? specifier.imported?.value ?? specifier.local.name)
          : specifier.type === 'ImportDefaultSpecifier'
            ? 'default'
            : '*'
      found.set(specifier.local.name, { module, imported })
    }
  }
  return found
}

/**
 * The names a source declares anywhere: functions, classes, variables and
 * parameters. A tag that names one is the file's own, not a member, whatever
 * it is called. The walk is over the raw tree, so a name declared in a nested
 * scope counts too, which can only make the check say less.
 */
function declaredIn(root: unknown): Set<string> {
  const names = new Set<string>()
  const seen = new Set<unknown>()
  const visit = (node: unknown): void => {
    if (node === null || typeof node !== 'object' || seen.has(node)) return
    seen.add(node)
    if (Array.isArray(node)) {
      for (const item of node) visit(item)
      return
    }
    const written = node as {
      type?: unknown
      id?: unknown
      params?: unknown
      param?: unknown
      context?: unknown
    }
    // A function's parameters, a `catch` clause's and a Svelte `{#each … as item}` block's: a
    // component a function receives (`({ Icon }) => <Icon />`, `parts.map((Part) => <Part />)`)
    // is the file's own.
    if (Array.isArray(written.params)) {
      for (const parameter of written.params) collectBound(parameter, names)
    }
    if (written.type === 'CatchClause') collectBound(written.param, names)
    if (written.type === 'SvelteEachBlock') collectBound(written.context, names)
    if (
      written.type === 'FunctionDeclaration' ||
      written.type === 'ClassDeclaration' ||
      written.type === 'VariableDeclarator' ||
      written.type === 'TSTypeAliasDeclaration' ||
      written.type === 'TSInterfaceDeclaration'
    ) {
      collectBound(written.id, names)
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'parent' || key === 'loc' || key === 'range' || key === 'tokens') continue
      if (key === 'comments') continue
      visit(value)
    }
  }
  visit(root)
  return names
}

/** The names a binding pattern binds: `a`, `{ a, b: c }`, `[a, ...b]`. */
function collectBound(pattern: unknown, names: Set<string>): void {
  if (pattern === null || typeof pattern !== 'object') return
  const node = pattern as { type?: string; name?: string; [key: string]: unknown }
  if (node.type === 'Identifier' && typeof node.name === 'string') names.add(node.name)
  else if (node.type === 'ObjectPattern') {
    for (const property of node['properties'] as { value?: unknown; argument?: unknown }[]) {
      collectBound(property.value ?? property.argument, names)
    }
  } else if (node.type === 'ArrayPattern') {
    for (const element of node['elements'] as unknown[]) collectBound(element, names)
  } else if (node.type === 'RestElement') collectBound(node['argument'], names)
  else if (node.type === 'AssignmentPattern') collectBound(node['left'], names)
}

/** What a tag's head names, by the file's imports and declarations. */
function resolveName(
  tag: string,
  imports: ReadonlyMap<string, { module: string; imported: string }>,
  declared: ReadonlySet<string>,
): { name: string; source: WrittenSource } {
  const [head = tag, ...rest] = tag.split('.')
  const imported = imports.get(head)
  if (imported !== undefined) {
    if (imported.imported === '*') {
      const [member = head, ...part] = rest
      return {
        name: [member, ...part].join('.'),
        source: { kind: 'import', module: imported.module, imported: member },
      }
    }
    return {
      name: [imported.imported, ...rest].join('.'),
      source: { kind: 'import', module: imported.module, imported: imported.imported },
    }
  }
  return { name: tag, source: declared.has(head) ? { kind: 'local' } : { kind: 'none' } }
}

/** `default-value` → `defaultValue`. An `aria-` or `data-` attribute keeps its name. */
const camelOf = (name: string): string =>
  /^(aria|data)-/.test(name)
    ? name
    : name.replace(/-([a-z0-9])/g, (_, letter: string) => letter.toUpperCase())

/** `open-change` and `openChange` → `onOpenChange`. */
const eventProp = (event: string): string => {
  const camel = camelOf(event)
  return `on${camel.charAt(0).toUpperCase()}${camel.slice(1)}`
}

/* -------------------------------------------------------------------------- */
/* TSX                                                                        */
/* -------------------------------------------------------------------------- */

interface JsxNode extends Located {
  type: string
  [key: string]: unknown
}

/** `Button`, `Card.Header`, `P.Card.Header`; `null` for a namespaced or lowercase tag. */
function jsxTag(name: JsxNode): string | null {
  if (name.type === 'JSXIdentifier') return name['name'] as string
  if (name.type === 'JSXMemberExpression') {
    const object = jsxTag(name['object'] as JsxNode)
    const property = (name['property'] as { name: string }).name
    return object === null ? null : `${object}.${property}`
  }
  return null
}

function jsxValue(value: JsxNode | null): WrittenValue {
  if (value === null) return { literal: true }
  if (value.type === 'Literal') return literalOf(value)
  if (value.type === 'JSXExpressionContainer') return literalOf(value['expression'] as Expression)
  return COMPUTED
}

/**
 * Whether JSX children hold content: text that is not whitespace, an element
 * or an expression. A comment in braces counts, because it stands where
 * content will go (`{/* rows… *\/}`), and saying the content is missing would
 * be a fault about an illustration.
 */
function jsxContent(children: readonly JsxNode[]): boolean {
  return children.some((child) =>
    child.type === 'JSXText' ? String(child['value']).trim() !== '' : true,
  )
}

/* -------------------------------------------------------------------------- */
/* Vue                                                                        */
/* -------------------------------------------------------------------------- */

/** The prop a Vue attribute sets, by the framework map's rule (`docs/frameworks.md`). */
function vueAttribute(attribute: VueAttribute): {
  prop: string | null
  value: WrittenValue
  spread: boolean
} {
  if (!attribute.directive) {
    const name = (attribute.key as VueIdentifier).rawName
    const value = attribute.value as VueLiteral | null
    return {
      prop: name === 'ref' || name === 'key' || name === 'slot' ? null : camelOf(name),
      value: value === null ? { literal: true } : { literal: value.value },
      spread: false,
    }
  }
  const key = attribute.key as VueDirectiveKey
  const directive = key.name.name
  const argument = key.argument?.type === 'VIdentifier' ? key.argument.rawName : null
  const expression = (attribute.value as VueExpression | null)?.expression
  if (directive === 'bind') {
    if (argument === null) return { prop: null, value: COMPUTED, spread: true }
    return {
      prop: argument === 'key' || argument === 'ref' ? null : camelOf(argument),
      value: literalOf(expression as Expression),
      spread: false,
    }
  }
  if (directive === 'on') {
    if (argument === null) return { prop: null, value: COMPUTED, spread: true }
    // `@update:open` is `v-model:open`'s other half, which the judge does not read.
    return {
      prop: argument.includes(':') ? null : eventProp(argument),
      value: COMPUTED,
      spread: false,
    }
  }
  // `v-model` sets a value and listens for its change, under names that differ
  // by member, so the element's props cannot be listed.
  if (directive === 'model') return { prop: null, value: COMPUTED, spread: true }
  return { prop: null, value: COMPUTED, spread: false }
}

/** The slot a `<template #footer>` or `<template v-slot:footer>` fills, or `null`. */
function vueSlot(element: VueElement): string | null {
  if (element.rawName !== 'template') return null
  for (const attribute of element.startTag.attributes) {
    if (!attribute.directive) continue
    const key = attribute.key as VueDirectiveKey
    if (key.name.name !== 'slot') continue
    return key.argument?.type === 'VIdentifier' ? key.argument.rawName : 'default'
  }
  return null
}

/** Vue's name for a tag: `<data-table>` is `DataTable`, `<Card.Header>` is itself. */
const vueTag = (raw: string): string =>
  raw.includes('-')
    ? raw.replace(/(^|-)([a-z0-9])/g, (_, __, letter: string) => letter.toUpperCase())
    : raw

/* -------------------------------------------------------------------------- */
/* Svelte                                                                     */
/* -------------------------------------------------------------------------- */

function svelteAttribute(attribute: SvelteNode): {
  prop: string | null
  value: WrittenValue
  spread: boolean
  written: string
} {
  if (attribute.type === 'SvelteAttribute') {
    const written = attribute as SvelteAttribute
    const name = written.key.name
    const parts = written.value
    let value: WrittenValue = COMPUTED
    if (written.boolean) value = { literal: true }
    else if (parts.every((part) => part.type === 'SvelteLiteral')) {
      value = { literal: parts.map((part) => (part as { value: string }).value).join('') }
    } else if (parts.length === 1 && parts[0]?.type === 'SvelteMustacheTag') {
      value = literalOf((parts[0] as SvelteMustacheTag).expression as Expression)
    }
    return { prop: name, value, spread: false, written: name }
  }
  if (attribute.type === 'SvelteShorthandAttribute') {
    const name = (attribute as unknown as { key: { name: string } }).key.name
    return { prop: name, value: COMPUTED, spread: false, written: `{${name}}` }
  }
  if (attribute.type === 'SvelteSpreadAttribute') {
    return { prop: null, value: COMPUTED, spread: true, written: '{...}' }
  }
  if (attribute.type === 'SvelteDirective') {
    const directive = attribute as SvelteDirective
    const name = directive.key.name.name ?? ''
    // `bind:value` passes the prop both ways; the others set none a member declares, and
    // `bind:this` takes the component's instance, which is no prop.
    return {
      prop: directive.kind === 'Binding' && name !== 'this' ? name : null,
      value: COMPUTED,
      spread: false,
      written: `${directive.kind}:${name}`,
    }
  }
  return { prop: null, value: COMPUTED, spread: false, written: attribute.type }
}

/* -------------------------------------------------------------------------- */
/* Angular                                                                    */
/* -------------------------------------------------------------------------- */

/** Whether an Angular text attribute is the template's own, not an input: `ngProjectAs`, `slot`, `i18n`, a directive. */
const isAngularOwn = (name: string): boolean =>
  /^(ng[A-Z]|i18n|slot$|#|pm[A-Z])/.test(name) || name.startsWith('*')

function angularValue(binding: AngularBoundAttribute): WrittenValue {
  const expression = boundExpression(binding)
  if (expression?.type === 'LiteralPrimitive') {
    const value = expression['value']
    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      return { literal: value }
    }
  }
  return COMPUTED
}

/** The slot an Angular child fills, by `slot="…"` or `ngProjectAs="[slot=…]"`, or `null`. */
function angularSlot(node: AngularNode): string | null {
  const element = node as AngularElement
  if (!Array.isArray(element.attributes)) return null
  for (const attribute of element.attributes) {
    if (attribute.name === 'slot') return attribute.value
    if (attribute.name === 'ngProjectAs') {
      const match = /\[slot=["']?([\w-]+)["']?\]/.exec(attribute.value)
      if (match?.[1] !== undefined) return match[1]
    }
  }
  return null
}

/* -------------------------------------------------------------------------- */
/* The rule                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * A rule that reads every element a file writes into `found`. It reports each
 * element and each attribute it read at its node (`READ_MARK`), so the place
 * comes back in ESLint's own terms: an Angular component's inline template is
 * a block of its own, and only the processor knows where it sits in the file.
 */
export function elementReader(found: WrittenElement[]): Rule.RuleModule {
  return {
    meta: { type: 'problem', schema: [] },
    create(context) {
      const program = context.sourceCode.ast as unknown as { body?: Statement[] }
      const declared = declaredIn(program)
      const scriptImports = importsIn(program.body ?? [])

      /** Keeps an element and reports it and its attributes, so each gets its place. */
      const keep = (
        element: Omit<WrittenElement, keyof typeof UNPLACED | 'attributes'>,
        at: Located,
        attributes: readonly {
          attribute: Omit<WrittenAttribute, keyof typeof UNPLACED>
          at: Located
        }[],
      ): void => {
        const index = found.length
        found.push({
          ...element,
          attributes: attributes.map(({ attribute }) => ({ ...attribute, ...UNPLACED })),
          ...UNPLACED,
        })
        context.report({ node: at as unknown as Rule.Node, message: `element ${index}` })
        attributes.forEach(({ at: node }, position) =>
          context.report({
            node: node as unknown as Rule.Node,
            message: `attribute ${index} ${position}`,
          }),
        )
      }

      const script: Rule.RuleListener = {
        JSXElement(node: Rule.Node) {
          const element = node as unknown as JsxNode
          const opening = element['openingElement'] as JsxNode
          const tag = jsxTag(opening['name'] as JsxNode)
          if (tag === null || !/^[A-Z]/.test(tag)) return
          const { name, source } = resolveName(tag, scriptImports, declared)
          let spread = false
          const attributes: Parameters<typeof keep>[2][number][] = []
          for (const attribute of opening['attributes'] as JsxNode[]) {
            if (attribute.type === 'JSXSpreadAttribute') {
              spread = true
              continue
            }
            const key = attribute['name'] as JsxNode
            const written =
              key.type === 'JSXIdentifier'
                ? (key['name'] as string)
                : `${(key['namespace'] as { name: string }).name}:${(key['name'] as { name: string }).name}`
            attributes.push({
              attribute: {
                written,
                // `on:click`, `use:x` and `attr:x` set no prop a member declares.
                prop: key.type === 'JSXIdentifier' ? written : null,
                value: jsxValue(attribute['value'] as JsxNode | null),
              },
              at: attribute,
            })
          }
          keep(
            {
              tag,
              name,
              source,
              spread,
              children: jsxContent(element['children'] as JsxNode[]),
              slots: [],
            },
            opening,
            attributes,
          )
        },
      }

      const vueImports = isVueFile(context) ? scriptImports : new Map()
      const template = {
        VElement(element: VueElement) {
          if (isVueBuiltIn(element)) return
          const raw = element.rawName
          if (!/^[A-Z]/.test(raw) && !raw.includes('-')) return
          const tag = vueTag(raw)
          const { name, source } = resolveName(tag, vueImports, declared)
          let spread = false
          const attributes: Parameters<typeof keep>[2][number][] = []
          for (const attribute of element.startTag.attributes) {
            const read = vueAttribute(attribute)
            spread ||= read.spread
            attributes.push({
              attribute: {
                written: context.sourceCode.text.slice(
                  attribute.key.range[0],
                  attribute.key.range[1],
                ),
                prop: read.prop,
                value: read.value,
              },
              at: attribute,
            })
          }
          const slots: string[] = []
          let children = false
          for (const child of element.children) {
            if (child.type === 'VText') {
              if (child.value.trim() !== '') children = true
              continue
            }
            const slot = child.type === 'VElement' ? vueSlot(child) : null
            if (slot === null || slot === 'default') children = true
            else slots.push(slot)
          }
          keep({ tag: raw, name, source, spread, children, slots }, element.startTag, attributes)
        },
      }

      const markup = {
        SvelteElement(element: SvelteElement) {
          if (element.kind !== 'component') return
          const tag = svelteElementName(element)
          const imports = importsIn(svelteImports(context) as unknown as Statement[])
          const { name, source } = resolveName(tag, imports, declared)
          let spread = false
          const attributes: Parameters<typeof keep>[2][number][] = []
          for (const attribute of element.startTag.attributes) {
            const read = svelteAttribute(attribute)
            spread ||= read.spread
            if (read.spread) continue
            attributes.push({
              attribute: { written: read.written, prop: read.prop, value: read.value },
              at: attribute,
            })
          }
          const slots: string[] = []
          let children = false
          for (const child of element.children) {
            if (child.type === 'SvelteText') {
              if ((child as unknown as { value: string }).value.trim() !== '') children = true
            } else if (child.type === 'SvelteSnippetBlock') {
              const id = (child as unknown as { id?: { name?: string } }).id?.name
              if (id === undefined || id === 'children') children = true
              else slots.push(id)
            } else if (child.type !== 'SvelteHTMLComment') {
              children = true
            }
          }
          keep({ tag, name, source, spread, children, slots }, element.startTag, attributes)
        },
      }

      const angularTemplate = {
        Element(element: AngularElement) {
          const tag = angularElementName(element)
          if (!tag.startsWith(SELECTOR_PREFIX)) return
          const attributes: Parameters<typeof keep>[2][number][] = []
          for (const attribute of element.attributes) {
            if (isAngularOwn(attribute.name)) continue
            attributes.push({
              attribute: {
                written: attribute.name,
                prop: attribute.name,
                value: { literal: attribute.value },
              },
              at: attribute,
            })
          }
          for (const input of element.inputs as AngularBoundAttribute[]) {
            const own =
              input.__originalType === BINDING.property || input.__originalType === BINDING.twoWay
            attributes.push({
              attribute: {
                written: `[${input.name}]`,
                prop: own && !isAngularOwn(input.name) ? input.name : null,
                value: input.__originalType === BINDING.twoWay ? COMPUTED : angularValue(input),
              },
              at: input,
            })
          }
          for (const output of element.outputs as AngularBoundEvent[]) {
            // The other half of `[(open)]` is `(openChange)`, which the two-way input stands for.
            const own = output.__originalType === EVENT.regular && output.target === null
            attributes.push({
              attribute: {
                written: `(${output.name})`,
                prop: own && !output.name.includes('.') ? eventProp(output.name) : null,
                value: COMPUTED,
              },
              at: output,
            })
          }
          const slots: string[] = []
          let children = false
          for (const child of element.children) {
            if (child.type === 'Text') {
              if ((child as unknown as { value: string }).value.trim() !== '') children = true
              continue
            }
            if (child.type === 'Comment') continue
            const slot = angularSlot(child)
            if (slot === null) children = true
            else slots.push(slot)
          }
          keep(
            { tag, name: tag, source: { kind: 'selector' }, spread: false, children, slots },
            element,
            attributes,
          )
        },
      }

      return withAngularTemplate(
        context,
        withMarkup(context, withTemplate(context, script, template), markup),
        angularTemplate,
      )
    },
  }
}
