import type { CanvasView } from '../../harness/studio/view'
import type { Rect } from '../screen/hit'
import { onScreen, overlaps, sharedArea, shownArea, type Size } from './geometry'

/**
 * How the canvas draws each frame, within what one page can hold. A frame drawn live is a whole
 * document that boots the vocabulary, so a canvas of fifty screens cannot draw them all live.
 *
 * - A frame in view and drawn at half its size or more is live, up to `LIVE_MOST` of them: those
 *   with the most of themselves in view first, then those nearest the middle of the view.
 * - Every other frame in view, or within half a view of it, shows a still picture of itself, made
 *   once and kept until what it shows changes.
 * - A frame further away is not drawn.
 *
 * At most `LOADING_MOST` live frames load at once, and none starts while the view moves, so a pan
 * or a zoom is never held up by a document booting.
 */

export type FrameMode = 'live' | 'still' | 'none'

/** The most frames drawn live at once. */
export const LIVE_MOST = 12

/** The most live frames that load at once. */
export const LOADING_MOST = 4

/** The zoom from which a frame in view is drawn live. */
export const LIVE_ZOOM = 0.5

/** How far past the view, as a share of it, a frame still shows its picture. */
export const STILL_MARGIN = 0.5

/** How long the view stays still before frames load or pictures are made, in milliseconds. */
export const REST_MS = 250

export interface Placed {
  id: string
  box: Rect
}

/** How each frame is drawn, and the live frames in the order they rank. */
export interface Modes {
  modes: Map<string, FrameMode>
  live: string[]
}

/**
 * How each frame is drawn at a view. `live` lists the frames live before, which keep their place
 * over a frame that ranks the same, so a small pan does not swap one live frame for another.
 */
export function frameModes(
  frames: readonly Placed[],
  view: CanvasView,
  size: Size,
  live: ReadonlySet<string> = new Set(),
): Modes {
  const modes = new Map<string, FrameMode>()
  const shown = shownArea(view, size)
  const near = shownArea(view, size, STILL_MARGIN)
  const middle = { x: shown.x + shown.width / 2, y: shown.y + shown.height / 2 }
  const candidates: { id: string; seen: number; distance: number; was: boolean }[] = []
  for (const { id, box } of frames) {
    if (!overlaps(box, near)) {
      modes.set(id, 'none')
      continue
    }
    modes.set(id, 'still')
    if (view.zoom < LIVE_ZOOM || !overlaps(box, shown)) continue
    const seen = sharedArea(box, shown) / Math.max(box.width * box.height, 1)
    const distance = Math.hypot(box.x + box.width / 2 - middle.x, box.y + box.height / 2 - middle.y)
    candidates.push({ id, seen, distance, was: live.has(id) })
  }
  candidates.sort(
    (a, b) =>
      // A frame in view by a tenth more than another comes first; within that, one live already.
      Math.round(b.seen * 10) - Math.round(a.seen * 10) ||
      Number(b.was) - Number(a.was) ||
      a.distance - b.distance,
  )
  const ranked = candidates.slice(0, LIVE_MOST).map((candidate) => candidate.id)
  for (const id of ranked) modes.set(id, 'live')
  return { modes, live: ranked }
}

/** The frames whose box the viewport shows, by id, with the box as the viewport draws it. */
export function inView(frames: readonly Placed[], view: CanvasView, size: Size): Placed[] {
  const viewport = { x: 0, y: 0, width: size.width, height: size.height }
  return frames.flatMap(({ id, box }) => {
    const drawn = onScreen(box, view)
    return overlaps(drawn, viewport) ? [{ id, box: drawn }] : []
  })
}

/**
 * The frames that may load now, given the frames that want to be live in the order they rank,
 * those let load already, and those of them that have drawn: the ones let before that still want
 * to be live, then more, while fewer than `LOADING_MOST` load and fewer than `LIVE_MOST` are let.
 */
export function letLoad(
  wanted: readonly string[],
  allowed: ReadonlySet<string>,
  drawn: ReadonlySet<string>,
): Set<string> {
  const want = new Set(wanted)
  const next = new Set([...allowed].filter((id) => want.has(id)))
  let loading = [...next].filter((id) => !drawn.has(id)).length
  for (const id of wanted) {
    if (next.size >= LIVE_MOST || loading >= LOADING_MOST) break
    if (next.has(id)) continue
    next.add(id)
    loading += 1
  }
  return next
}

/**
 * The order in which frames get their still pictures: those in view first, nearest the middle of
 * the view first, then those within the margin, then live frames, whose picture stands in for
 * them once the view moves away or out.
 */
export function pictureOrder(
  frames: readonly Placed[],
  modes: ReadonlyMap<string, FrameMode>,
  view: CanvasView,
  size: Size,
): string[] {
  const shown = shownArea(view, size)
  const middle = { x: shown.x + shown.width / 2, y: shown.y + shown.height / 2 }
  const rank = ({ id, box }: Placed) => {
    const mode = modes.get(id)
    const tier = mode === 'live' ? 2 : overlaps(box, shown) ? 0 : 1
    const distance = Math.hypot(box.x + box.width / 2 - middle.x, box.y + box.height / 2 - middle.y)
    return { id, tier, distance }
  }
  return frames
    .filter(({ id }) => modes.get(id) !== 'none')
    .map(rank)
    .sort((a, b) => a.tier - b.tier || a.distance - b.distance)
    .map(({ id }) => id)
}
