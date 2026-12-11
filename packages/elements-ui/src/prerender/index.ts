import {
  attributeOf,
  descendants,
  isElement,
  isPoly,
  lineOf,
  parsePage,
  sourceSpan,
  startTag,
  type Element,
  type Node,
  type Page,
} from './html'
import { renderElement, writtenOf } from './render'
import type { PrerenderOptions } from './types'

/**
 * `polymorph prerender` on a server: a page with no build, with each
 * `poly-*` element's member rendered into it, so the page reads, at its final
 * layout, before `polymorph.js` runs (`render.ts`). It is built into one
 * module with every member, Solid's server build and the HTML parser
 * (`vite.build.config.ts`, `--mode prerender`), which the CLI and the tools
 * package load.
 */

export type { PrerenderEntry, PrerenderOptions } from './types'

/** What an id prefix may hold, so an id stays one word in `for` and in an `aria-labelledby` list. */
const ID_PREFIX = /^[A-Za-z][\w-]*$/

/**
 * Each tag's stylesheets, in the order they apply, as paths in the directory
 * of the no-build files: `sheets.json` of the build the prerenderer is built
 * with (`vite.build.config.ts`, `chunkSheets`).
 */
declare const __PM_SHEETS__: Readonly<Record<string, readonly string[]>>

/** The stylesheet a page links for the base layer and the elements' rules, whose members' stylesheets load with their code. */
const BASE_SHEET = /(^|\/)polymorph-base\.css([?#]|$)/

/** The stylesheet a page links for the base layer and every member's recipe. */
const WHOLE_SHEET = /(^|\/)polymorph\.css([?#]|$)/

/** The attribute and value that mark a stylesheet link the prerenderer wrote, so a second run replaces it. */
const MARK = { name: 'data-polymorph', value: 'sheet' } as const

/** A change to the page's text: `text` in place of the source from `start` to `end`. */
interface Edit {
  readonly start: number
  readonly end: number
  readonly text: string
}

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

const hrefOf = (link: Element): string => attributeOf(link, 'href') ?? ''

const marked = (link: Element): boolean => attributeOf(link, MARK.name) === MARK.value

/** The elements in a document's `<head>`, or none in a fragment or a document without one. */
function headOf(root: Page['root']): Element[] {
  const head = [...descendants(root)].find((element) => element.tagName === 'head')
  return head === undefined ? [] : [...descendants(head)]
}

/** Where the whitespace before `offset` starts. */
function whitespaceBefore(html: string, offset: number): number {
  let start = offset
  while (start > 0 && /\s/.test(html[start - 1] as string)) start -= 1
  return start
}

/**
 * The stylesheets the members `tags` names need, each tag's in the order they
 * apply and each once, where it first appears. A tag's list puts a stylesheet
 * after those of the chunks its chunk imports, so the joined list does too.
 */
function sheetsOf(tags: readonly string[]): string[] {
  const sheets: string[] = []
  for (const tag of new Set(tags)) {
    for (const sheet of __PM_SHEETS__[tag] ?? []) if (!sheets.includes(sheet)) sheets.push(sheet)
  }
  return sheets
}

/**
 * The links the prerenderer wrote in a document's `<head>` before, each with
 * the whitespace before it, which it wrote with the link: what a second run
 * removes before it links again.
 */
function markedLinks(html: string, head: readonly Element[]): Edit[] {
  return head
    .filter((element) => stylesheet(element) && marked(element))
    .flatMap((link) => {
      const span = sourceSpan(link)
      return span === null
        ? []
        : [{ start: whitespaceBefore(html, span.start), end: span.end, text: '' }]
    })
}

/**
 * The stylesheet links of a document whose `<head>` links `polymorph-base.css`:
 * one after it for each stylesheet its prerendered members need, in the order
 * they apply, each at an address beside the base link's own, with the
 * whitespace that comes before the base link, and marked. A document that
 * links `polymorph.css` has every recipe and gets none.
 */
function sheetLinks(html: string, head: readonly Element[], sheets: readonly string[]): Edit[] {
  const links = head.filter((element) => stylesheet(element) && !marked(element))
  if (sheets.length === 0 || links.some((link) => WHOLE_SHEET.test(hrefOf(link)))) return []
  const base = links.find((link) => BASE_SHEET.test(hrefOf(link)))
  const span = base === undefined ? null : sourceSpan(base)
  if (base === undefined || span === null) return []
  const before = html.slice(whitespaceBefore(html, span.start), span.start)
  const directory = hrefOf(base)
    .replace(/[?#].*$/, '')
    .replace(/polymorph-base\.css$/, '')
  const text = sheets
    .map(
      (sheet) =>
        before +
        startTag('link', [
          { name: 'rel', value: 'stylesheet' },
          { name: 'href', value: `${directory}${sheet}` },
          MARK,
        ]),
    )
    .join('')
  return [{ start: span.end, end: span.end, text }]
}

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
 * first frame: `polymorph-base.css` (whose members' stylesheets the
 * prerenderer links) or `polymorph.css`, and a theme sheet, linked in
 * `<head>`, and the script that sets the mode a person chose (`prepaint.js`,
 * or its text inline) run in `<head>` before the first paint.
 */
function themeWarnings(inHead: readonly Element[]): string[] {
  const links = inHead.filter((element) => stylesheet(element) && !marked(element)).map(hrefOf)
  const warnings: string[] = []
  if (!links.some((href) => WHOLE_SHEET.test(href) || BASE_SHEET.test(href))) {
    warnings.push(
      'the page links neither polymorph-base.css nor polymorph.css in <head>, so its prerendered members paint unstyled',
    )
  }
  const themed =
    links.some(
      (href) => /\.css([?#]|$)/.test(href) && !WHOLE_SHEET.test(href) && !BASE_SHEET.test(href),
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
 * page outside its outermost elements, which prerendering leaves as it was
 * but for the stylesheet links it wrote (`dropped`), and each element's tag,
 * attributes by name and children as the page wrote them (`writtenOf`).
 */
function written(html: string, elements: readonly Element[], dropped: readonly Edit[]): string {
  const outside = (start: number, end: number): string => {
    let text = ''
    let at = start
    for (const range of dropped) {
      if (range.end <= at || range.start >= end) continue
      text += html.slice(at, Math.max(at, range.start))
      at = Math.min(end, range.end)
    }
    return text + html.slice(at, end)
  }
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
      parts.push(outside(from, span.start))
      from = span.end
    }
    parts.push(`${page.tag}\u0001${attributes}\u0001${authored}`)
  }
  parts.push(outside(from, html.length))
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
 * renders, and the stylesheet links it writes, is returned as it was. An
 * element that renders nothing before the page runs it, or that renders in
 * the browser alone, stays as the page wrote it and renders as it does on any
 * page. Prerendering a prerendered page gives the same page.
 *
 * A document whose `<head>` links `polymorph-base.css` gets a link after it
 * for each stylesheet its prerendered members need (`sheetLinks`), so they
 * paint with their recipes before `polymorph.js` runs; the links a run wrote
 * before are removed first. A fragment's report names the stylesheets
 * instead (`kind: 'sheets'`), for the page that holds it to link.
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
  const head = page.document ? headOf(page.root) : []
  const earlier = markedLinks(html, head)
  const prefix = options.idPrefix ?? `poly-${hash(written(html, elements, earlier))}-`
  const edits: Edit[] = [...earlier]
  const tags: string[] = []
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
    edits.push({ start: span.start, end: span.end, text: outcome.html })
    tags.push(...outcome.tags)
    rendered += 1
    report({ kind: 'prerendered', tag, line })
  }
  const sheets = sheetsOf(tags)
  if (page.document) {
    edits.push(...sheetLinks(html, head, sheets))
    if (rendered > 0)
      for (const message of themeWarnings(head)) report({ kind: 'warning', message })
  } else if (sheets.length > 0) {
    report({ kind: 'sheets', sheets })
  }
  // An insertion goes before a removal that starts where it does: a link after the base link
  // comes before the links a run wrote there before, which are removed.
  edits.sort((a, b) => a.start - b.start || a.end - b.end)
  let out = ''
  let from = 0
  for (const edit of edits) {
    out += html.slice(from, edit.start) + edit.text
    from = edit.end
  }
  return out + html.slice(from)
}
