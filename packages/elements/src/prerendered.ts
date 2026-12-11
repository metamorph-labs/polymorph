/**
 * What an element a server prerendered (`polymorph prerender`) carries, and
 * how the element base class reads what the server kept for it
 * (`@polymorph/elements/prerendered`). The prerenderer writes the same
 * attributes it names.
 */

/**
 * The attribute that marks an element whose member a server rendered into it
 * (`polymorph prerender`): its children are the member's rendering, and its
 * `AUTHORED` attribute holds what the page wrote. The element draws no box,
 * as a rendering element does, and renders its member from what the page
 * wrote once its code has loaded. A tag the server wrote around a member
 * inside another element's rendering carries it with no `AUTHORED`: the
 * element around it renders that member again.
 */
export const PRERENDERED = 'data-poly-prerendered'

/**
 * The attribute of a prerendered element that holds the children the page
 * wrote, as markup. The attributes the element's member takes off the element
 * (`moves`) are kept beside it, each under `HELD` and its own name, so the
 * rendering alone names, labels and describes the member.
 */
export const AUTHORED = 'data-poly-authored'

/** The prefix of an attribute a prerendered element keeps for its member: `data-poly-held-title`. */
export const HELD = 'data-poly-held-'

/**
 * The text of the comment a server writes first in a prerendered element:
 * what follows it is the member's rendering, not children the page wrote. A
 * morph that gives a rendered element a server's rendering again (Turbo's,
 * idiomorph's) leaves it first, and the element renders from `AUTHORED`.
 */
export const RENDERING = 'poly-rendering'

/**
 * Whether a prerendered element's children are a server's rendering: its
 * first child that is not whitespace is the `RENDERING` comment.
 */
export function rendering(element: Element): boolean {
  if (!element.hasAttribute(PRERENDERED) || !element.hasAttribute(AUTHORED)) return false
  for (const node of element.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() === '') continue
    return node.nodeType === Node.COMMENT_NODE && (node as Comment).data === RENDERING
  }
  return false
}

/**
 * Whether an element is a tag a server wrote around a member inside another
 * element's rendering: the element around it renders that member again from
 * the children the page wrote, and the tag leaves the page.
 */
export const inside = (element: Element): boolean =>
  element.hasAttribute(PRERENDERED) && !element.hasAttribute(AUTHORED)

/**
 * The children the page wrote in a prerendered element; `null` for any other
 * element. They are parsed inert, as a template's content, and imported into
 * the element's document, which upgrades each `poly-*` element among them: a
 * slot then reads one as the element it is, as it reads an element the page
 * parsed, and renders it inside the member around it.
 */
export function authored(element: Element): DocumentFragment | null {
  const html = element.getAttribute(AUTHORED)
  if (html === null || !element.hasAttribute(PRERENDERED)) return null
  const template = element.ownerDocument.createElement('template')
  template.innerHTML = html
  return element.ownerDocument.importNode(template.content, true)
}

/** The attributes a prerendered element keeps for its member (`HELD`), each by its own name. */
export const held = (element: Element): [string, string][] =>
  [...element.attributes].flatMap(({ name, value }) =>
    name.startsWith(HELD) ? [[name.slice(HELD.length), value] as [string, string]] : [],
  )
