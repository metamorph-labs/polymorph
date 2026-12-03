'use client'

/**
 * Slides an always-present indicator from the item it marked to the item it marks now.
 * SegmentedControl's chip calls it in every framework, after each change of its value.
 *
 * The stylesheet places the indicator over its item, so the first paint, a page drawn on a
 * server and a page with motion off all show it in its place without this function. This
 * function only adds the travel: it remembers the item each indicator marked, and when the item
 * changes it starts the indicator at its old place and lets the indicator's own CSS transition
 * carry it to the new one (first, last, invert, play). The first call for an indicator records
 * its item and moves nothing, so nothing slides on first draw.
 *
 * The recipe owns the timing. Its transition of `translate` and `scale` reads the motion tokens,
 * which are zero at the `none` temperament, and its reduced-motion rule removes the transition,
 * so in both the indicator jumps. Nothing here reads a duration.
 *
 * A change during a slide starts from where the indicator is on screen, because its in-flight
 * offset is read and carried into the new start. The boxes are measured in the viewport's
 * physical axis, which serves both writing directions, so the recipe scales the indicator from
 * its physical left edge.
 */
const marked = new WeakMap<Element, Element>()

export function slideIndicator(
  indicator: Element | null | undefined,
  item: Element | null | undefined,
): void {
  if (!(indicator instanceof HTMLElement) || !(item instanceof HTMLElement)) return
  const before = marked.get(indicator)
  marked.set(indicator, item)
  if (before === undefined || before === item || !before.isConnected) return

  const from = before.getBoundingClientRect()
  const to = item.getBoundingClientRect()
  const width = indicator.offsetWidth
  if (width === 0 || to.width === 0) return

  // The indicator's inset inside its item, the same on every item.
  const inset = (to.width - width) / 2
  // Where a slide still running had taken the indicator, relative to its old place.
  const styles = getComputedStyle(indicator)
  const [moved = 0] = numbers(styles.translate)
  const [stretched = 1] = numbers(styles.scale)
  const x = from.left - to.left + moved
  const scale = ((from.width - 2 * inset) * stretched) / width
  if (Math.abs(x) < 0.5 && Math.abs(scale - 1) < 0.005) return

  // Start at the old place with the transition held, then release it toward the resting place.
  indicator.style.transition = 'none'
  indicator.style.translate = `${x}px 0`
  indicator.style.scale = `${scale} 1`
  void indicator.offsetWidth
  indicator.style.removeProperty('transition')
  indicator.style.removeProperty('translate')
  indicator.style.removeProperty('scale')
}

/** The numbers in a computed `translate` or `scale`, which reads `none` at rest. */
function numbers(value: string): number[] {
  return value === 'none' ? [] : value.split(/\s+/).map((part) => Number.parseFloat(part) || 0)
}
