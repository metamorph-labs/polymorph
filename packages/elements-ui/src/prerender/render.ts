import { createComponent, getOwner, type Owner } from 'solid-js'
import { NoHydration, renderToString, resolveSSRNode } from 'solid-js/web'

import { attributeOf, type Codec } from '@polymorph/elements/definition'
import { AUTHORED, HELD, PRERENDERED } from '@polymorph/elements/prerendered'
import {
  complete,
  KEPT,
  layoutText,
  listened,
  moves,
  readText,
  slotProp,
  strayPart,
} from '@polymorph/elements/reading'

import type { ServerElement } from './foundation'
import {
  attributeOf as valueOf,
  childrenOf,
  innerHTML,
  isComment,
  isElement,
  isPoly,
  isTemplate,
  isText,
  outerHTML,
  parseChildren,
  startTag,
  type Attribute,
  type Element,
  type Node,
} from './html'
import { ELEMENTS, LEFT } from './members'

/**
 * One page-written `poly-*` element rendered on a server, as the element
 * renders it in a browser (`@polymorph/elements`, `element.ts`): its member,
 * given the props the element reads from its attributes and the slots it
 * reads from its children, through the same reading (`@polymorph/elements/reading`).
 *
 * The element the page wrote keeps its tag and attributes, and its children
 * become its member's rendering. A `poly-*` element in one of its slots is
 * rendered where its member draws the slot, in the element's place; one that
 * is hidden, styled or sets a direction or a language keeps a tag around its
 * rendering that draws no box (`data-poly-prerendered`), as the element does
 * in a browser. A structural part (a row, a cell, an item) renders its root
 * in its place, with the attributes it copies to it. What the page wrote
 * inside the element is kept in its `data-poly-authored` attribute, so the
 * element renders from it once its code has loaded, and a page prerendered
 * again renders the same.
 */

/** What one element's rendering came to. */
export type Outcome =
  | { readonly kind: 'prerendered'; readonly html: string; readonly warnings: readonly string[] }
  | { readonly kind: 'left'; readonly reason: string; readonly warnings: readonly string[] }
  | { readonly kind: 'fault'; readonly faults: readonly string[] }

/** What one top-level element's rendering gathers as its members render. */
interface Rendering {
  /** The page's faults: a tag no element holds, an attribute its codec cannot read. */
  readonly faults: string[]
  /** What renders as the page wrote it inside the element, and why. */
  readonly left: string[]
  /** The attributes each structural part copies to its root, by the mark before its rendering. */
  readonly parts: Map<number, readonly Attribute[]>
}

/** An element as the page wrote it: its tag, its attributes and its children. */
interface Written {
  readonly tag: string
  readonly attributes: readonly Attribute[]
  readonly children: readonly Node[]
}

const PART = (index: number) => `<!--poly-part:${index}-->`

/** The prop each of an element's attributes reads into. */
function propsByAttribute(server: ServerElement): Map<string, string> {
  const props = new Map<string, string>()
  for (const prop of Object.keys(server.definition.props)) props.set(attributeOf(prop), prop)
  return props
}

/** Whether an attribute is one the element takes off itself and gives its member (`moves`). */
function moved(server: ServerElement, byAttribute: Map<string, string>, name: string): boolean {
  const prop = byAttribute.get(name)
  return prop !== undefined && server.definition.props[prop] !== 'property' && moves(name)
}

/**
 * The children an element gives each slot (`#take` in `element.ts`): by their
 * `slot` attribute, a template giving its content, with comments and the
 * whitespace that lays out markup left out.
 */
function slotsOf(children: readonly Node[]): Map<string, Node[]> {
  const slots = new Map<string, Node[]>()
  for (const node of children) {
    if (isComment(node) || (isText(node) && layoutText(node.value))) continue
    const named = isElement(node) ? valueOf(node, 'slot') : null
    const key = slotProp(named ?? '')
    const nodes = isTemplate(node)
      ? childrenOf(node).filter(
          (inner) => !isComment(inner) && !(isText(inner) && layoutText(inner.value)),
        )
      : [node]
    slots.set(key, [...(slots.get(key) ?? []), ...nodes])
  }
  return slots
}

/**
 * The props an element gives its member: each attribute read through its
 * prop's codec, a callback completed where a JSON prop's objects lack one, a
 * handler for each event the member draws for, and each slot as the member
 * reads it. A slot is made the first time a computation reads it, under that
 * computation, so the members in it claim the slot as they do in a browser;
 * a computation that reads it again reads what it made.
 */
function propsOf(written: Written, server: ServerElement, rendering: Rendering) {
  const { definition, temporal } = server
  const byAttribute = propsByAttribute(server)
  const values = new Map<string, unknown>()
  let listens: ReadonlySet<string> = new Set()
  for (const { name, value } of written.attributes) {
    if (name === 'listens') {
      listens = listened(value)
      continue
    }
    const prop = byAttribute.get(name)
    if (prop === undefined) continue
    const codec = definition.props[prop] as Codec
    if (codec === 'property') continue
    const reading = readText(codec, value, `<${written.tag} ${name}>`, temporal)
    if ('fault' in reading) {
      rendering.faults.push(reading.fault)
      continue
    }
    const callbacks = definition.callbacks?.[prop]
    values.set(
      prop,
      callbacks === undefined ? reading.value : complete(callbacks, reading.value, () => undefined),
    )
  }
  const slots = slotsOf(written.children)
  const made = new Map<string, { reader: Owner | null; value: unknown }>()
  const slot = (key: string): unknown => {
    const reader = getOwner()
    const earlier = made.get(key)
    if (earlier !== undefined && earlier.reader === reader) return earlier.value
    const nodes = slots.get(key)
    let value: unknown
    if (nodes !== undefined && nodes.length > 0) {
      const read = nodes.map((node) => content(node, written.tag, rendering))
      value = read.length === 1 && typeof read[0] === 'string' ? read[0] : read
    }
    made.set(key, { reader, value })
    return value
  }
  const props: Record<string, unknown> = {}
  for (const prop of Object.keys(definition.props)) {
    const fields = definition.fields?.[prop]
    Object.defineProperty(props, prop, {
      enumerable: true,
      get: () => {
        const value = values.get(prop)
        const filled = (fields ?? []).filter((field) => slots.has(`${prop}.${field}`))
        if (filled.length === 0) return value
        const merged: Record<string, unknown> =
          value !== null && typeof value === 'object' ? { ...(value as object) } : {}
        for (const field of filled) {
          Object.defineProperty(merged, field, {
            enumerable: true,
            get: () => slot(`${prop}.${field}`),
          })
        }
        return merged
      },
    })
  }
  const handler = () => undefined
  for (const [prop, event] of Object.entries(definition.events)) {
    Object.defineProperty(props, prop, {
      enumerable: true,
      get: () => (event.listened === true && !listens.has(event.type) ? undefined : handler),
    })
  }
  for (const prop of definition.slots) {
    Object.defineProperty(props, prop, { enumerable: true, get: () => slot(prop) })
  }
  return props
}

/**
 * One node of a slot as the member reads it: text as a string, an element of
 * the vocabulary rendered, any other element as markup with the elements of
 * the vocabulary inside it rendered. A child the slot took keeps no `slot`
 * attribute, as in a browser.
 */
function content(node: Node, within: string, rendering: Rendering): unknown {
  if (isText(node)) return node.value
  if (!isElement(node)) return undefined
  const attributes = node.attrs.filter((attribute) => attribute.name !== 'slot')
  if (isPoly(node))
    return nested(
      { tag: node.tagName, attributes, children: node.childNodes },
      within,
      node,
      rendering,
    )
  return { t: plain(node, attributes, rendering) }
}

/** An element that is not the vocabulary's, as markup, with the vocabulary's elements inside it rendered. */
function plain(element: Element, attributes: readonly Attribute[], rendering: Rendering): string {
  if (isTemplate(element) || !holdsPoly(element)) {
    return attributes === element.attrs
      ? outerHTML(element)
      : outerHTML({ ...element, attrs: [...attributes] })
  }
  const inner = element.childNodes
    .map((child) => {
      if (isPoly(child)) {
        const rendered = nested(
          { tag: child.tagName, attributes: child.attrs, children: child.childNodes },
          element.tagName,
          child,
          rendering,
        )
        return resolveSSRNode(rendered)
      }
      if (isElement(child)) return plain(child, child.attrs, rendering)
      return outerHTML(child)
    })
    .join('')
  return `${startTag(element.tagName, attributes)}${inner}</${element.tagName}>`
}

const holdsPoly = (element: Element): boolean =>
  element.childNodes.some((child) => isPoly(child) || (isElement(child) && holdsPoly(child)))

/**
 * An element of the vocabulary inside another one's rendering. Its member is
 * made where the slot is read, so it claims the slot and reads the context of
 * the member around it, as in a browser.
 */
function nested(written: Written, within: string, node: Element, rendering: Rendering): unknown {
  const left = LEFT[written.tag]
  if (left !== undefined) {
    rendering.left.push(`<${written.tag}> inside <${within}> renders in the browser: ${left}`)
    return { t: outerHTML(node) }
  }
  const server = ELEMENTS.get(written.tag)
  if (server === undefined) {
    rendering.faults.push(unknownTag(written.tag))
    return undefined
  }
  const rendered = createComponent(server.component, propsOf(written, server, rendering))
  const byAttribute = propsByAttribute(server)
  if (server.definition.structural === true) {
    // A part's root takes the part's attributes that are not its props (`#copyAttributes`).
    const copied = written.attributes.filter(
      ({ name }) => !KEPT.has(name) && !byAttribute.has(name),
    )
    if (copied.length === 0) return rendered
    const index = rendering.parts.size
    rendering.parts.set(index, copied)
    return [{ t: PART(index) }, rendered]
  }
  // In a browser the element sits around its member and draws no box. A tag around the
  // rendering here would not be one the recipes read through (`reach-through.ts`) until the
  // element renders, so the rendering takes the element's place, unless an attribute of the
  // element draws the rendering: it is hidden, styled, or sets the direction or the language.
  // An overlay's tag would hide what it renders until it renders (`pending.css`).
  const host = written.attributes.filter(({ name }) => !moved(server, byAttribute, name))
  if (
    server.definition.overlays !== undefined ||
    !host.some(({ name }) => DRAWING.has(name) && !byAttribute.has(name))
  ) {
    return rendered
  }
  return [
    { t: startTag(written.tag, [...host, { name: PRERENDERED, value: '' }]) },
    rendered,
    { t: `</${written.tag}>` },
  ]
}

/** The attributes of an element that draw what it holds, which the tag around a nested member keeps. */
const DRAWING: ReadonlySet<string> = new Set(['hidden', 'class', 'style', 'dir', 'lang'])

/** Gives each structural part's root the attributes it copies, and takes the marks out. */
function copyToParts(html: string, parts: Map<number, readonly Attribute[]>): string {
  if (parts.size === 0) return html
  return html.replace(
    /<!--poly-part:(\d+)-->((?:<!--[^]*?-->|\s)*)(<([a-zA-Z][\w-]*)((?:\s+[^\s=/>]+(?:="[^"]*")?)*)(\s*\/?)>)?/g,
    (
      _match,
      index: string,
      between: string,
      tag?: string,
      name?: string,
      own?: string,
      end?: string,
    ) => {
      const copied = parts.get(Number(index))
      if (tag === undefined || name === undefined || copied === undefined)
        return between + (tag ?? '')
      const attributes = new Map<string, string>()
      for (const [, attribute, value] of (own ?? '').matchAll(/\s+([^\s=/>]+)(?:="([^"]*)")?/g)) {
        attributes.set(attribute as string, value ?? '')
      }
      const escaped = startTag(name, copied).slice(name.length + 1, -1)
      const kept = [...attributes]
        .filter(([attribute]) => !copied.some((copy) => copy.name === attribute))
        .map(([attribute, value]) => (value === '' ? ` ${attribute}` : ` ${attribute}="${value}"`))
        .join('')
      return `${between}<${name}${kept}${escaped}${end ?? ''}>`
    },
  )
}

const OVERLAY = 'an overlay renders in the browser, which opens and closes it'

export const unknownTag = (tag: string): string =>
  `<${tag}> is not an element this release of polymorph defines`

/** Whether a rendering draws nothing: no element and no text. */
const empty = (html: string): boolean => html.replace(/<!--[^]*?-->/g, '').trim() === ''

/**
 * An element as the page wrote it. A prerendered element is read back from
 * what the prerenderer wrote: its children from `data-poly-authored`, and the
 * attributes it held for the element (`data-poly-<name>`) back in their place.
 */
export function writtenOf(element: Element): { written: Written; authored: string } {
  const authored = valueOf(element, AUTHORED)
  if (valueOf(element, PRERENDERED) === null || authored === null) {
    return {
      written: { tag: element.tagName, attributes: element.attrs, children: element.childNodes },
      authored: innerHTML(element),
    }
  }
  const own: Attribute[] = []
  const held: Attribute[] = []
  for (const attribute of element.attrs) {
    if (attribute.name === PRERENDERED || attribute.name === AUTHORED) continue
    if (attribute.name.startsWith(HELD)) {
      held.push({ name: attribute.name.slice(HELD.length), value: attribute.value })
    } else own.push(attribute)
  }
  return {
    written: {
      tag: element.tagName,
      attributes: [...own, ...held],
      children: parseChildren(authored),
    },
    authored,
  }
}

/**
 * Renders one top-level element: the element with its member's rendering in
 * it, or why it stays as the page wrote it. `index` makes the ids its members
 * generate its own on the page.
 */
export function renderElement(element: Element, index: number): Outcome {
  const { written, authored } = writtenOf(element)
  const left = LEFT[written.tag]
  if (left !== undefined) return { kind: 'left', reason: left, warnings: [] }
  const server = ELEMENTS.get(written.tag)
  if (server === undefined) return { kind: 'fault', faults: [unknownTag(written.tag)] }
  if (server.definition.structural === true) {
    return { kind: 'left', reason: strayPart(server.definition), warnings: [] }
  }
  if (server.definition.overlays !== undefined) {
    // The foundation's stylesheet hides what an overlay holds until the element renders it.
    return { kind: 'left', reason: OVERLAY, warnings: [] }
  }
  const rendering: Rendering = { faults: [], left: [], parts: new Map() }
  const warnings: string[] = []
  let html: string
  const { warn, error } = console
  console.warn = (...args: unknown[]) => warnings.push(args.map(String).join(' '))
  console.error = console.warn
  try {
    // Nothing hydrates the rendering: the element renders its member afresh in its place.
    html = renderToString(
      () =>
        createComponent(NoHydration, {
          get children() {
            return createComponent(server.component, propsOf(written, server, rendering))
          },
        }),
      { renderId: `poly-${index}-` },
    )
  } catch (thrown) {
    return {
      kind: 'left',
      reason: `its member threw on a server: ${thrown instanceof Error ? thrown.message : String(thrown)}`,
      warnings,
    }
  } finally {
    console.warn = warn
    console.error = error
  }
  if (rendering.faults.length > 0) return { kind: 'fault', faults: rendering.faults }
  html = copyToParts(html, rendering.parts)
  if (empty(html)) {
    return { kind: 'left', reason: 'its member renders nothing before the page runs it', warnings }
  }
  const byAttribute = propsByAttribute(server)
  const host: Attribute[] = []
  const held: Attribute[] = []
  for (const attribute of written.attributes) {
    if (moved(server, byAttribute, attribute.name)) {
      held.push({ name: `${HELD}${attribute.name}`, value: attribute.value })
    } else host.push(attribute)
  }
  const open = startTag(written.tag, [
    ...host,
    { name: PRERENDERED, value: '' },
    { name: AUTHORED, value: authored },
    ...held,
  ])
  return {
    kind: 'prerendered',
    html: `${open}${html}</${written.tag}>`,
    warnings: [...warnings, ...rendering.left],
  }
}
