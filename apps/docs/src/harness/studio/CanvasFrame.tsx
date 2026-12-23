import { useLayoutEffect, useRef, type ReactNode } from 'react'

import styles from './canvas-frame.module.css'
import { ScreenFrame, type FrameDrawn, type FrameRequest } from './ScreenFrame'

/**
 * The frames on a canvas, and one frame: a screen's window at its own size, at its place on the
 * canvas, in canvas units (the frame's own CSS pixels at zoom 1), drawn under the canvas's
 * transform. Harness, because no member draws another document, or a picture of one, at a place
 * on a surface that pans.
 *
 * A frame shows what its owner gives it: the screen drawn live in a screen frame, a still picture
 * of it as a bitmap, both while the live frame loads over its picture, or neither, for a frame
 * the canvas has not drawn yet, which is a plain sheet a step darker than a drawn one. The screen inside is inert: a press on a frame is the canvas's, to
 * select and move it, and no control of the screen is a stop of the page's tab order.
 *
 * The list is the canvas's list of frames for assistive technology: each frame is an item named
 * by its screen and how it is shown, and its id is the one the canvas names as active.
 */
export function FrameList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul className={styles.list} aria-label={label}>
      {children}
    </ul>
  )
}

export interface CanvasFrameProps {
  /** The frame's own name, handed back with what its screen frame says. */
  frame: string
  /** The item's id, which the canvas names as its active item. */
  id: string
  /** What a screen reader says of it: "Sign in, phone, selected". */
  label: string
  /** Its place and size on the canvas, in canvas units. */
  box: { x: number; y: number; width: number; height: number }
  /** What the screen frame draws, live, or `null` for no live frame. */
  request: FrameRequest | null
  /** The live frame's name, which its document is given. */
  title: string
  /** Whether the live frame has drawn, so it is shown in place of the picture. */
  drawn: boolean
  /** A still picture of the screen, shown until the live frame has drawn. */
  picture: ImageBitmap | null
  /** Each time the live frame has drawn or patched what it was sent. */
  onDrawn?: (frame: string, drawn: FrameDrawn) => void
  /** Where each element of the live frame is, each time it says. */
  onLayout?: (frame: string, drawn: FrameDrawn) => void
}

export function CanvasFrame({
  frame,
  id,
  label,
  box,
  request,
  title,
  drawn,
  picture,
  onDrawn,
  onLayout,
}: CanvasFrameProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  // The picture is drawn into the frame's own canvas each time it changes. The canvas is as large
  // as the bitmap and scaled to the frame by its stylesheet.
  useLayoutEffect(() => {
    const element = canvas.current
    if (element === null || picture === null) return
    element.width = picture.width
    element.height = picture.height
    element.getContext('2d')?.drawImage(picture, 0, 0)
  }, [picture])
  return (
    <li
      id={id}
      className={styles.frame}
      aria-label={label}
      data-waiting={picture === null && !drawn ? '' : undefined}
      style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
    >
      {request === null ? null : (
        <div className={styles.live} inert data-drawn={drawn ? '' : undefined}>
          <ScreenFrame
            request={request}
            device={box.width}
            height={box.height}
            fit="none"
            title={title}
            onDrawn={(answer) => onDrawn?.(frame, answer)}
            onLayout={(answer) => onLayout?.(frame, answer)}
          />
        </div>
      )}
      {picture === null ? null : (
        <canvas
          ref={canvas}
          className={styles.picture}
          aria-hidden="true"
          data-shown={request === null || !drawn ? '' : undefined}
        />
      )}
    </li>
  )
}
