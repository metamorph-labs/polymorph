import { ownersOf } from './layout'
import { FIT_MOST, type FrameFit, type FrameRect } from './protocol'

/**
 * The text of a drawn screen that does not fit where it is drawn, measured in the frame while a
 * view makes its text larger or its words longer.
 *
 * It measures what those views break, as the layout measure of `@polymorph/engine/testing` does
 * for a whole screen, and no more, so it is quick enough to run each time the drawing moves and
 * moves no focus:
 *
 * - `cut`: text its own box or a box around it cuts, where nothing scrolls to it and no ellipsis
 *   says so;
 * - `spills`: text drawn past the box that holds it;
 * - `broken`: a word broken across lines, because its box is too narrow for it;
 * - `sideways`: a page that scrolls sideways;
 * - `shortened`: text an ellipsis shortens, which its member does by design and is not a fault,
 *   but which hides words a person may need.
 *
 * Each names the nearest element with a lasting id, so Studio names it as its layers do.
 */

/** How far, in pixels, text may pass its box before it is measured as passing it. */
const SLACK = 2

const CLIPS = new Set(['hidden', 'clip'])
const SCROLLS = new Set(['auto', 'scroll'])

/** Elements whose text is not measured: what a person types, and what is not drawn. */
const UNMEASURED = 'input, textarea, select, script, style, noscript, svg, template'

/** The text nodes an element holds as its own children, with letters or digits in them. */
function ownText(element: Element): Text[] {
  const texts: Text[] = []
  for (const child of element.childNodes) {
    if (child instanceof Text && /[\p{L}\p{N}]/u.test(child.data)) texts.push(child)
  }
  return texts
}

/** The box the text nodes are drawn in, or `null` when they draw nothing. */
function textBox(texts: readonly Text[]): DOMRect | null {
  let box: DOMRect | null = null
  for (const text of texts) {
    const range = document.createRange()
    range.selectNodeContents(text)
    const rect = range.getBoundingClientRect()
    if (rect.width === 0 && rect.height === 0) continue
    box =
      box === null
        ? rect
        : DOMRect.fromRect({
            x: Math.min(box.left, rect.left),
            y: Math.min(box.top, rect.top),
            width: Math.max(box.right, rect.right) - Math.min(box.left, rect.left),
            height: Math.max(box.bottom, rect.bottom) - Math.min(box.top, rect.top),
          })
  }
  return box
}

/**
 * Whether an element is drawn for assistive technology only: a box of a pixel or less whose paint
 * is clipped (`conventions/a11y.module.css`). Its text is cut on purpose.
 */
function forScreenReaders(element: Element): boolean {
  const box = element.getBoundingClientRect()
  return box.width <= 1 || box.height <= 1
}

/**
 * Whether a word of the text breaks across lines. A text on one line breaks no word, so only a text
 * on two lines or more is read word by word, with the words the page's language divides it into:
 * Thai has no spaces, and its words are found from a dictionary, as the browser finds where a line
 * may break. A word that the page hyphenates is not counted.
 */
function breaksWord(texts: readonly Text[], style: CSSStyleDeclaration, words: Intl.Segmenter) {
  if (style.hyphens === 'auto' || style.whiteSpace === 'nowrap') return false
  // Boxes whose tops are less than half the font size apart are on one line.
  const near = (Number.parseFloat(style.fontSize) || 16) / 2
  const lines = (rects: DOMRectList) => {
    const tops: number[] = []
    for (const rect of rects) {
      if (rect.width === 0) continue
      if (!tops.some((top) => Math.abs(top - rect.top) < near)) tops.push(rect.top)
    }
    return tops.length
  }
  const range = document.createRange()
  for (const text of texts) {
    range.selectNodeContents(text)
    if (lines(range.getClientRects()) < 2) continue
    for (const word of words.segment(text.data)) {
      if (word.isWordLike !== true || word.segment.length < 2) continue
      range.setStart(text, word.index)
      range.setEnd(text, word.index + word.segment.length)
      if (lines(range.getClientRects()) > 1) return true
    }
  }
  return false
}

/** Whether an element shortens its text on purpose: with an ellipsis, or to a number of lines. */
function shortens(style: CSSStyleDeclaration): boolean {
  const clamp = style.getPropertyValue('-webkit-line-clamp')
  return style.textOverflow === 'ellipsis' || (clamp !== '' && clamp !== 'none')
}

/** The box an element shows its content in: inside its borders. */
function innerBox(element: Element): DOMRect {
  const box = element.getBoundingClientRect()
  const style = getComputedStyle(element)
  const left = Number.parseFloat(style.borderLeftWidth) || 0
  const top = Number.parseFloat(style.borderTopWidth) || 0
  return DOMRect.fromRect({
    x: box.left + left,
    y: box.top + top,
    width: element.clientWidth,
    height: element.clientHeight,
  })
}

/** How far a box reaches past another, on the axes `axes` names, in pixels. */
function past(inner: DOMRect, outer: DOMRect, axes: { x: boolean; y: boolean }): number {
  const x = axes.x ? Math.max(outer.left - inner.left, inner.right - outer.right) : 0
  const y = axes.y ? Math.max(outer.top - inner.top, inner.bottom - outer.bottom) : 0
  return Math.max(x, y, 0)
}

/** The box around `element` that cuts `text`, where nothing between them scrolls, if any. */
function cutBy(element: Element, text: DOMRect): Element | null {
  for (let around = element.parentElement; around !== null; around = around.parentElement) {
    if (around === document.body || around === document.documentElement) return null
    const style = getComputedStyle(around)
    if (SCROLLS.has(style.overflowX) || SCROLLS.has(style.overflowY)) return null
    const axes = { x: CLIPS.has(style.overflowX), y: CLIPS.has(style.overflowY) }
    if ((axes.x || axes.y) && past(text, innerBox(around), axes) > SLACK) {
      return forScreenReaders(around) ? null : around
    }
  }
  return null
}

/** A rectangle of the viewport in the page's pixels, rounded to hundredths. */
function onPage(rect: DOMRect): FrameRect {
  const round = (value: number) => Math.round(value * 100) / 100
  return {
    x: round(rect.left + window.scrollX),
    y: round(rect.top + window.scrollY),
    width: round(rect.width),
    height: round(rect.height),
  }
}

/** The lasting id of the nearest element with one that holds `node`. */
function ownerOf(node: Element, owners: ReadonlyMap<Element | Text, string>): string | undefined {
  for (let at: Element | null = node; at !== null; at = at.parentElement) {
    const id = owners.get(at)
    if (id !== undefined) return id
  }
  return undefined
}

const said = (texts: readonly Text[]) => {
  const words = texts
    .map((text) => text.data)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
  return words.length > 80 ? `${words.slice(0, 79)}…` : words
}

/**
 * The text that does not fit, in the page `root` draws and in what its members draw outside it,
 * such as an open menu: each text at most once, the faults first and what is shortened after, at
 * most `FIT_MOST` of them.
 */
export function measureFit(root: Element): FrameFit[] {
  const owners = ownersOf(root)
  const faults: FrameFit[] = []
  const shortened: FrameFit[] = []
  const page = document.scrollingElement ?? document.documentElement
  const words = new Intl.Segmenter(document.documentElement.lang || undefined, {
    granularity: 'word',
  })
  if (page.scrollWidth > page.clientWidth + 1) {
    faults.push({
      kind: 'sideways',
      text: '',
      rect: { x: 0, y: 0, width: page.scrollWidth, height: page.clientHeight },
    })
  }
  for (const element of document.body.querySelectorAll('*')) {
    if (faults.length + shortened.length >= FIT_MOST * 2) break
    if (element.closest(UNMEASURED) !== null) continue
    const texts = ownText(element)
    if (texts.length === 0) continue
    const style = getComputedStyle(element)
    if (style.visibility !== 'visible' || element.getClientRects().length === 0) continue
    if (forScreenReaders(element)) continue
    const drawn = textBox(texts)
    if (drawn === null) continue
    const fit = (kind: FrameFit['kind']): FrameFit => {
      const id = ownerOf(element, owners)
      return {
        kind,
        text: said(texts),
        rect: onPage(drawn),
        ...(id === undefined ? {} : { element: id }),
      }
    }
    if (style.display !== 'inline') {
      const axes = { x: CLIPS.has(style.overflowX), y: CLIPS.has(style.overflowY) }
      const cutX = axes.x && element.scrollWidth > element.clientWidth + 1
      const cutY = axes.y && element.scrollHeight > element.clientHeight + 1
      if (cutX || cutY) {
        if (shortens(style)) shortened.push(fit('shortened'))
        else faults.push(fit('cut'))
        continue
      }
      // Text drawn past a box that neither cuts it nor scrolls to it. A line's glyphs may reach
      // a little above and below its line, so only half a line or more past the box is measured.
      const box = element.getBoundingClientRect()
      const half = (Number.parseFloat(style.fontSize) || 16) / 2
      const overX =
        !axes.x && !SCROLLS.has(style.overflowX) && past(drawn, box, { x: true, y: false }) > SLACK
      const overY =
        !axes.y && !SCROLLS.has(style.overflowY) && past(drawn, box, { x: false, y: true }) > half
      if (overX || overY) {
        faults.push(fit('spills'))
        continue
      }
    }
    if (cutBy(element, drawn) !== null) faults.push(fit('cut'))
    else if (breaksWord(texts, style, words)) faults.push(fit('broken'))
  }
  return [...faults, ...shortened].slice(0, FIT_MOST)
}
