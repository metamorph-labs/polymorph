import { animatedHeight, animateHeight, releaseHeight } from '../motion/animate'
import { readMotionEnvironment } from '../motion/environment'
import { resolveBinding } from '../motion/patterns'

/** What is kept with each wrapper `followHeight` follows. */
interface Followed {
  /** The `when` of the last call. */
  when: unknown
  /** The wrapper's height as last drawn, or `undefined` while it has not been drawn. */
  drawn: number | undefined
  /** Whether a change of `when` waits for its height change to reach the document. */
  armed: boolean
  /** The animation frame callback that reads a late height change, while one is requested. */
  frame: number
}

const followed = new WeakMap<HTMLElement, Followed>()

let observer: ResizeObserver | undefined

/** One observer for every wrapper, which records the height each was drawn at. */
function drawnHeights(): ResizeObserver {
  observer ??= new ResizeObserver((entries) => {
    for (const entry of entries) {
      const state = followed.get(entry.target as HTMLElement)
      if (state === undefined) continue
      // A wrapper that is not rendered (inside `display: none`) was not drawn at any height.
      state.drawn =
        entry.target.getClientRects().length === 0 ? undefined : entry.contentRect.height
    }
  })
  return observer
}

/** The wrapper's height as laid out now, or `NaN` when it is not rendered. */
const heightOf = (element: HTMLElement) => parseFloat(getComputedStyle(element).height)

/**
 * Moves the wrapper to its natural height if a change of `when` is waiting for it. Returns
 * whether the change is still waiting, because the content's height has not changed yet.
 */
function settle(element: HTMLElement, state: Followed): boolean {
  if (!state.armed) return false
  const motion = resolveBinding('autoheight.resize', readMotionEnvironment(element))
  if (motion.kind !== 'collapse') return false
  const from = animatedHeight(element) ?? state.drawn
  releaseHeight(element)
  const to = heightOf(element)
  if (from === undefined || Number.isNaN(to)) {
    state.armed = false
    return false
  }
  // No change yet, or one too small to move: the wrapper is at its natural height already, and
  // the change stays armed until the frame is drawn, in case the content lands later.
  if (Math.abs(to - from) < motion.snapBelowPx) return true
  state.armed = false
  if (motion.sizeDurationMs > 0) {
    animateHeight(element, from, to, {
      duration: motion.sizeDurationMs / 1000,
      ease: motion.sizeEasing,
    })
  }
  return false
}

/**
 * Eases a wrapper from the height it was drawn at to its new natural height, after an update in
 * which `when` changed: AutoHeight's `autoheight.resize` (`design/components/auto-height.md`).
 * Every framework's member calls it once on mount and again after each update in which `when`
 * changed, and calls the function it returns before the next call and when it unmounts.
 *
 * `when` is the reason the product names. It is compared with the value of the call before with
 * `Object.is`, and only a change of it moves the height. Any other change of the content's height
 * (a window resize, a font loading, streaming text, a child's own collapse) is never animated:
 * the wrapper's height is `auto` at rest, so such a change lands at once.
 *
 * Two heights are read. The height before the update is the one last drawn, which a
 * `ResizeObserver` records after each layout, because by the time a framework calls this the
 * document already holds the new content. While an animation runs, the height drawn now is read
 * instead, so a second change continues from where the wrapper is and never restarts (law 1). The
 * height after the update is the wrapper's natural height, read once any running animation is
 * ended. A change of fewer pixels than the binding's `snapBelowPx` lands at once, and so does
 * every change at the `none` temperament and under reduced motion.
 *
 * The call reads both after the framework has written its update and before the browser draws
 * it. When the content's height has not changed yet, the change waits for the next animation
 * frame callback, which runs before that frame is drawn: a custom element's slotted children
 * reach the document a microtask after the property that names the change. A change that has not
 * reached the document by then lands at once.
 *
 * The first call for a wrapper records `when` and moves nothing, and so does a change before the
 * wrapper has been drawn, so a first mount and a hydration never animate. Server markup carries
 * no height, so a page with no script shows the wrapper at its natural height.
 */
export function followHeight(element: Element | null | undefined, when: unknown): () => void {
  if (!(element instanceof HTMLElement) || typeof ResizeObserver === 'undefined') return () => {}
  let state = followed.get(element)
  if (state === undefined) {
    state = { when, drawn: undefined, armed: false, frame: 0 }
    followed.set(element, state)
  } else if (!Object.is(state.when, when)) {
    state.when = when
    state.armed = true
  }
  drawnHeights().observe(element)

  const held = state
  if (settle(element, held) && held.frame === 0) {
    held.frame = requestAnimationFrame(() => {
      held.frame = 0
      settle(element, held)
      held.armed = false
    })
  }

  return () => {
    observer?.unobserve(element)
    if (held.frame !== 0) {
      cancelAnimationFrame(held.frame)
      held.frame = 0
    }
  }
}
