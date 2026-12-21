import { useEffect, useLayoutEffect, useRef } from 'react'

import { pictureBitmap } from './picture'
import styles from './darkroom.module.css'
import {
  ScreenFrame,
  type FrameDrawn,
  type FrameRequest,
  type ScreenFrameHandle,
} from './ScreenFrame'

/**
 * Where a canvas's still pictures are made: one screen frame, out of sight, that draws one frame's
 * screen after another and takes a picture of each. A frame document boots the whole vocabulary,
 * which takes far longer than drawing another screen in a document that has booted, so one
 * document makes every picture rather than one document for each.
 *
 * The owner hands it one job at a time and hears each picture, with where each element was drawn,
 * or `null` when the screen could not be pictured. A new job replaces the one in hand, whose
 * picture is then not heard. With no job the frame stays, booted, for the next.
 *
 * It is hidden from everyone and takes no focus or press, because what it draws is shown only as
 * the pictures it makes. Harness, because it holds another document.
 */
export interface DarkroomJob {
  /** The owner's name for the job, heard back with its picture. */
  key: string
  request: FrameRequest
  /** The frame's window, in CSS pixels. */
  width: number
  height: number
}

export interface DarkroomPicture {
  bitmap: ImageBitmap
  layout: FrameDrawn['layout']
}

export interface DarkroomProps {
  job: DarkroomJob | null
  onPicture: (key: string, picture: DarkroomPicture | null) => void
  /** The address of the screen page. */
  src?: string
}

/** How long a job may take before it is given up, in case the frame never answers. */
const GIVE_UP_MS = 15_000

export function Darkroom({ job, onPicture, src }: DarkroomProps) {
  const frame = useRef<ScreenFrameHandle>(null)
  const held = useRef(job)
  const heard = useRef(onPicture)
  useLayoutEffect(() => {
    held.current = job
    heard.current = onPicture
  })

  // A job that never draws is given up, so the next can start.
  useEffect(() => {
    if (job === null) return
    const key = job.key
    const timer = window.setTimeout(() => {
      if (held.current?.key === key) heard.current(key, null)
    }, GIVE_UP_MS)
    return () => window.clearTimeout(timer)
  }, [job])

  const onDrawn = (drawn: FrameDrawn) => {
    const now = held.current
    const handle = frame.current
    if (now === null || handle === null) return
    const { key, width, height } = now
    handle
      .snapshot()
      .then((shot) => pictureBitmap(shot.svg, width, height))
      .then(
        (bitmap) => {
          if (held.current?.key !== key) {
            bitmap.close()
            return
          }
          heard.current(key, { bitmap, layout: drawn.layout })
        },
        () => {
          if (held.current?.key === key) heard.current(key, null)
        },
      )
  }

  return (
    <div className={styles.darkroom} aria-hidden="true" inert>
      <ScreenFrame
        ref={frame}
        request={job?.request ?? null}
        device={job?.width ?? 390}
        height={job?.height ?? 844}
        fit="none"
        title="A screen drawn for its picture"
        {...(src === undefined ? {} : { src })}
        onDrawn={onDrawn}
      />
    </div>
  )
}
