import type { ComponentType } from 'react'

import { ArrowsLayer } from '../flows/ArrowsLayer'
import type { StudioSlotProps } from '../shell/slots'

/**
 * The layers drawn over the frames on the canvas: arrows, notes and pins. Each is a component of
 * its own, drawn in this list's order over the frames, and handed what every slot is handed plus
 * where the frames and their elements are.
 *
 * A layer is drawn in the canvas's content, in canvas units, and the canvas's transform places and
 * scales it with the frames. `zoom` is that scale, for a line or a target that keeps its size on
 * screen. `origin` is where the content's origin is drawn in the canvas, in screen pixels.
 */

/** A box on the canvas, in canvas units, from the canvas's origin. */
export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export type CanvasLayerProps = StudioSlotProps & {
  zoom: number
  origin: { x: number; y: number }
  /** Each frame's box, by the frame's id. */
  frameBoxes: ReadonlyMap<string, Rect>
  /**
   * The box of each element a frame draws, by the element's lasting id, or `null` for a frame
   * that is not live.
   */
  elementBoxes: (frame: string) => ReadonlyMap<string, Rect> | null
}

export interface CanvasLayer {
  /** A name for the layer, unique in the list. */
  id: string
  Layer: ComponentType<CanvasLayerProps>
}

/** The layers, in the order they are drawn over the frames. */
export const CANVAS_LAYERS: CanvasLayer[] = [{ id: 'arrows', Layer: ArrowsLayer }]
