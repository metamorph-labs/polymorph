import type { ReactNode } from 'react'

import styles from './canvas-marks.module.css'

/**
 * The marks Studio draws over the frames on its canvas, in the canvas's own pixels, so they keep
 * their size at every zoom: each frame's name over its top left corner, the outline of the frame
 * under the pointer and of each one selected, each group's outline and name, the box a drag across
 * the empty canvas selects with, and the lines a moved frame lines up on.
 *
 * The marks take no press and are hidden from assistive technology: the canvas finds what a press
 * lands on from the frames' boxes, and its list of frames and its live region say the same in
 * words. What the owner draws beside the selected frame's name, its menu, takes presses and focus.
 * Harness, because no member draws outlines over another document at a place on a surface that
 * pans.
 */

/** A box in the canvas's own pixels, from its top left corner. */
export interface MarkBox {
  x: number
  y: number
  width: number
  height: number
}

export interface CanvasMarksProps {
  /** The frames in view. */
  frames: readonly {
    id: string
    box: MarkBox
    name: string
    selected: boolean
    hovered: boolean
  }[]
  /** The groups in view: the box around their frames. */
  groups: readonly { id: string; box: MarkBox; name: string; selected: boolean }[]
  /** The box a drag across the empty canvas selects with, while it lasts. */
  marquee: MarkBox | null
  /** Lines a moved frame lines up on: across at a height, or down at a distance from the left. */
  guides?: readonly { axis: 'x' | 'y'; at: number }[]
  /** What is drawn after the name of one frame: its menu. */
  menu?: { frame: string; node: ReactNode } | null
}

/** The least width a frame's name is drawn at; a frame drawn smaller shows its outline alone. */
const NAMED_FROM = 24

export function CanvasMarks({
  frames,
  groups,
  marquee,
  guides = [],
  menu = null,
}: CanvasMarksProps) {
  const menuFrame = menu === null ? undefined : frames.find((frame) => frame.id === menu.frame)
  return (
    <>
      <div className={styles.marks} aria-hidden="true">
        {groups.map((group) => (
          <div
            key={group.id}
            className={styles.group}
            data-selected={group.selected ? '' : undefined}
            style={place(group.box)}
          >
            {group.box.width >= NAMED_FROM ? (
              <span className={styles.groupName}>{group.name}</span>
            ) : null}
          </div>
        ))}
        {frames.map((frame) => (
          <div
            key={frame.id}
            className={styles.frame}
            data-selected={frame.selected ? '' : undefined}
            data-hovered={frame.hovered && !frame.selected ? '' : undefined}
            data-menu={menuFrame?.id === frame.id ? '' : undefined}
            data-mark={frame.id}
            style={place(frame.box)}
          >
            {frame.box.width >= NAMED_FROM ? (
              <span className={styles.name}>{frame.name}</span>
            ) : null}
          </div>
        ))}
        {guides.map((guide) => (
          <div
            key={`${guide.axis}${String(guide.at)}`}
            className={styles.guide}
            data-axis={guide.axis}
            style={guide.axis === 'x' ? { left: guide.at } : { top: guide.at }}
          />
        ))}
        {marquee === null ? null : (
          <div className={styles.marquee} data-mark="marquee" style={place(marquee)} />
        )}
      </div>
      {menu === null || menuFrame === undefined ? null : (
        <div
          className={styles.menu}
          style={{ left: menuFrame.box.x + menuFrame.box.width, top: menuFrame.box.y }}
        >
          {menu.node}
        </div>
      )}
    </>
  )
}

const place = (box: MarkBox) => ({
  left: box.x,
  top: box.y,
  width: Math.max(box.width, 0),
  height: Math.max(box.height, 0),
})
