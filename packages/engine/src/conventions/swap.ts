'use client'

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
 * when the copy is removed. No width is animated. Button's label slot is a block, and its recipe
 * draws the copy over the face, out of the flow (`controls/button.module.css`).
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
 *
 * A copy is a new element, so a CSS animation in it, a spinner's turn, would start again from its
 * first frame. Each call keeps the time its value was first shown, and the copy's own animations
 * are started from that time, so a leaving spinner goes on turning from where it was.
 *
 * It is written small, because every Button carries it.
 */

/**
 * What a slot showed at the last call: the value, the cue, the face as drawn then (detached), the
 * copy's fade-out, whose target is the copy, the face's fade-in, and the document's time when the
 * value was first shown. A tuple, because a minifier shortens no property name.
 */
type Swap = [unknown, unknown[], Element, Animation?, Animation?, (CSSNumberish | null)?]

const swaps = new WeakMap<Element, Swap>()

const target = (animation?: Animation) => (animation?.effect as KeyframeEffect | undefined)?.target

export function swapContent(
  slot: Element | null | undefined,
  value: unknown,
  ...cue: unknown[]
): void {
  // A slot outside the document shows nothing, so it has no content to read and nothing to swap.
  if (!slot?.isConnected) return
  const [last, lastCue, drawn, leave, arrive, since] = swaps.get(slot) ?? []
  const copy = target(leave)
  let face = slot.firstElementChild
  // A face drawn again after the copy went in sits after it.
  if (face && face == copy) face = face.nextElementSibling
  if (face && getComputedStyle(face).display == 'contents') {
    face = face.firstElementChild
    if (face) (face as HTMLElement).style.gridArea = '1 / 1'
  }
  if (!face) return
  const swap: Swap = [
    value,
    cue,
    face.cloneNode(true) as Element,
    leave,
    arrive,
    drawn && Object.is(last, value) ? since : document.timeline?.currentTime,
  ]
  swaps.set(slot, swap)
  if (
    !drawn ||
    Object.is(last, value) ||
    (cue.length > 0 && cue.every((each, index) => Object.is(each, lastCue![index])))
  )
    return

  const styles = getComputedStyle(slot)
  const token = (name: string) => styles.getPropertyValue('--pm-motion-' + name).trim()
  // The theme writes every duration in milliseconds.
  const enter = parseFloat(token('duration-control')) || 0
  const exit = parseFloat(token('duration-control-exit')) || 0
  if (enter && copy?.isConnected && /running|paused/.test(leave!.playState)) {
    // The copy keeps leaving. A face the framework drew anew takes the fade-in where it was.
    if (arrive && target(arrive) != face) {
      const effect = arrive.effect as KeyframeEffect
      swap[4] = face.animate(effect.getKeyframes(), effect.getTiming())
      swap[4].currentTime = arrive.currentTime
      arrive.cancel()
    }
    return
  }

  const shown = getComputedStyle(face)
  const from = { opacity: shown.opacity, translate: shown.translate }
  arrive?.cancel()
  copy?.remove()
  if (!enter) return
  // `sm`, 4px, times the distance scale of the temperament whose control duration is nearest:
  // 0.75 at subtle (112ms), 1 at standard (140ms), 1.25 at expressive (189ms).
  const rise = matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 0
    : enter < 126
      ? 3
      : enter < 165
        ? 4
        : 5
  drawn.removeAttribute('id')
  drawn.querySelectorAll('[id]').forEach((each) => each.removeAttribute('id'))
  drawn.setAttribute('aria-hidden', 'true')
  drawn.setAttribute('inert', '')
  slot.append(drawn)
  // Read before the fade-out exists, so these are the copy's CSS animations alone.
  if (since != null)
    drawn.getAnimations({ subtree: true }).forEach((each) => (each.startTime = since))
  swap[3] = drawn.animate([from, { opacity: 0, translate: `0 ${-rise}px` }], {
    duration: exit,
    easing: token('easing-exit'),
    fill: 'forwards',
  })
  swap[3].onfinish = swap[3].oncancel = () => drawn.remove()
  // Held at its start while the copy runs the first half of its time.
  swap[4] = face.animate([{ offset: 0, opacity: 0, translate: `0 ${rise}px` }], {
    duration: enter,
    delay: exit / 2,
    easing: token('easing-enter'),
    fill: 'backwards',
  })
}
