/**
 * How many of a Toolbar's items fit in its row (`design/components/toolbar.md`,
 * "Width"). Every framework's Toolbar draws by it.
 *
 * The row holds every item. An item that does not fit stays in the document,
 * out of the flow and unseen, so its width can be read again when the row
 * widens, and the member draws it in the row's "more" Menu instead. The items
 * are the row's children marked `data-toolbar-part="item"` or `"separator"`, in
 * reading order. The more control is an icon-only Button, which is square at
 * the control height, so its width is the row's own block size and is known
 * before the control is drawn.
 *
 * Lengths are read from the boxes the browser lays out, scaled back to the
 * row's own coordinates, so a row inside a surface that is scaling in (a
 * Dialog's panel as it opens) is measured as it rests.
 */

const ITEMS = ':scope > [data-toolbar-part="item"], :scope > [data-toolbar-part="separator"]'

/**
 * The error of adding lengths in floating point. Layout's own lengths are
 * exact, and the row wraps a box that is over by any amount onto a line it
 * cuts, so a fit is never rounded in the row's favour.
 */
const SLACK = 0.01

const px = (value: string | undefined): number => Number.parseFloat(value ?? '') || 0

/**
 * The number of leading items that fit: all of them when the whole row fits,
 * else as many as fit beside the more control. A separator never ends the row,
 * because it would divide the row from nothing.
 */
export function toolbarFit(root: HTMLElement): number {
  const items = Array.from(root.querySelectorAll<HTMLElement>(ITEMS))
  const style = root.ownerDocument.defaultView?.getComputedStyle(root)
  const box = root.getBoundingClientRect()
  // `offsetWidth` is rounded to a whole pixel, so it tells a transform from rounding only past one.
  const scale =
    root.offsetWidth > 0 && Math.abs(box.width - root.offsetWidth) >= 1
      ? box.width / root.offsetWidth
      : 1
  const gap = px(style?.columnGap) * scale
  const room = box.width - (px(style?.paddingInlineStart) + px(style?.paddingInlineEnd)) * scale
  const widths = items.map((item) => item.getBoundingClientRect().width)
  const whole = widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, items.length - 1)
  if (whole <= room + SLACK) return items.length

  const square = box.height - (px(style?.paddingBlockStart) + px(style?.paddingBlockEnd)) * scale
  let left = room - square - gap
  let count = 0
  for (const width of widths) {
    const need = width + (count > 0 ? gap : 0)
    if (need > left + SLACK) break
    left -= need
    count += 1
  }
  while (count > 0 && items[count - 1]?.dataset['toolbarPart'] === 'separator') count -= 1
  return count
}

/**
 * Reports `toolbarFit` now, and again whenever the row or one of its items
 * changes size: a narrower window, a font that loads, a label that changes.
 * The member watches again when its items change, because the items are read
 * once here. A report may repeat the count it gave before; the member keeps
 * what it was told. Returns the function that stops watching.
 */
export function watchToolbarFit(
  root: HTMLElement | null | undefined,
  report: (count: number) => void,
): () => void {
  const view = root?.ownerDocument.defaultView
  if (root === null || root === undefined || view === null || view === undefined) return () => {}
  const fit = () => report(toolbarFit(root))
  fit()
  if (typeof view.ResizeObserver !== 'function') return () => {}
  const sizes = new view.ResizeObserver(fit)
  sizes.observe(root)
  for (const item of Array.from(root.querySelectorAll<HTMLElement>(ITEMS))) sizes.observe(item)
  return () => sizes.disconnect()
}
