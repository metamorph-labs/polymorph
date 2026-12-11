import { createComponent, getOwner, type Owner } from 'solid-js'
import { NoHydration, renderToString, resolveSSRNode } from 'solid-js/web'

import { attributeOf, type Codec } from '@polymorph/elements/definition'
import { AUTHORED, HELD, PRERENDERED, RENDERING } from '@polymorph/elements/prerendered'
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
 * become its member's rendering, after a comment that marks them as one. A `poly-*` element in one of its slots is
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
  | {
      readonly kind: 'prerendered'
      readonly html: string
      readonly warnings: readonly string[]
      /** Each tag whose member rendered on the server, the element's own first, in the order they rendered. */
      readonly tags: readonly string[]
    }
  | { readonly kind: 'left'; readonly reason: string; readonly warnings: readonly string[] }
  | { readonly kind: 'fault'; readonly faults: readonly string[] }

/** What one top-level element's rendering gathers as its members render. */
interface Rendering {
  /** The page's faults: a tag no element holds, an attribute its codec cannot read. */
  readonly faults: string[]
  /** What renders as the page wrote it inside the element, and why. */
  readonly left: string[]
  /** Each element of the vocabulary rendered inside it, by its tag, in the order they rendered. */
  readonly tags: string[]
}

/** An element as the page wrote it: its tag, its attributes and its children. */
interface Written {
  readonly tag: string
  readonly attributes: readonly Attribute[]
  readonly children: readonly Node[]
}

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
  rendering.tags.push(written.tag)
  const rendered = createComponent(server.component, propsOf(written, server, rendering))
  const byAttribute = propsByAttribute(server)
  if (server.definition.structural === true) {
    // A part's root takes the part's attributes that are not its props (`#copyAttributes`).
    const copied = written.attributes.filter(
      ({ name }) => !KEPT.has(name) && !byAttribute.has(name),
    )
    if (copied.length === 0) return rendered
    return { t: copyToRoot(resolveSSRNode(rendered), copied) }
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

/**
 * The start tag a rendering opens with, after the comments and whitespace
 * before it: its name, its attributes as Solid writes them (each value in
 * double quotes, with `"` written `&quot;`), and its end.
 */
const OPENING = /^((?:<!--[^]*?-->|\s)*)<([a-zA-Z][\w-]*)((?:\s+[^\s=/>]+(?:="[^"]*")?)*)(\s*\/?)>/

/**
 * Gives a structural part's root the attributes the part copies to it, in the
 * part's own rendering, which opens with its root. The rendering is read from
 * its start only, so text a prop writes inside it is never taken for markup.
 * An attribute the part copies takes the place of the root's own of that
 * name, as `#copyAttributes` sets it in a browser.
 */
function copyToRoot(html: string, copied: readonly Attribute[]): string {
  const opening = OPENING.exec(html)
  if (opening === null) return html
  const [whole, before, name, own, end] = opening as unknown as [
    string,
    string,
    string,
    string,
    string,
  ]
  const kept = [...own.matchAll(/\s+([^\s=/>]+)(?:="[^"]*")?/g)]
    .filter(([, attribute]) => !copied.some((copy) => copy.name === attribute))
    .map(([text]) => text)
    .join('')
  const added = startTag(name, copied).slice(name.length + 1, -1)
  return `${before}<${name}${kept}${added}${end}>${html.slice(whole.length)}`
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
 * it, or why it stays as the page wrote it. Every id its members generate
 * starts with `idPrefix`, which makes them its own on the page.
 */
export function renderElement(element: Element, idPrefix: string): Outcome {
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
  const rendering: Rendering = { faults: [], left: [], tags: [written.tag] }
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
      { renderId: idPrefix },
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
    // The comment tells the server's rendering from children the page wrote, for an element a
    // morph gives the rendering again once it has rendered (`rendering` in `prerendered.ts`).
    html: `${open}<!--${RENDERING}-->${html}</${written.tag}>`,
    warnings: [...warnings, ...rendering.left],
    tags: rendering.tags,
  }
}
