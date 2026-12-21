import type { Arrow, Pairing, Project } from '@polymorph/project'

import type { StudioView } from '../state/view-store'
import { deviceWidth } from '../state/view-store'
import { canvasSelection } from './canvas-selection'
import { arrowsLeaving, frameBox, frameState, resolvedState, shownIn, targetFrame } from './flows'

/**
 * Play's model: where a play starts, the screen each step shows and how, and where a press on the
 * screen on show leads. None of it is in the project: playing changes nothing.
 */

/** Where a play starts: a frame on the canvas, or a screen and the state it is shown in. */
export interface PlayStart {
  screen: string
  state?: string
  frame?: string
}

/** How a screen is drawn in Play when no frame on the canvas says. */
export interface PlayLook {
  /** The width it is drawn at, in CSS pixels. */
  width: number
  mode: 'light' | 'dark'
  dir: 'ltr' | 'rtl'
}

/** One screen of a play, as it is drawn. */
export interface PlayStep extends PlayLook {
  screen: string
  /** The state it shows; the screen's first when absent. */
  state?: string
  /** The frame on the canvas it is drawn as, which gave its width, mode, direction and look. */
  frame?: string
  /** The frame's own pairing, when it has one; the screen's otherwise. */
  theme?: Pairing
}

/** The look a frame gives a step, over `fallback` where the frame says nothing. */
function lookOf(project: Project, frameId: string | undefined, fallback: PlayLook) {
  const frame = project.canvas.frames.find((each) => each.id === frameId)
  if (frame === undefined) return { ...fallback }
  return {
    frame: frame.id,
    width: frame.width,
    mode: frame.mode ?? fallback.mode,
    dir: frame.dir ?? fallback.dir,
    ...(frame.theme === undefined ? {} : { theme: frame.theme }),
  }
}

/**
 * The first step of a play, or `null` when what it starts from is gone. A frame gives its screen,
 * state and look; a screen is drawn as its first frame that shows the state, or as `fallback`
 * when it has none on the canvas.
 */
export function firstStep(project: Project, start: PlayStart, fallback: PlayLook): PlayStep | null {
  const frame = project.canvas.frames.find((each) => each.id === start.frame)
  const screenId = frame?.screen ?? start.screen
  const screen = project.screens[screenId]
  if (screen === undefined) return null
  const state = start.state ?? (frame === undefined ? undefined : frameState(project, frame))
  const shownAs =
    frame ??
    targetFrame(project, { screen: screenId, ...(state === undefined ? {} : { state }) }, null)
  return {
    screen: screenId,
    ...(state === undefined ? {} : { state }),
    ...lookOf(project, shownAs?.id, fallback),
  }
}

/**
 * The step an arrow leads to from `from`: its screen in its state, drawn as the frame of it the
 * canvas draws the arrow to, or as `from` was when the screen has no frame.
 */
export function nextStep(project: Project, from: PlayStep, to: Arrow['to']): PlayStep {
  const leaving = project.canvas.frames.find((each) => each.id === from.frame)
  const frame = targetFrame(project, to, leaving === undefined ? null : frameBox(leaving))
  const look: PlayLook = { width: from.width, mode: from.mode, dir: from.dir }
  return {
    screen: to.screen,
    ...(to.state === undefined ? {} : { state: to.state }),
    ...lookOf(project, frame?.id, look),
  }
}

/** An element of the screen on show that leads somewhere, and the arrow it follows. */
export interface Lead {
  element: string
  arrow: Arrow
}

/**
 * What leads somewhere on a step's screen in its state: each element shown there that has an
 * arrow, with its first arrow, in the canvas's order.
 */
export function leadsOf(project: Project, step: PlayStep): Lead[] {
  const screen = project.screens[step.screen]
  if (screen === undefined) return []
  const state = resolvedState(screen, step.state)
  const leads: Lead[] = []
  for (const arrow of arrowsLeaving(project, step.screen)) {
    if (leads.some((lead) => lead.element === arrow.from.element)) continue
    if (!shownIn(screen, arrow.from.element, state)) continue
    if (project.screens[arrow.to.screen] === undefined) continue
    leads.push({ element: arrow.from.element, arrow })
  }
  return leads
}

/**
 * Where Play starts from the bar: the frame selected on the canvas, else the screen on show in the
 * state on show, else the project's first screen. `null` for a project with no screen.
 */
export function playStartOf(project: Project, view: StudioView): PlayStart | null {
  const frame = canvasSelection(view)
    .map((id) => project.canvas.frames.find((each) => each.id === id))
    .find((each) => each !== undefined)
  if (frame !== undefined) return { screen: frame.screen, frame: frame.id }
  const shown =
    view.screen !== null && project.screens[view.screen] !== undefined ? view.screen : null
  const screen = shown ?? project.manifest.screens.find((id) => project.screens[id] !== undefined)
  if (screen === undefined) return null
  return {
    screen,
    ...(shown !== null && view.state !== null ? { state: view.state } : {}),
  }
}

/** The look a screen has in Play with no frame to say: the preview's device, mode and direction. */
export const viewLook = (view: StudioView): PlayLook => ({
  width: deviceWidth(view.device),
  mode: view.mode,
  dir: view.dir,
})
