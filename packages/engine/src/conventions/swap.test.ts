import { DATA_ATTRS, MOTION_TEMPERAMENTS } from '@polymorph/theme'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { readMotionEnvironment } from '../motion/environment'
import { resolveBinding } from '../motion/patterns'
import { installTestTheme } from '../testing'
import { swapContent } from './swap'

/**
 * The `swap` pattern's run time (`design/motion/motion.md`, pattern definitions). These tests
 * run it on plain slots with a class that does what the motion convention's `swap` does: one
 * grid cell that every child of the slot shares. Button, CodeBlock and ToolCall run it with the
 * recipe in their own tests, and CodeBlock's law runs it in every web renderer.
 *
 * Each test seeks the animations the swap starts instead of waiting for them, so what it reads
 * does not depend on the machine's load.
 */

const STYLE = `
  .slot { display: inline-grid; font: 16px/20px sans-serif; white-space: nowrap }
  .slot > * { grid-area: 1 / 1 }
  .host { display: contents }
  .turn { display: inline-block; animation: turn 1000ms linear infinite }
  @keyframes turn { to { rotate: 1turn } }
`

beforeAll(() => {
  installTestTheme()
  const style = document.createElement('style')
  style.textContent = STYLE
  document.head.append(style)
})

afterEach(() => {
  document.documentElement.removeAttribute(DATA_ATTRS.motion)
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/** A slot whose face says `text`, with its first call made, as a member's mount makes it. */
function slotSaying(text: string, ...cue: unknown[]) {
  const slot = document.createElement('span')
  slot.className = 'slot'
  const face = document.createElement('span')
  face.id = 'face'
  face.textContent = text
  slot.append(face)
  document.body.append(slot)
  swapContent(slot, text, ...cue)
  return { slot, face }
}

/** Draws `text` in the face, as a framework does, then makes the call its effect makes. */
function change(slot: HTMLElement, face: HTMLElement, text: string, ...cue: unknown[]) {
  face.textContent = text
  swapContent(slot, text, ...cue)
}

/** The copy that is leaving the slot, if any. */
const leaving = (slot: HTMLElement) =>
  [...slot.children].find((child) => child.getAttribute('aria-hidden') === 'true') ?? null

/** The one animation running on an element. */
function only(element: Element): Animation {
  const running = element.getAnimations()
  expect(running).toHaveLength(1)
  return running[0] as Animation
}

const timing = (animation: Animation) => animation.effect?.getTiming() ?? {}
const keyframes = (animation: Animation) =>
  (animation.effect as KeyframeEffect).getKeyframes() as (Keyframe & { translate?: string })[]

/** The vertical offset in pixels of a `translate` keyframe (`0 -4px`). */
const rise = (translate: string | undefined) =>
  Number.parseFloat(translate?.trim().split(/\s+/)[1] ?? '0')

/** Holds every animation of the slot at `ms` from the swap's start. */
function seek(slot: HTMLElement, ms: number) {
  for (const animation of slot.getAnimations({ subtree: true })) {
    animation.pause()
    animation.currentTime = ms
  }
}

const opacity = (element: Element) => Number(getComputedStyle(element).opacity)

describe('a change of the value', () => {
  it('moves nothing on the first call', () => {
    const { slot } = slotSaying('Save')
    expect(slot.children).toHaveLength(1)
    expect(slot.getAnimations({ subtree: true })).toHaveLength(0)
  })

  it('shows the old content leaving while the new arrives, the old hidden from assistive technology', () => {
    const { slot, face } = slotSaying('Save')
    change(slot, face, 'Saving')

    const copy = leaving(slot)
    expect(copy?.textContent).toBe('Save')
    expect(copy?.hasAttribute('inert')).toBe(true)
    expect(copy?.hasAttribute('id')).toBe(false)
    // The face stays first, the content the framework draws.
    expect(slot.firstElementChild).toBe(face)
    expect(face.getAttribute('aria-hidden')).toBeNull()

    // Past half of the copy's time, both show: the overlap.
    const exit = Number(timing(only(copy as Element)).duration)
    seek(slot, exit * 0.75)
    expect(opacity(copy as Element)).toBeGreaterThan(0)
    expect(opacity(copy as Element)).toBeLessThan(1)
    expect(opacity(face)).toBeGreaterThan(0)
    expect(opacity(face)).toBeLessThan(1)
    // Before it, the new content waits, unseen.
    seek(slot, exit * 0.25)
    expect(opacity(face)).toBe(0)
  })

  it('removes the copy once it has left, and the face comes to rest', async () => {
    const { slot, face } = slotSaying('Save')
    change(slot, face, 'Saving')
    for (const animation of slot.getAnimations({ subtree: true })) animation.finish()
    await vi.waitFor(() => expect(slot.children).toHaveLength(1))
    expect(slot.firstElementChild).toBe(face)
    expect(opacity(face)).toBe(1)
    expect(getComputedStyle(face).translate).toBe('none')
  })

  it('holds the wider width while both show, and takes the new width at once', async () => {
    // A slot that has only ever said the shorter words, for its width.
    const reference = document.createElement('span')
    reference.className = 'slot'
    reference.append(Object.assign(document.createElement('span'), { textContent: 'Saved' }))
    document.body.append(reference)
    const narrow = reference.getBoundingClientRect().width

    const { slot, face } = slotSaying('Saving the changes')
    const wide = slot.getBoundingClientRect().width
    expect(narrow).toBeLessThan(wide)
    change(slot, face, 'Saved')
    expect(slot.getBoundingClientRect().width).toBe(wide)

    // Only opacity and an offset animate; no box changes size.
    expect(slot.getAnimations()).toHaveLength(0)
    for (const animation of slot.getAnimations({ subtree: true })) {
      for (const frame of keyframes(animation)) {
        const animated = Object.keys(frame).filter(
          (key) => !['offset', 'computedOffset', 'easing', 'composite'].includes(key),
        )
        for (const property of animated) expect(['opacity', 'translate']).toContain(property)
      }
    }

    for (const animation of slot.getAnimations({ subtree: true })) animation.finish()
    await vi.waitFor(() => expect(slot.children).toHaveLength(1))
    expect(slot.getBoundingClientRect().width).toBe(narrow)
  })

  it('swaps a face inside a host drawn as `display: contents`, in the same cell', () => {
    const slot = document.createElement('span')
    slot.className = 'slot'
    const host = document.createElement('span')
    host.className = 'host'
    const face = document.createElement('span')
    face.textContent = 'copy'
    host.append(face)
    slot.append(host)
    document.body.append(slot)
    swapContent(slot, 'copy')

    face.textContent = 'confirm'
    swapContent(slot, 'confirm')
    const copy = leaving(slot)
    expect(copy?.tagName).toBe('SPAN')
    expect(copy?.textContent).toBe('copy')
    expect(face.getAnimations()).toHaveLength(1)
    // The face is placed in the copy's cell, not after it.
    expect(getComputedStyle(face).gridRowStart).toBe('1')
    expect(getComputedStyle(face).gridColumnStart).toBe('1')
    expect(face.getBoundingClientRect().left).toBe(copy?.getBoundingClientRect().left)
  })
})

describe('cues', () => {
  it('swaps only when a cue changes with the value', () => {
    const { slot, face } = slotSaying('Save', false)
    change(slot, face, 'Save now', false)
    expect(leaving(slot)).toBeNull()
    expect(slot.getAnimations({ subtree: true })).toHaveLength(0)

    change(slot, face, 'Saving', true)
    expect(leaving(slot)?.textContent).toBe('Save now')
  })

  it('does not swap when only a cue changes', () => {
    const { slot } = slotSaying('Save', false)
    swapContent(slot, 'Save', true)
    expect(leaving(slot)).toBeNull()
  })
})

describe('interruption', () => {
  it('lets the copy finish and the arrival go on when a third value arrives mid-swap', () => {
    const { slot, face } = slotSaying('Save')
    change(slot, face, 'Saving')
    const copy = leaving(slot) as Element
    const leave = only(copy)
    const arrive = only(face)
    const exit = Number(timing(leave).duration)
    seek(slot, exit * 0.75)
    const shown = opacity(face)

    change(slot, face, 'Saved')
    // The same copy, still leaving from where it was; the same arrival, not restarted.
    expect(leaving(slot)).toBe(copy)
    expect(slot.children).toHaveLength(2)
    expect(only(copy)).toBe(leave)
    // Firefox reports times to a coarser precision, so a time is read to a tenth of a millisecond.
    expect(leave.currentTime).toBeCloseTo(exit * 0.75, 1)
    expect(only(face)).toBe(arrive)
    expect(opacity(face)).toBe(shown)
    expect(face.textContent).toBe('Saved')
  })

  it('carries the arrival to a face the framework drew anew mid-swap', () => {
    const { slot, face } = slotSaying('Save')
    change(slot, face, 'Saving')
    const exit = Number(timing(only(leaving(slot) as Element)).duration)
    seek(slot, exit * 0.75)
    const shown = opacity(face)

    const drawn = document.createElement('span')
    drawn.textContent = 'Saved'
    face.replaceWith(drawn)
    swapContent(slot, 'Saved')
    const carried = only(drawn)
    carried.pause()
    expect(carried.currentTime).toBeCloseTo(exit * 0.75, 1)
    expect(opacity(drawn)).toBeCloseTo(shown, 3)
  })

  it('starts a new copy from the opacity on screen when the old copy has gone', async () => {
    const { slot, face } = slotSaying('Save')
    change(slot, face, 'Saving')
    const copy = leaving(slot) as Element
    const arrive = only(face)
    only(copy).finish()
    await vi.waitFor(() => expect(copy.isConnected).toBe(false))
    // The new content is still arriving.
    arrive.pause()
    arrive.currentTime = Number(timing(arrive).delay) + Number(timing(arrive).duration) / 4
    const shown = opacity(face)
    expect(shown).toBeGreaterThan(0)
    expect(shown).toBeLessThan(1)

    change(slot, face, 'Saved')
    const next = leaving(slot) as Element
    expect(next.textContent).toBe('Saving')
    const [from] = keyframes(only(next))
    expect(Number(from?.opacity)).toBeCloseTo(shown, 5)
    expect(arrive.playState).toBe('idle')
    expect(only(face)).not.toBe(arrive)
  })
})

describe('timing', () => {
  it('runs the numbers the engine resolves for every swap binding, at every temperament', () => {
    for (const temperament of MOTION_TEMPERAMENTS) {
      if (temperament === 'none') continue
      document.documentElement.setAttribute(DATA_ATTRS.motion, temperament)
      const resolved = resolveBinding('button.label', readMotionEnvironment())
      if (resolved.kind !== 'swap') throw new Error('expected a swap')

      const { slot, face } = slotSaying('Save')
      change(slot, face, 'Saving')
      const leave = only(leaving(slot) as Element)
      const arrive = only(face)
      const ease = (curve: readonly number[] | undefined) =>
        `cubic-bezier(${(curve ?? []).join(', ')})`

      expect(timing(leave).duration, temperament).toBeCloseTo(
        (resolved.exitTransition.duration ?? 0) * 1000,
        5,
      )
      expect(timing(leave).easing).toBe(ease(resolved.exitTransition.ease))
      expect(rise(keyframes(leave)[1]?.translate)).toBe(resolved.exit.y)
      expect(Number(keyframes(leave)[1]?.opacity)).toBe(resolved.exit.opacity)

      expect(timing(arrive).duration, temperament).toBeCloseTo(
        (resolved.enterTransition.duration ?? 0) * 1000,
        5,
      )
      expect(timing(arrive).delay).toBeCloseTo(resolved.enterDelayMs, 5)
      expect(timing(arrive).easing).toBe(ease(resolved.enterTransition.ease))
      expect(rise(keyframes(arrive)[0]?.translate)).toBe(resolved.initial.y)
      expect(Number(keyframes(arrive)[0]?.opacity)).toBe(resolved.initial.opacity)
      document.body.replaceChildren()
    }
  })

  it('shows the change at once at none', () => {
    document.documentElement.setAttribute(DATA_ATTRS.motion, 'none')
    const { slot, face } = slotSaying('Save')
    change(slot, face, 'Saving')
    expect(slot.children).toHaveLength(1)
    expect(slot.getAnimations({ subtree: true })).toHaveLength(0)
  })

  it('reads a `[data-motion]` scope around the slot', () => {
    const scope = document.createElement('div')
    scope.setAttribute(DATA_ATTRS.motion, 'none')
    document.body.append(scope)
    const { slot, face } = slotSaying('Save')
    scope.append(slot)
    change(slot, face, 'Saving')
    expect(slot.children).toHaveLength(1)
  })

  it('fades without rising under reduced motion, keeping the overlap', () => {
    const real = window.matchMedia.bind(window)
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      query.includes('prefers-reduced-motion')
        ? ({ ...real(query), matches: true, media: query } as MediaQueryList)
        : real(query),
    )
    const resolved = resolveBinding('button.label', {
      ...readMotionEnvironment(),
      reducedMotion: true,
    })
    if (resolved.kind !== 'swap') throw new Error('expected a swap')

    const { slot, face } = slotSaying('Save')
    change(slot, face, 'Saving')
    const leave = only(leaving(slot) as Element)
    const arrive = only(face)
    expect(rise(keyframes(leave)[1]?.translate)).toBe(0)
    expect(rise(keyframes(arrive)[0]?.translate)).toBe(0)
    expect(resolved.exit).toEqual({ opacity: 0 })
    expect(timing(leave).duration).toBeGreaterThan(0)
    expect(timing(arrive).delay).toBeCloseTo(resolved.enterDelayMs, 5)
  })

  it('keeps a leaving spinner turning from where it was', async () => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const slot = document.createElement('span')
    slot.className = 'slot'
    const face = document.createElement('span')
    face.innerHTML = '<span class="turn">o</span>'
    slot.append(face)
    document.body.append(slot)
    const before = Number(document.timeline.currentTime)
    swapContent(slot, 'running')
    const after = Number(document.timeline.currentTime)
    // The document's time moves on, so a copy that started anew would start later than `after`.
    do await frame()
    while (Number(document.timeline.currentTime) <= after)

    face.textContent = 'Done'
    swapContent(slot, 'done')
    const turn = only((leaving(slot) as Element).querySelector('.turn') as Element)
    // A browser rounds the times it reports, each in its own way, so the bounds allow 1ms.
    expect(Number(turn.startTime)).toBeGreaterThanOrEqual(before - 1)
    expect(Number(turn.startTime)).toBeLessThanOrEqual(after + 1)
  })
})
