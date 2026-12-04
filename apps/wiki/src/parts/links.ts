import type { RichTextDocument } from '@polymorph/engine/rich-text'

import { BASE, contentHref } from '../router'

/** A copy of a document's node with every link's address rewritten. */
export function mapLinks<Node>(node: Node, write: (href: string) => string): Node {
  if (Array.isArray(node)) return node.map((held: unknown) => mapLinks(held, write)) as Node
  if (node === null || typeof node !== 'object') return node
  const held = node as Record<string, unknown>
  if (held.type === 'link' && typeof held.href === 'string') {
    return { ...held, href: write(held.href) } as Node
  }
  return Object.fromEntries(
    Object.entries(held).map(([key, value]) => [key, mapLinks(value, write)]),
  ) as Node
}

const drawn = new WeakMap<RichTextDocument, RichTextDocument>()

/**
 * A document as it is drawn. A document is kept with the path of each page it links to, so it
 * reads the same wherever the app is served, and a link is drawn with the address under the base.
 * One document gives one drawn document, so a member that compares its value sees no change.
 */
export function withAddresses(doc: RichTextDocument): RichTextDocument {
  if (BASE === '') return doc
  const held = drawn.get(doc)
  if (held !== undefined) return held
  const made = mapLinks(doc, (href) => contentHref(href))
  drawn.set(doc, made)
  return made
}
