import type { Keyframe, Transition } from './patterns'

/**
 * The animation engine: takes resolved keyframes and transitions and runs them
 * with Web Animations.
 *
 * The pattern registry (`patterns.ts`) describes motion in this system's own
 * terms: opacity, scale, x, y, a duration and a cubic-bezier, or a spring. This
 * file is the only place those terms reach the browser, which has its own
 * animation engine, `Element.animate`. Each channel animates its own CSS
 * property (`opacity`, `translate`, `scale`), so each channel can have its own
 * timing, and all three are composited (law 2). A spring becomes a `linear()`
 * easing sampled from its simulation, so it also runs on the compositor.
 *
 * Every animation starts from the value on screen, not from its keyframe, so a
 * reversal mid-animation continues from where the element is (law 1). A spring
 * interrupted mid-animation passes its velocity to the next one, so the change
 * of direction is smooth.
 */

export type Channel = 'opacity' | 'translate' | 'scale'

const CHANNELS: readonly Channel[] = ['opacity', 'translate', 'scale']

/* -------------------------------------------------------------------------- */
/* Values                                                                     */
/* -------------------------------------------------------------------------- */

const length = (value: number | string) => (typeof value === 'number' ? `${value}px` : value)

/** The CSS value of one channel of a keyframe. An absent channel has its rest value. */
export function channelValue(frame: Keyframe, channel: Channel): string {
  switch (channel) {
    case 'opacity':
      return String(frame.opacity ?? 1)
    case 'scale':
      return String(frame.scale ?? 1)
    case 'translate':
      return `${length(frame.x ?? 0)} ${length(frame.y ?? 0)}`
  }
}

/** The value on screen now, including mid-animation, in the same form as `channelValue`. */
function computedValue(element: Element, channel: Channel): string {
  const style = getComputedStyle(element)
  const raw = style.getPropertyValue(channel).trim()
  if (channel === 'opacity') return raw === '' ? '1' : raw
  if (channel === 'scale')
    return raw === '' || raw === 'none' ? '1' : (raw.split(/\s+/)[0] as string)
  if (raw === '' || raw === 'none') return '0px 0px'
  const [x = '0px', y = '0px'] = raw.split(/\s+/)
  return `${x} ${y}`
}

/* -------------------------------------------------------------------------- */
/* Timing                                                                     */
/* -------------------------------------------------------------------------- */

/** The timing for one channel: the pattern's override for it, if there is one. */
export function channelTransition(transition: Transition, channel: Channel): Transition {
  if (channel === 'opacity' && transition.opacity) return transition.opacity
  if (channel === 'scale' && transition.scale) return transition.scale
  return transition
}

interface SpringCurve {
  /** Normalised progress, 0 → 1, at a fixed step. */
  samples: number[]
  step: number
  duration: number
}

const STEP = 1 / 120

/**
 * A spring from 0 to 1, simulated (semi-implicit Euler) until it is at rest, with an
 * initial velocity in normalised units per second.
 */
export function springCurve(transition: Transition, velocity = 0): SpringCurve {
  const stiffness = transition.stiffness ?? 100
  const damping = transition.damping ?? 10
  const mass = transition.mass ?? 1
  const samples = [0]
  let position = 0
  let speed = velocity
  for (let time = 0; time < 10; time += STEP) {
    const force = -stiffness * (position - 1) - damping * speed
    speed += (force / mass) * STEP
    position += speed * STEP
    samples.push(position)
    if (Math.abs(position - 1) < 5e-4 && Math.abs(speed) < 5e-3) break
  }
  samples[samples.length - 1] = 1
  return { samples, step: STEP, duration: (samples.length - 1) * STEP }
}

/** At most this many points in a `linear()` easing. The browser interpolates between them. */
const EASING_POINTS = 48

function linearEasing(curve: SpringCurve): string {
  const count = Math.min(EASING_POINTS, curve.samples.length)
  const points: string[] = []
  for (let i = 0; i < count; i += 1) {
    const index = Math.round((i / (count - 1)) * (curve.samples.length - 1))
    points.push(Number((curve.samples[index] as number).toFixed(4)).toString())
  }
  return `linear(${points.join(', ')})`
}

const supportsLinear = () =>
  typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
    ? CSS.supports('transition-timing-function', 'linear(0, 1)')
    : false

interface Timing {
  duration: number
  easing: string
  curve: SpringCurve | null
}

function timing(transition: Transition, velocity: number): Timing {
  if (transition.type === 'spring') {
    const curve = springCurve(transition, velocity)
    return {
      duration: curve.duration * 1000,
      // A browser without `linear()` gets the settling curve without the overshoot.
      easing: supportsLinear() ? linearEasing(curve) : 'cubic-bezier(0.2, 0, 0, 1)',
      curve,
    }
  }
  const [a = 0, b = 0, c = 1, d = 1] = transition.ease ?? []
  return {
    duration: (transition.duration ?? 0) * 1000,
    easing: `cubic-bezier(${a}, ${b}, ${c}, ${d})`,
    curve: null,
  }
}

/* -------------------------------------------------------------------------- */
/* Running                                                                    */
/* -------------------------------------------------------------------------- */

interface Running {
  animation: Animation
  curve: SpringCurve | null
  from: number[]
  to: number[]
}

const running = new WeakMap<Element, Map<string, Running>>()

const numbers = (value: string) => value.match(/-?\d*\.?\d+(?:e-?\d+)?/gi)?.map(Number) ?? []

/**
 * The velocity of an interrupted spring, as a fraction of the new distance per
 * second. The next spring starts with it.
 */
function carriedVelocity(previous: Running | undefined, from: string, to: string): number {
  if (!previous?.curve) return 0
  const { animation, curve } = previous
  const time = Number(animation.currentTime ?? 0) / 1000
  const index = Math.min(Math.floor(time / curve.step), curve.samples.length - 2)
  if (index < 0) return 0
  const rate =
    ((curve.samples[index + 1] as number) - (curve.samples[index] as number)) / curve.step
  const start = numbers(from)
  const end = numbers(to)
  const span = (previous.to[0] ?? 0) - (previous.from[0] ?? 0)
  const distance = (end[0] ?? 0) - (start[0] ?? 0)
  if (distance === 0 || span === 0) return 0
  return (rate * span) / distance
}

/**
 * Animates one CSS property of `element` to `to` with `transition`, starting from
 * the value on screen (or from `from`, on a first entrance). The final value is
 * written inline first, so when the animation ends or is cancelled the element
 * stays at its target.
 */
export function animateProperty(
  element: HTMLElement,
  property: string,
  to: string,
  transition: Transition,
  from?: string,
): Promise<boolean> {
  const active = running.get(element) ?? new Map<string, Running>()
  running.set(element, active)

  const previous = active.get(property)
  const start =
    from ??
    (property === 'opacity' || property === 'translate' || property === 'scale'
      ? computedValue(element, property)
      : getComputedStyle(element).getPropertyValue(property))
  previous?.animation.cancel()
  active.delete(property)

  element.style.setProperty(property, to)
  const { duration, easing, curve } = timing(transition, carriedVelocity(previous, start, to))
  if (duration <= 0 || start === to || typeof element.animate !== 'function') {
    return Promise.resolve(true)
  }

  const animation = element.animate({ [property]: [start, to] }, { duration, easing })
  const entry: Running = { animation, curve, from: numbers(start), to: numbers(to) }
  active.set(property, entry)
  return animation.finished.then(
    () => {
      if (active.get(property) === entry) active.delete(property)
      return true
    },
    // Cancelled: another animation took over the property.
    () => false,
  )
}

/**
 * Animates every channel of `element` to `frame`. Resolves `true` when all of them
 * finish, and `false` if any was interrupted.
 */
export function animateTo(
  element: HTMLElement,
  frame: Keyframe,
  transition: Transition,
  from?: Keyframe,
): Promise<boolean> {
  return Promise.all(
    CHANNELS.map((channel) =>
      animateProperty(
        element,
        channel,
        channelValue(frame, channel),
        channelTransition(transition, channel),
        from === undefined ? undefined : channelValue(from, channel),
      ),
    ),
  ).then((arrived) => arrived.every(Boolean))
}

/* -------------------------------------------------------------------------- */
/* Height                                                                     */
/* -------------------------------------------------------------------------- */

/** The height animation `animateHeight` runs on an element, while it runs. */
const heights = new WeakMap<HTMLElement, Animation>()

/**
 * The height an unfinished `animateHeight` animation draws `element` at now, in pixels, or
 * `null` when none runs.
 */
export function animatedHeight(element: HTMLElement): number | null {
  const animation = heights.get(element)
  if (animation === undefined || animation.playState === 'finished') return null
  const height = parseFloat(getComputedStyle(element).height)
  return Number.isNaN(height) ? null : height
}

/**
 * The height `element` is laid out at with no height animation on it, in pixels: the height its
 * stylesheet and its content give it, or `NaN` when it is not rendered. A running `animateHeight`
 * animation is set aside for the read by an `!important` inline `height: auto`, which the cascade
 * puts above an animation, and which is taken off before anything is drawn, so the animation runs
 * on untouched.
 */
export function naturalHeight(element: HTMLElement): number {
  if (!heights.has(element)) return parseFloat(getComputedStyle(element).height)
  const { style } = element
  const value = style.getPropertyValue('height')
  const priority = style.getPropertyPriority('height')
  style.setProperty('height', 'auto', 'important')
  const height = parseFloat(getComputedStyle(element).height)
  if (value === '') style.removeProperty('height')
  else style.setProperty('height', value, priority)
  return height
}

/**
 * Ends the height animation on `element`, which is at once at the height its stylesheet gives
 * it, and clips nothing.
 */
export function releaseHeight(element: HTMLElement): void {
  const animation = heights.get(element)
  if (animation === undefined) return
  heights.delete(element)
  animation.cancel()
  element.style.removeProperty('overflow')
}

/**
 * Eases `element`'s height from `from` to `to` pixels with `transition`: the `resize` mode of
 * `collapse` (motion.md, pattern definitions). The pattern animates a size, which is layout, so
 * it is the one channel here that is not composited (law 2 names the exception).
 *
 * Only the element's own height moves. Its content is laid out at its final size from the first
 * frame and takes the pointer and focus throughout, because nothing here sets `pointer-events`
 * or `inert`. While it moves, the element clips what reaches past its height with
 * `overflow: clip`, which never makes it a scroll container, so focus moving to a clipped control
 * cannot scroll it. Both end with the animation: once it finishes, or `releaseHeight` ends it,
 * the element is at the height its stylesheet gives it with nothing clipped, so a focus ring or
 * a shadow is not cut at rest and a later change of its content's height is not held back.
 *
 * The clip is removed when the animation's `finished` promise settles, which is before the frame
 * that shows the element at rest is drawn.
 */
export function animateHeight(
  element: HTMLElement,
  from: number,
  to: number,
  transition: Transition,
): void {
  releaseHeight(element)
  const { duration, easing } = timing(transition, 0)
  if (duration <= 0 || from === to || typeof element.animate !== 'function') return
  element.style.overflow = 'clip'
  const animation = element.animate({ height: [`${from}px`, `${to}px`] }, { duration, easing })
  heights.set(element, animation)
  animation.finished.then(
    () => {
      if (heights.get(element) !== animation) return
      heights.delete(element)
      element.style.removeProperty('overflow')
    },
    // Cancelled by `releaseHeight`, which has already taken the clip off.
    () => {},
  )
}

/** Sets `element` to `frame` with no animation, cancelling any that are running. */
export function setFrame(element: HTMLElement, frame: Keyframe): void {
  const active = running.get(element)
  for (const channel of CHANNELS) {
    active?.get(channel)?.animation.cancel()
    active?.delete(channel)
    element.style.setProperty(channel, channelValue(frame, channel))
  }
}

/**
 * Where `element` is laid out, for a reflow: a sibling's arrival or departure slides it from its
 * old place to its new one (first, last, invert, play). The place is its offset in its offset
 * parent, which neither a transform nor a scroll changes. When the offset parent is placed by the
 * window, as a fixed list is, the parent's own offset is added, because such a list moves as it
 * grows or shrinks: the toast viewport is pinned to the window's bottom edge, so when its first
 * card leaves, the list moves down while the cards after it stay where they are on screen.
 */
export function reflowPlace(element: HTMLElement): { x: number; y: number } {
  const parent = element.offsetParent
  const pinned = parent instanceof HTMLElement && parent.offsetParent === null
  return {
    x: element.offsetLeft + (pinned ? parent.offsetLeft : 0),
    y: element.offsetTop + (pinned ? parent.offsetTop : 0),
  }
}
