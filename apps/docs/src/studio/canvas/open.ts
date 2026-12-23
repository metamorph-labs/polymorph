import type { Frame, Project } from '@polymorph/project'

import { DEVICE_WIDTHS, type Device, type StudioView } from '../state/view-store'
import { shownScreen } from '../screen/layers'

/**
 * The move between the canvas and one screen. Opening a frame shows its screen in the Screen
 * area as the frame shows it: on its device, in its state, mode and direction. Back to the canvas
 * returns to that frame, with the canvas where it was left; a designer who moved to another screen
 * meanwhile returns to a frame of that screen.
 */

/** The device a frame's width is: a named one, or the width itself. */
export function deviceOf(width: number): Device {
  const named = (Object.keys(DEVICE_WIDTHS) as (keyof typeof DEVICE_WIDTHS)[]).find(
    (device) => DEVICE_WIDTHS[device] === width,
  )
  return named ?? width
}

/** The words of the way back to the canvas, which the Screen area draws. */
export const BACK_TO_CANVAS = 'Back to canvas'

/** The view that opens a frame's screen in the Screen area, with the frame kept selected. */
export function openedView(frame: Frame): Partial<StudioView> {
  return {
    area: 'screens',
    screen: frame.screen,
    state: frame.state ?? null,
    device: deviceOf(frame.width),
    mode: frame.mode ?? 'light',
    dir: frame.dir ?? 'ltr',
    selection: [],
    hover: null,
    editing: null,
    canvasSelection: [frame.id],
  }
}

/**
 * The view that returns to the canvas: the frame opened, while its screen is still the one on show,
 * else the first frame of the screen on show, else the selection as it was.
 */
export function canvasView(project: Project, view: StudioView): Partial<StudioView> {
  const screen = shownScreen(project, view)
  const held = view.canvasSelection
    .map((id) => project.canvas.frames.find((frame) => frame.id === id))
    .find((frame) => frame !== undefined)
  if (screen === null || held?.screen === screen.id) return { area: 'canvas' }
  const first = project.canvas.frames.find((frame) => frame.screen === screen.id)
  return { area: 'canvas', ...(first === undefined ? {} : { canvasSelection: [first.id] }) }
}

/**
 * Opens a frame's screen in the Screen area. Focus goes to the way back once the screen is drawn,
 * when it was left nowhere, as it is when the control that opened the frame is gone with the
 * canvas.
 */
export function openFrame(setView: (change: Partial<StudioView>) => void, frame: Frame) {
  setView(openedView(frame))
  window.setTimeout(() => {
    if (document.activeElement !== document.body && document.activeElement !== null) return
    const buttons = document.querySelectorAll<HTMLButtonElement>('button')
    ;[...buttons]
      .find((button) => button.getAttribute('aria-label') === BACK_TO_CANVAS)
      ?.focus({ preventScroll: true })
  }, 0)
}
