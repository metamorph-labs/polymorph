import { animatedHeight, animateHeight, naturalHeight, releaseHeight } from '../motion/animate'
import { readMotionEnvironment } from '../motion/environment'
import { resolveBinding } from '../motion/patterns'

/** What is kept with each wrapper `followHeight` follows. */
interface Followed {
  /** The `when` of the last call. */
  when: unknown
  /** The wrapper's height as last drawn, or `undefined` while it has not been drawn. */
  drawn: number | undefined
  /**
   * The wrapper's natural height as last laid out: its height at rest, or the height a running
   * animation moves it to. `undefined` while it has not been drawn.
   */
  natural: number | undefined
  /** Whether a change of `when` waits for its content to change the wrapper's height. */
  armed: boolean
  /** The observer that reads content reaching the wrapper late, while a change waits. */
  late: MutationObserver | undefined
}

const followed = new WeakMap<HTMLElement, Followed>()

let observer: ResizeObserver | undefined

/** The wrapper's height as laid out now, an animation's included, or `NaN` when not rendered. */
const heightOf = (element: HTMLElement) => parseFloat(getComputedStyle(element).height)

/** Ends a wait for content. */
function stop(state: Followed): void {
  state.armed = false
  state.late?.disconnect()
  state.late = undefined
}

/**
 * One observer for every wrapper. It records the height each was drawn at after each layout,
 * and the natural height of each at rest. The layout it reports is the first after a change of
 * `when`, so it ends any wait for that change's content: content that has not reached the
 * wrapper by then lands at once. It writes nothing, so it never changes a size it observes.
 */
function drawnHeights(): ResizeObserver {
  observer ??= new ResizeObserver((entries) => {
    for (const entry of entries) {
      const element = entry.target as HTMLElement
      const state = followed.get(element)
      if (state === undefined) continue
      const height = heightOf(element)
      state.drawn = Number.isNaN(height) ? undefined : height
      if (animatedHeight(element) === null) state.natural = state.drawn
      if (state.armed) stop(state)
    }
  })
  return observer
}

/**
 * Moves the wrapper to its natural height after a change of `when`, once the change's content
 * has changed that height. Until it has, a `MutationObserver` over the wrapper reads each change
 * of its content until the next layout.
 */
function settle(element: HTMLElement, state: Followed): void {
  const to = naturalHeight(element)
  if (Number.isNaN(to) || state.natural === undefined || state.drawn === undefined) {
    stop(state)
    return
  }
  if (Math.abs(to - state.natural) < 0.5) {
    state.late ??= new MutationObserver(() => {
      if (state.armed) settle(element, state)
    })
    state.late.observe(element, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    })
    return
  }
  stop(state)
  const from = animatedHeight(element) ?? state.drawn
  state.natural = to
  const motion = resolveBinding('autoheight.resize', readMotionEnvironment(element))
  if (
    motion.kind !== 'collapse' ||
    motion.sizeDurationMs <= 0 ||
    Math.abs(to - from) < motion.snapBelowPx
  ) {
    releaseHeight(element)
    return
  }
  animateHeight(element, from, to, {
    duration: motion.sizeDurationMs / 1000,
    ease: motion.sizeEasing,
  })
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
 * height after the update is the wrapper's natural height. A change of fewer pixels than the
 * binding's `snapBelowPx` lands at once, and so does every change at the `none` temperament and
 * under reduced motion.
 *
 * The call is made after the framework has written its update and before the browser draws it.
 * When the content's height has not changed yet, the change waits for it until the next layout,
 * reading each change of the wrapper's content as it is made: a custom element's slotted children
 * reach the wrapper a microtask after the property that names the change. Content that reaches the
 * wrapper after that layout lands at once.
 *
 * The first call for a wrapper records `when` and moves nothing, and so does a change before the
 * wrapper has been drawn, so a first mount and a hydration never animate. Server markup carries
 * no height, so a page with no script shows the wrapper at its natural height.
 */
export function followHeight(element: Element | null | undefined, when: unknown): () => void {
  if (!(element instanceof HTMLElement) || typeof ResizeObserver === 'undefined') return () => {}
  let state = followed.get(element)
  if (state === undefined) {
    state = { when, drawn: undefined, natural: undefined, armed: false, late: undefined }
    followed.set(element, state)
  } else if (!Object.is(state.when, when)) {
    state.when = when
    state.armed = true
  }
  // Observed again on each call, so the observer reports the next layout even when no size
  // changes: that layout ends a wait.
  drawnHeights().observe(element)
  if (state.armed) settle(element, state)

  const held = state
  return () => {
    observer?.unobserve(element)
    stop(held)
  }
}
