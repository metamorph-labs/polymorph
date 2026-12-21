import type { CSSProperties, PointerEvent } from 'react'

import { arrowhead, roundedPath, type Point } from './arrow-path'
import styles from './arrow-lines.module.css'

/**
 * The flow arrows on the canvas: each a line from where it starts to the frame it ends at, with a
 * dot where it starts and a head where it ends, in the info tone. The lines are drawn in canvas
 * units, inside the canvas's transform, and every width and size is divided by `zoom`, so each
 * keeps its size on screen at every zoom.
 *
 * A press on a line selects its arrow, and with Shift adds it to what is selected or takes it
 * out. The press stops here, so the canvas does not pan or clear its selection. The lines are for
 * a pointer: the inspector's "When pressed" and the canvas's list of arrows (`FollowArrows`) offer
 * the same by keyboard, so the drawing is hidden from assistive technology.
 *
 * Harness, because no member draws lines over the canvas.
 */

export interface ArrowLine {
  /** Unique among the lines: an arrow is drawn once from each frame it leaves. */
  key: string
  /** The arrow's lasting id. */
  id: string
  points: readonly Point[]
  selected: boolean
}

export interface ArrowLinesProps {
  /** The canvas's scale, so the marks keep their size on screen. */
  zoom: number
  lines: readonly ArrowLine[]
  /** A press on an arrow; `extend` when Shift was held. */
  onPress: (id: string, extend: boolean) => void
}

/** The radius of a line's corners, and the size of its dot and head, in screen pixels. */
const CORNER = 12
const DOT = 3.5
const HEAD = 10
/** Room around the lines for the head and the wide line that takes presses, in screen pixels. */
const ROOM = 16

export function ArrowLines({ zoom, lines, onPress }: ArrowLinesProps) {
  const points = lines.flatMap((line) => line.points)
  if (points.length === 0) return null
  const room = ROOM / zoom
  const left = Math.min(...points.map((point) => point.x)) - room
  const top = Math.min(...points.map((point) => point.y)) - room
  const width = Math.max(...points.map((point) => point.x)) + room - left
  const height = Math.max(...points.map((point) => point.y)) + room - top

  const press = (id: string) => (event: PointerEvent<SVGPathElement>) => {
    if (event.button !== 0) return
    event.stopPropagation()
    event.preventDefault()
    onPress(id, event.shiftKey)
  }

  return (
    <svg
      className={styles.lines}
      style={{ left, top, width, height, '--pm-arrow-scale': String(1 / zoom) } as CSSProperties}
      viewBox={`${String(left)} ${String(top)} ${String(width)} ${String(height)}`}
      aria-hidden="true"
      data-arrows=""
    >
      {lines.map((line) => {
        const path = roundedPath(line.points, CORNER / zoom)
        const head = arrowhead(line.points, HEAD / zoom)
        const start = line.points[0] as Point
        return (
          <g
            key={line.key}
            className={styles.arrow}
            data-arrow={line.id}
            data-selected={line.selected ? '' : undefined}
          >
            {line.selected ? <path className={styles.halo} d={path} /> : null}
            <path className={styles.line} d={path} />
            <circle className={styles.dot} cx={start.x} cy={start.y} r={DOT / zoom} />
            <polygon
              className={styles.head}
              points={head.map((point) => `${String(point.x)},${String(point.y)}`).join(' ')}
            />
            <path className={styles.hit} d={path} onPointerDown={press(line.id)} />
          </g>
        )
      })}
    </svg>
  )
}
