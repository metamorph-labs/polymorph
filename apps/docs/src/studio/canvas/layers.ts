import type { ComponentType } from 'react'

import { CommentPinsLayer } from '../comments/CommentPins'
import { ArrowsLayer } from '../flows/ArrowsLayer'
import { NotesLayer } from '../notes/NotesLayer'
import type { Rect } from '../screen/hit'
import type { StudioSlotProps } from '../shell/slots'

export type { Rect }

/**
 * The layers drawn over the canvas's frames: notes, comment pins, flow arrows. Each layer is handed
 * what every part of Studio is handed, and where the canvas is: its zoom, the screen point its
 * origin is drawn at, the box of each frame, and the box of each element a live frame drew.
 *
 * Every box is in canvas units, the frames' own CSS pixels at zoom 1. A layer is drawn over the
 * canvas's viewport, outside its transform: a canvas point `p` is drawn at `origin + p × zoom` in
 * the canvas's own pixels.
 */
export type CanvasLayerProps = StudioSlotProps & {
  zoom: number
  origin: { x: number; y: number }
  /** Each frame's box, by the frame's id. */
  frameBoxes: ReadonlyMap<string, Rect>
  /** Each element's box in a frame, by the element's lasting id; `null` for a frame not drawn live. */
  elementBoxes: (frame: string) => ReadonlyMap<string, Rect> | null
}

export interface CanvasLayer {
  /** A name for the layer, unique in the list. */
  id: string
  Layer: ComponentType<CanvasLayerProps>
}

/** The layers, drawn over the frames in this order: notes, the arrows over them, then the pins. */
export const CANVAS_LAYERS: CanvasLayer[] = [
  { id: 'notes', Layer: NotesLayer },
  { id: 'arrows', Layer: ArrowsLayer },
  { id: 'comment-pins', Layer: CommentPinsLayer },
]
