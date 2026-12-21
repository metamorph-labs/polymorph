import type { Project } from '@polymorph/project'
import { AvatarButton } from '@polymorph/react-ui'

import { CanvasLayer } from '../../harness/studio/notes/CanvasLayer'
import { Pin } from '../../harness/studio/notes/Pin'
import type { CanvasLayerProps } from '../canvas/layers'
import type { Rect } from '../screen/hit'
import { canvasPins, pinnedThreads, stagePins, type PinPlace } from './pins'
import { pinAuthor, pinName } from './threads'
import { openComments, useCommentsView } from './view'

/**
 * Comment pins: one for each open thread where it is pinned, with the face of the person who
 * started it. A press opens the thread in the Comments panel. The thread open in the panel keeps
 * its pin while it is resolved, and its pin is marked.
 *
 * `CommentPinsLayer` draws them on the canvas, over frames and notes. `CommentPinsOverlay` draws
 * them over the screen on the Screen area's stage, at the frame's scale.
 */

function PinFor({ pin, x, y, open }: { pin: PinPlace; x: number; y: number; open: boolean }) {
  return (
    <Pin x={x} y={y} place={pin.place} index={pin.index} open={open}>
      <AvatarButton
        name={pinAuthor(pin.thread)}
        label={pinName(pin.thread)}
        size="sm"
        pressed={open}
        onClick={() => openComments({ thread: pin.thread.id })}
      />
    </Pin>
  )
}

/** The pins on the canvas: a layer of `CANVAS_LAYERS`. */
export function CommentPinsLayer({
  project,
  zoom,
  origin,
  frameBoxes,
  elementBoxes,
}: CanvasLayerProps) {
  const comments = useCommentsView()
  const shown = comments.open ? comments.thread : null
  const pins = canvasPins(project, pinnedThreads(project, shown), frameBoxes, elementBoxes)
  return (
    <CanvasLayer name="comment-pins">
      {pins.map((pin) => (
        <PinFor
          key={`${pin.thread.id}:${pin.frame ?? 'note'}`}
          pin={pin}
          x={origin.x + pin.x * zoom}
          y={origin.y + pin.y * zoom}
          open={pin.thread.id === shown}
        />
      ))}
    </CanvasLayer>
  )
}

export interface CommentPinsOverlayProps {
  project: Project
  /** The screen on the stage, and the state it is shown in (`null` for its first). */
  screen: string
  state: string | null
  /** The frame's scale and the page's width, as `ScreenFrame`'s overlay is given them. */
  scale: number
  width: number
  /** Where each element is drawn, in the page's pixels, by its lasting id (`screen/hit.ts`). */
  boxes: ReadonlyMap<string, Rect>
}

/** The pins over the screen on the stage, drawn in `ScreenFrame`'s overlay after the marks. */
export function CommentPinsOverlay({
  project,
  screen,
  state,
  scale,
  width,
  boxes,
}: CommentPinsOverlayProps) {
  const comments = useCommentsView()
  const shown = comments.open ? comments.thread : null
  const pins = stagePins(project, pinnedThreads(project, shown), screen, state, width, boxes)
  return (
    <>
      {pins.map((pin) => (
        <PinFor
          key={pin.thread.id}
          pin={pin}
          x={pin.x * scale}
          y={pin.y * scale}
          open={pin.thread.id === shown}
        />
      ))}
    </>
  )
}
