'use client'

import { animateProperty } from '../motion/animate'
import { readMotionEnvironment } from '../motion/environment'
import { resolveBinding } from '../motion/patterns'
import type { BindingName } from '../motion/values'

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

/**
 * Moves an always-present mark to each new place on the spring its binding names, for a mark
 * whose place the stylesheet or a machine sets: Switch's thumb, which the recipe places by the
 * member's state, and the Tabs rule of a renderer whose machine places it under the current tab.
 * React's Tabs moves its rule with `MotionIndicator` on the same spring.
 *
 * Each change of the mark's `style`, `class` or `data-state` is read once the document has it.
 * When the mark's place or size has changed, the mark starts where it was on screen and springs
 * to its new place on `translate` and `scale` through the motion engine, so an interrupted move
 * passes its velocity to the next one. The recipe draws the mark at its new place with no
 * transition of its own, and scales it from its physical top-left corner.
 *
 * The place is read in the mark's offset parent, with the parent's scroll added back, so a
 * scroll or a move of the page is not a change of place. A resize of the parent records the new
 * place without a move. The first place is recorded without a move, so nothing moves on first
 * draw. At the `none` temperament and under reduced motion the spring is instant and the mark
 * jumps.
 *
 * Returns the function that stops following.
 */
export function followPlace(mark: Element | null | undefined, binding: BindingName): () => void {
  if (!(mark instanceof HTMLElement) || typeof MutationObserver === 'undefined') return () => {}
  const frame = mark.offsetParent instanceof HTMLElement ? mark.offsetParent : mark.parentElement
  if (frame === null) return () => {}

  let place = placeOf(mark, frame)
  const follow = () => {
    const next = placeOf(mark, frame)
    const previous = place
    place = next
    if (previous === null || next === null || samePlace(previous, next)) return
    const resolved = resolveBinding(binding, readMotionEnvironment(mark))
    if (resolved.kind !== 'spring') return
    // Where the mark is on screen now: its old place, as a move still running had left it.
    const styles = getComputedStyle(mark)
    const [movedX = 0, movedY = 0] = numbers(styles.translate)
    const [scaledX = 1, scaledY = scaledX] = numbers(styles.scale)
    const x = previous.x + movedX - next.x
    const y = previous.y + movedY - next.y
    const scaleX = next.width === 0 ? 1 : (previous.width * scaledX) / next.width
    const scaleY = next.height === 0 ? 1 : (previous.height * scaledY) / next.height
    void animateProperty(mark, 'translate', '0px 0px', resolved.transition, `${x}px ${y}px`)
    void animateProperty(mark, 'scale', '1 1', resolved.transition, `${scaleX} ${scaleY}`)
  }

  const mutation = new MutationObserver(follow)
  mutation.observe(mark, { attributes: true, attributeFilter: ['style', 'class', 'data-state'] })
  const resize =
    typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(() => {
          place = placeOf(mark, frame)
        })
  resize?.observe(frame)
  return () => {
    mutation.disconnect()
    resize?.disconnect()
  }
}

interface Place {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Where the stylesheet places `mark` in `frame`: its box, less the `translate` and `scale` a
 * move is drawing it with, plus the frame's scroll. Null while the mark is not drawn.
 */
function placeOf(mark: HTMLElement, frame: HTMLElement): Place | null {
  const box = mark.getBoundingClientRect()
  if (box.width === 0 && box.height === 0) return null
  const origin = frame.getBoundingClientRect()
  const styles = getComputedStyle(mark)
  const [movedX = 0, movedY = 0] = numbers(styles.translate)
  const [scaledX = 1, scaledY = scaledX] = numbers(styles.scale)
  return {
    x: box.left - origin.left + frame.scrollLeft - movedX,
    y: box.top - origin.top + frame.scrollTop - movedY,
    width: scaledX === 0 ? box.width : box.width / scaledX,
    height: scaledY === 0 ? box.height : box.height / scaledY,
  }
}

const samePlace = (a: Place, b: Place) =>
  Math.abs(a.x - b.x) < 0.5 &&
  Math.abs(a.y - b.y) < 0.5 &&
  Math.abs(a.width - b.width) < 0.5 &&
  Math.abs(a.height - b.height) < 0.5
