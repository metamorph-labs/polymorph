import {
  attributeOf,
  descendants,
  isElement,
  isPoly,
  lineOf,
  parsePage,
  sourceSpan,
  type Element,
  type Node,
  type Page,
} from './html'
import { renderElement, writtenOf } from './render'

/**
 * `polymorph prerender` on a server: a page with no build, with each
 * `poly-*` element's member rendered into it, so the page reads, at its final
 * layout, before `polymorph.js` runs (`render.ts`). It is built into one
 * module with every member, Solid's server build and the HTML parser
 * (`vite.build.config.ts`, `--mode prerender`), which the CLI and the tools
 * package load.
 */

/** What the prerenderer reports about a page, one entry at a time. */
export type PrerenderEntry =
  | {
      /** The element holds its member's rendering. */
      readonly kind: 'prerendered'
      readonly tag: string
      readonly line: number
    }
  | {
      /** The element stays as the page wrote it and renders as it does on any page. */
      readonly kind: 'left'
      readonly tag: string
      readonly line: number
      readonly reason: string
    }
  | {
      /** The page wrote something no element reads: the element stays as the page wrote it. */
      readonly kind: 'fault'
      readonly tag: string
      readonly line: number
      readonly message: string
    }
  | {
      /** A member's own warning as it rendered, or what the page lacks to paint the rendering themed. */
      readonly kind: 'warning'
      readonly tag?: string
      readonly line?: number
      readonly message: string
    }

export interface PrerenderOptions {
  /** Called with each entry of the report, in the page's order. */
  readonly report?: (entry: PrerenderEntry) => void
  /**
   * The start of every id the page's members generate (a field's, the label
   * that names it): a letter, then letters, digits, `-` and `_`. Without it
   * the ids start with `poly-` and a hash of what the page wrote, so two
   * different fragments prerendered apart and placed in one page give
   * different ids. A server that places the same fragment more than once in
   * a page gives each a prefix of its own.
   */
  readonly idPrefix?: string
}

/** What an id prefix may hold, so an id stays one word in `for` and in an `aria-labelledby` list. */
const ID_PREFIX = /^[A-Za-z][\w-]*$/

/** The outermost `poly-*` elements of a page, in document order; a template's content is left out. */
function outermost(node: Page['root'] | Element, out: Element[] = []): Element[] {
  for (const child of node.childNodes as Node[]) {
    if (!isElement(child)) continue
    if (isPoly(child)) out.push(child)
    else outermost(child, out)
  }
  return out
}

const stylesheet = (element: Element) =>
  element.tagName === 'link' &&
  (attributeOf(element, 'rel') ?? '').toLowerCase().split(/\s+/).includes('stylesheet')

/** Whether a script runs as the parser reaches it: a classic script, not deferred. */
const blocking = (element: Element) => {
  const type = (attributeOf(element, 'type') ?? '').trim().toLowerCase()
  return (
    (type === '' || type === 'text/javascript' || type === 'application/javascript') &&
    attributeOf(element, 'async') === null &&
    attributeOf(element, 'defer') === null
  )
}

/**
 * What a document lacks to paint its prerendered members themed from the
 * first frame: `polymorph.css` and a theme sheet linked in `<head>`, and the
 * script that sets the mode a person chose (`prepaint.js`, or its text
 * inline) run in `<head>` before the first paint.
 */
function themeWarnings(root: Page['root']): string[] {
  const head = [...descendants(root)].find((element) => element.tagName === 'head')
  const inHead = head === undefined ? [] : [...descendants(head)]
  const links = inHead.filter(stylesheet).map((link) => attributeOf(link, 'href') ?? '')
  const warnings: string[] = []
  if (!links.some((href) => /(^|\/)polymorph\.css([?#]|$)/.test(href))) {
    warnings.push(
      'the page links no polymorph.css in <head>, so its prerendered members paint unstyled until it loads',
    )
  }
  const themed =
    links.some(
      (href) => /\.css([?#]|$)/.test(href) && !/(^|\/)polymorph\.css([?#]|$)/.test(href),
    ) ||
    inHead.some(
      (element) =>
        element.tagName === 'style' &&
        element.childNodes.some((text) => 'value' in text && text.value.includes('--pm-')),
    )
  if (!themed) {
    warnings.push(
      'the page links no theme sheet in <head> (theme.css, or a sheet from themes/), so its prerendered members paint without the theme',
    )
  }
  const prepaint = inHead.some(
    (element) =>
      element.tagName === 'script' &&
      blocking(element) &&
      (/(^|\/)prepaint\.js([?#]|$)/.test(attributeOf(element, 'src') ?? '') ||
        attributeOf(element, 'data-polymorph') === 'prepaint' ||
        element.childNodes.some((text) => 'value' in text && text.value.includes('pm-mode'))),
  )
  if (!prepaint) {
    warnings.push(
      'no script in <head> sets the mode before the first paint (prepaint.js), so a page a person set to dark paints light first',
    )
  }
  return warnings
}

/**
 * What a page wrote, as the same text whether or not it was prerendered: the
 * page outside its outermost elements, which prerendering leaves as it was,
 * and each element's tag, attributes by name and children as the page wrote
 * them (`writtenOf`).
 */
function written(html: string, elements: readonly Element[]): string {
  const parts: string[] = []
  let from = 0
  for (const element of elements) {
    const span = sourceSpan(element)
    const { written: page, authored } = writtenOf(element)
    const attributes = page.attributes
      .map(({ name, value }) => `${name}=${value}`)
      .sort()
      .join('\u0001')
    if (span !== null) {
      parts.push(html.slice(from, span.start))
      from = span.end
    }
    parts.push(`${page.tag}\u0001${attributes}\u0001${authored}`)
  }
  parts.push(html.slice(from))
  return parts.join('\u0000')
}

/** A hash of a text as a short word: 53 bits (cyrb53), in base 36. Not for secrets. */
function hash(text: string): string {
  let first = 0xdeadbeef
  let second = 0x41c6ce57
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)
    first = Math.imul(first ^ code, 2654435761)
    second = Math.imul(second ^ code, 1597334677)
  }
  first = Math.imul(first ^ (first >>> 16), 2246822507)
  first ^= Math.imul(second ^ (second >>> 13), 3266489909)
  second = Math.imul(second ^ (second >>> 16), 2246822507)
  second ^= Math.imul(first ^ (first >>> 13), 3266489909)
  return (4294967296 * (2097151 & second) + (first >>> 0)).toString(36)
}

/**
 * Writes each `poly-*` element's rendering into a page with no build. The
 * page is a whole document or a fragment; everything but the elements it
 * renders is returned as it was. An element that renders nothing before the
 * page runs it, or that renders in the browser alone, stays as the page wrote
 * it and renders as it does on any page. Prerendering a prerendered page
 * gives the same page.
 */
export async function prerender(html: string, options: PrerenderOptions = {}): Promise<string> {
  const report = options.report ?? (() => {})
  if (options.idPrefix !== undefined && !ID_PREFIX.test(options.idPrefix)) {
    throw new TypeError(
      `prerender: the idPrefix "${options.idPrefix}" is not one: it starts with a letter and holds only letters, digits, - and _`,
    )
  }
  const page = parsePage(html)
  const elements = outermost(page.root)
  const prefix = options.idPrefix ?? `poly-${hash(written(html, elements))}-`
  let out = ''
  let from = 0
  let rendered = 0
  for (const [index, element] of elements.entries()) {
    const tag = element.tagName
    const line = lineOf(element)
    const span = sourceSpan(element)
    const outcome = renderElement(element, `${prefix}${index}-`)
    for (const warning of outcome.kind === 'fault' ? [] : outcome.warnings) {
      report({ kind: 'warning', tag, line, message: warning })
    }
    if (outcome.kind === 'fault') {
      for (const message of outcome.faults) report({ kind: 'fault', tag, line, message })
      continue
    }
    if (outcome.kind === 'left') {
      report({ kind: 'left', tag, line, reason: outcome.reason })
      continue
    }
    if (span === null) {
      report({ kind: 'left', tag, line, reason: 'the parser gave no place in the page for it' })
      continue
    }
    out += html.slice(from, span.start) + outcome.html
    from = span.end
    rendered += 1
    report({ kind: 'prerendered', tag, line })
  }
  out += html.slice(from)
  if (page.document && rendered > 0) {
    for (const message of themeWarnings(page.root)) report({ kind: 'warning', message })
  }
  return out
}
