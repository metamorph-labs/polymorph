import { newId, type Frame, type IdKind, type Operation, type Project } from '@polymorph/project'

import { bounds, frameBox } from './geometry'
import { freeSpot } from './arrange'
import { snapped, type CanvasSpace } from './space'
import { count } from './words'

/**
 * Every screen a designer adds has a frame on the canvas. A screen added in Studio gets its frame
 * in the same step, after the frames the canvas holds; a project whose screens have no frame, such
 * as one written outside Studio, puts them all on the canvas in one step from the canvas's empty
 * state or its list.
 */

type Make = (kind: IdKind) => string

/** The screens of the project that have no frame on the canvas, in the project's order. */
export const unframed = (project: Project): string[] =>
  project.manifest.screens.filter(
    (screen) =>
      project.screens[screen] !== undefined &&
      !project.canvas.frames.some((frame) => frame.screen === screen),
  )

/** Where the next frame goes: in a row after the frames the canvas holds, at their top. */
function nextSpot(
  frames: readonly Frame[],
  size: { width: number; height: number },
  space: CanvasSpace,
) {
  const box = bounds(frames.map(frameBox))
  if (box === null) return { x: 0, y: 0 }
  const spot = freeSpot(
    frames.map(frameBox),
    { x: box.x + box.width + space.gap, y: box.y, ...size },
    space.gap,
  )
  return { x: snapped(spot.x, space.grid), y: snapped(spot.y, space.grid) }
}

/**
 * The operations with a `frame.add` after each `screen.add` whose screen they give no frame, in a
 * row after the frames the canvas holds. The same array when they add no frame.
 */
export function withFrames(
  project: Project,
  ops: Operation[],
  size: { width: number; height: number },
  space: CanvasSpace,
  make: Make = newId,
): Operation[] {
  if (!ops.some((op) => op.type === 'screen.add')) return ops
  const framed = new Set(ops.flatMap((op) => (op.type === 'frame.add' ? [op.frame.screen] : [])))
  const frames = [...project.canvas.frames]
  const out: Operation[] = []
  for (const op of ops) {
    out.push(op)
    if (op.type !== 'screen.add' || framed.has(op.screen.id)) continue
    const frame: Frame = {
      id: make('frame'),
      screen: op.screen.id,
      ...nextSpot(frames, size, space),
      ...size,
    }
    frames.push(frame)
    out.push({ type: 'frame.add', frame })
  }
  return out.length === ops.length ? ops : out
}

/** Puts every screen with no frame on the canvas, in a row after the frames it holds. */
export function frameEveryScreen(
  project: Project,
  size: { width: number; height: number },
  space: CanvasSpace,
  make: Make = newId,
): { ops: Operation[]; label: string; select: string[] } | null {
  const screens = unframed(project)
  if (screens.length === 0) return null
  const frames = [...project.canvas.frames]
  const ops: Operation[] = []
  for (const screen of screens) {
    const frame: Frame = { id: make('frame'), screen, ...nextSpot(frames, size, space), ...size }
    frames.push(frame)
    ops.push({ type: 'frame.add', frame })
  }
  return {
    ops,
    label: `Put ${count(screens.length, 'screen')} on the canvas`,
    select: ops.flatMap((op) => (op.type === 'frame.add' ? [op.frame.id] : [])),
  }
}
