/**
 * The run time of the `swap` pattern (`design/motion/motion.md`, pattern definitions): content
 * that changes in place in a control-sized slot. Button's label, CodeBlock's glyph and ToolCall's
 * status glyph call it in every framework, after each change of the value they show.
 *
 * The slot's recipe composes `swap` from the motion convention, one grid cell that every child
 * of the slot occupies. The face is the slot's first element child, the content the framework
 * draws. A face inside a host drawn as `display: contents`, as an Angular component's, is the
 * host's first element child, which this function places in the cell.
 *
 * The first call for a slot records its value and moves nothing, so a first draw, a page drawn
 * on a server and its hydration show no swap. Every call keeps a detached copy of the face as it
 * is drawn then, because by the next call the framework has drawn the new value. When the value
 * changes, that copy goes back at the end of the slot, `aria-hidden` and `inert`, and fades out
 * while the face fades in, so assistive technology reads only the new value. Both share the
 * cell, so the slot keeps the wider of the two while both show and takes the new width at once
 * when the copy is removed. No width is animated.
 *
 * With `cue` values, a change of the value swaps only when a cue changes in the same call:
 * Button's label swaps when `loading` changes with it (Save, Saving, Saved). Any other change
 * shows at once.
 *
 * The timing comes from the slot's motion tokens, so a `[data-motion]` scope applies. The copy
 * leaves over `controlExit` on the exit curve, and the face arrives over `control` on the enter
 * curve, starting when the copy has run half its time. Both rise by the `sm` distance at the
 * temperament the control duration names. Reduced motion keeps the fade and drops the rise, and
 * at `none` the durations are zero and the change shows at once. This file reads no motion data,
 * so a member that calls it does not ship the motion engine. The engine resolves the same
 * numbers for the `swap` bindings, and a test holds the two equal.
 *
 * A change while the copy is still leaving lets the copy finish and lets the face's fade-in go
 * on from where it is, now showing the newest value. A change after the copy has gone starts a
 * new copy from the face's opacity and offset on screen.
 */

interface Swap {
  value: unknown
  cue: readonly unknown[]
  /** The face as the last call found it, detached. */
  drawn: Node | undefined
  /** The copy's fade-out, whose target is the copy. */
  leaving: Animation | undefined
  /** The face's fade-in. */
  arriving: Animation | undefined
}

interface Timing {
  enter: number
  exit: number
  rise: number
  enterEasing: string
  exitEasing: string
}

const swaps = new WeakMap<Element, Swap>()

/** The element an animation runs on. */
const target = (animation: Animation | undefined) =>
  (animation?.effect as KeyframeEffect | null | undefined)?.target

export function swapContent(
  slot: Element | null | undefined,
  value: unknown,
  ...cue: unknown[]
): void {
  if (!slot) return
  const before = swaps.get(slot)
  const copy = target(before?.leaving)
  let face = slot.firstElementChild
  // A face drawn again after the copy went in sits after it.
  if (face !== null && face === copy) face = face.nextElementSibling
  if (face !== null && getComputedStyle(face).display === 'contents') {
    face = face.firstElementChild
    if (face !== null) (face as HTMLElement).style.gridArea = '1 / 1'
  }
  const swap: Swap = {
    value,
    cue,
    drawn: face?.cloneNode(true),
    leaving: before?.leaving,
    arriving: before?.arriving,
  }
  swaps.set(slot, swap)
  if (
    face === null ||
    before?.drawn === undefined ||
    Object.is(before.value, value) ||
    (cue.length > 0 && cue.every((each, index) => Object.is(each, before.cue[index])))
  )
    return

  const timing = timingOf(slot)
  const arriving = swap.arriving
  const state = swap.leaving?.playState
  if (timing !== undefined && copy?.isConnected && (state === 'running' || state === 'paused')) {
    // The copy keeps leaving. A face the framework drew anew takes the fade-in where it was.
    if (arriving !== undefined && target(arriving) !== face) {
      swap.arriving = arrive(face, timing)
      swap.arriving.currentTime = arriving.currentTime
      arriving.cancel()
    }
    return
  }

  const shown = getComputedStyle(face)
  const from = { opacity: shown.opacity, translate: shown.translate }
  arriving?.cancel()
  copy?.remove()
  if (timing === undefined) return
  const next = before.drawn as Element
  next.removeAttribute('id')
  next.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'))
  next.setAttribute('aria-hidden', 'true')
  next.setAttribute('inert', '')
  slot.append(next)
  const leave = next.animate([from, { opacity: 0, translate: `0 ${-timing.rise}px` }], {
    duration: timing.exit,
    easing: timing.exitEasing,
    fill: 'forwards',
  })
  leave.onfinish = leave.oncancel = () => next.remove()
  swap.leaving = leave
  swap.arriving = arrive(face, timing)
}

/** The face's fade-in, held at its start while the copy runs the first half of its time. */
function arrive(face: Element, timing: Timing): Animation {
  return face.animate([{ offset: 0, opacity: 0, translate: `0 ${timing.rise}px` }], {
    duration: timing.enter,
    delay: timing.exit / 2,
    easing: timing.enterEasing,
    fill: 'backwards',
  })
}

/**
 * The swap's timing from the slot's tokens, or `undefined` when it is instant. The rise is `sm`
 * (4px) times the distance scale of the temperament whose duration scale is nearest the control
 * duration's ratio to its standard 140ms: 0.75 at subtle (0.8), 1 at standard and 1.25 at
 * expressive (1.35).
 */
function timingOf(slot: Element): Timing | undefined {
  const styles = getComputedStyle(slot)
  const read = (name: string) => styles.getPropertyValue(`--pm-motion-${name}`).trim()
  const ms = (name: string) => {
    const raw = read(name)
    return Number.parseFloat(raw) * (raw.endsWith('ms') ? 1 : 1000) || 0
  }
  const enter = ms('duration-control')
  if (enter === 0 || typeof slot.animate !== 'function') return undefined
  const scale = enter / 140
  return {
    enter,
    exit: ms('duration-control-exit'),
    rise: matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : scale < 0.9
        ? 3
        : scale < 1.175
          ? 4
          : 5,
    enterEasing: read('easing-enter') || 'linear',
    exitEasing: read('easing-exit') || 'linear',
  }
}
