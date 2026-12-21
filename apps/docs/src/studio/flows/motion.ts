import type { Pairing, Project } from '@polymorph/project'
import { MOTION_VALUES, prefersReducedMotion } from '@polymorph/react/motion'

/**
 * How Play moves from one screen to the next, in the motion of the system the next screen wears,
 * so a prototype changes screens the way the product will.
 *
 * A whole screen is the largest surface there is, so the change takes the `overlay` duration
 * class and its travel (`lg`), as a dialog or a sheet does, and runs as `slide-fade`: the screen
 * on show leaves on the exit duration and curve, and the next arrives on the enter duration and
 * curve, each with a short travel in the way the person is going. The numbers are the system's
 * motion tokens for its temperament (`docs/motion.md`): at `none` every duration is zero and the
 * change is instant, and with reduced motion asked for there is no travel, only the fade.
 */

/** One half of the change: how long it takes, in milliseconds, and its curve. */
export interface MotionHalf {
  duration: number
  easing: string
}

export interface ScreenMotion {
  enter: MotionHalf
  exit: MotionHalf
  /** How far a screen travels as it leaves or arrives, in CSS pixels. */
  distance: number
}

type Temperament = keyof typeof MOTION_VALUES.temperaments

const isTemperament = (value: unknown): value is Temperament =>
  typeof value === 'string' && Object.hasOwn(MOTION_VALUES.temperaments, value)

const curve = (points: readonly number[]) => `cubic-bezier(${points.join(', ')})`

/** The temperament of the system a pairing names, or `standard` when the project lacks it. */
export function temperamentOf(project: Project, pairing: Pairing): Temperament {
  const axes = (project.systems[pairing.system] as { axes?: { motionTemperament?: unknown } })?.axes
  const value = axes?.motionTemperament
  return isTemperament(value) ? value : 'standard'
}

/** The screen change of a temperament, as the theme's tokens resolve it. */
export function motionOf(temperament: Temperament, reduced: boolean): ScreenMotion {
  const scale = MOTION_VALUES.temperaments[temperament]
  const base = MOTION_VALUES.durationsMs.overlay
  return {
    enter: {
      duration: Math.round(base * scale.durationScale),
      easing: curve(MOTION_VALUES.easings.enter),
    },
    exit: {
      duration: Math.round(base * MOTION_VALUES.exitRatio * scale.durationScale),
      easing: curve(MOTION_VALUES.easings.exit),
    },
    distance: reduced ? 0 : MOTION_VALUES.distancesPx.lg * scale.distanceScale,
  }
}

/** The screen change into a screen that wears `pairing`. */
export const screenMotion = (
  project: Project,
  pairing: Pairing,
  reduced: boolean = prefersReducedMotion(),
): ScreenMotion => motionOf(temperamentOf(project, pairing), reduced)
