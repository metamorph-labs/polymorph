import type { Frame } from '@polymorph/project'
import { useMemo } from 'react'

import type { CanvasLayerProps } from '../canvas/layers'
import type { KeyCommand } from '../shell/commands'
import { typingIn } from '../shell/keys'
import { canvasSelection, selectOnCanvas, selectedArrows } from './canvas-selection'
import { drawnArrows, frameBox, removeArrows, type Box } from './flows'
import { ArrowLines, type ArrowLine } from '../../harness/studio/ArrowLines'
import { arrowPath } from './route'

/**
 * The flow arrows over the canvas's frames: each arrow from its element, in every frame of its
 * screen whose state shows the element, to the nearest frame of the screen it opens (preferring
 * one that shows the state it opens in). It starts at the element's box in a live frame, and at
 * the frame's edge in a still picture, which has no boxes. It runs around the frames between
 * (`route.ts`).
 *
 * A press on an arrow selects it on the canvas; Shift adds it or takes it out. A selected arrow
 * is removed with Delete or Backspace (`ARROW_KEYS`), or from the inspector.
 */
export function ArrowsLayer({
  project,
  view,
  setView,
  zoom,
  origin,
  frameBoxes,
  elementBoxes,
}: CanvasLayerProps) {
  const lines = useMemo(() => {
    const boxOf = (frame: Frame): Box => frameBoxes.get(frame.id) ?? frameBox(frame)
    const frames = project.canvas.frames.map(boxOf)
    return drawnArrows(project, boxOf).flatMap(({ arrow, from, to }) => {
      if (to === null) return []
      const fromBox = boxOf(from)
      const start = elementBoxes(from.id)?.get(arrow.from.element) ?? fromBox
      return [
        {
          key: `${arrow.id}:${from.id}`,
          id: arrow.id,
          points: arrowPath({ start, from: fromBox, to: boxOf(to), frames }),
        },
      ]
    })
  }, [project, frameBoxes, elementBoxes])

  // The layer is drawn over the canvas's viewport, outside its transform (`canvas/layers.ts`), so
  // each point routed in canvas units is drawn at `origin + point × zoom`.
  const selected = new Set(selectedArrows(view))
  const shown: ArrowLine[] = lines.map((line) => ({
    ...line,
    points: line.points.map((point) => ({
      x: origin.x + point.x * zoom,
      y: origin.y + point.y * zoom,
    })),
    selected: selected.has(line.id),
  }))

  return (
    <ArrowLines
      zoom={1}
      lines={shown}
      onPress={(id, extend) => {
        const held = canvasSelection(view)
        if (!extend) {
          setView(selectOnCanvas([id]))
          return
        }
        setView(
          selectOnCanvas(held.includes(id) ? held.filter((each) => each !== id) : [...held, id]),
        )
      }}
    />
  )
}

/**
 * Delete or Backspace removes the arrows selected on the canvas, as one step, and takes them out
 * of the selection. It leaves the key alone while the person types, and while no arrow is
 * selected.
 */
export const ARROW_KEYS: KeyCommand = {
  id: 'arrows',
  run(keys, target, slot) {
    if (keys.key !== 'Delete' && keys.key !== 'Backspace') return false
    if (keys.metaKey || keys.ctrlKey || keys.altKey || typingIn(target)) return false
    const ids = selectedArrows(slot.view)
    if (ids.length === 0 || !slot.writable) return false
    const edit = removeArrows(slot.project, ids)
    if (edit === null) return false
    const result = slot.dispatch(edit.ops, { label: edit.label })
    if (result.ok) {
      slot.setView(selectOnCanvas(canvasSelection(slot.view).filter((id) => !ids.includes(id))))
    }
    return true
  },
}
