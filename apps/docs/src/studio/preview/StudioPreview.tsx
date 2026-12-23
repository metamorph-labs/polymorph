import type { Screen, ScreenElement } from '@polymorph/project'
import { EmptyState, Switch, toast } from '@polymorph/react-ui'
import { useEffect, useMemo, useRef, useState } from 'react'

import { useOnePanelAtATime } from '../../harness/studio/StudioLayout'
import { PreviewStage } from '../../harness/studio/PreviewStage'
import type { FrameDrawn, ScreenFrameHandle } from '../../harness/studio/ScreenFrame'
import { StageHint } from '../../harness/studio/StageHint'
import { StageMarks, type StageDrop } from '../../harness/studio/StageMarks'
import { BackToCanvas } from '../canvas/BackToCanvas'
import { carryNodes } from '../drag/carry'
import { DragLayer } from '../drag/DragLayer'
import { cancelDrop, finishDrop } from '../drag/finish'
import { NewScreenButton } from '../templates/NewScreenButton'
import { stageModel } from '../drag/model'
import { startPointerDrag } from '../drag/pointer'
import { locate, markOf } from '../drag/stage'
import { useCarry, slotDragStore, type DropSurface } from '../drag/store'
import { multiline, textEdit } from '../screen/commands'
import { CommentPinsOverlay } from '../comments/CommentPins'
import { boxesOf, nodeAt, reachable, type Rect } from '../screen/hit'
import {
  addressedPlace,
  depths,
  namesById,
  placesById,
  shownScreen,
  textTarget,
} from '../screen/layers'
import { memberWords } from '../screen/names'
import { endOpen } from '../shell/panels'
import type { StudioSlotProps } from '../shell/slots'
import { ScreenPreview, type PreviewView } from './ScreenPreview'

/** The named device nearest a width the view holds, for a preview that draws named devices. */
function namedDevice(device: StudioSlotProps['view']['device']): PreviewView['device'] {
  if (typeof device !== 'number') return device
  if (device < 600) return 'phone'
  return device < 1100 ? 'tablet' : 'desktop'
}

/** Whether a screen is a layout with nothing in it, as an empty screen starts. */
const startsEmpty = ({ root }: Screen): boolean =>
  'component' in root &&
  ['Stack', 'Inline', 'Grid'].includes((root as ScreenElement).component) &&
  ((root as ScreenElement).children ?? []).length === 0

/** Under the screen, while what is selected is not drawn on it. */
const unseenWords = (name: string) =>
  `${name} isn’t showing right now. A dialog or a menu shows once it opens, and some parts show only in another state or once they hold something.`

/**
 * The screen on show, drawn whole in its frame, with Studio's marks over it: the stage a designer
 * selects on. A press selects the element under the pointer and Shift adds it or takes it out; a
 * press beside the screen selects the screen itself; a double press edits the element's text where
 * it is drawn. "Try it" lets presses reach the screen instead, to use it as a person would.
 *
 * The screen, its state, the device, the mode and the direction are the view's, so looking at
 * another screen is no change to save or to undo. So are the selection and what is under the
 * pointer, which the layers share.
 *
 * The stage takes drops: it is a drop surface (`drag/store.ts`) that says which lawful spot is
 * under the pointer, and it draws that spot over the screen while something is carried, by the
 * pointer or by the keys. A press held on an element and moved drags it, with the rest of the
 * selection when it is selected.
 */
export function StudioPreview(slot: StudioSlotProps) {
  const { project, view, setView, dispatch, writable, registry } = slot
  const onePanel = useOnePanelAtATime()
  const frame = useRef<ScreenFrameHandle>(null)
  const screen = shownScreen(project, view)
  const [drawn, setDrawn] = useState<{ screen: string; layout: FrameDrawn['layout'] } | null>(null)

  const shown: PreviewView = {
    screen: view.screen,
    state: view.state,
    device: namedDevice(view.device),
    mode: view.mode,
    dir: view.dir,
    views: view.views,
  }

  const allDepths = useMemo(
    () => (screen === null ? new Map<string, number>() : depths(screen, project)),
    [screen, project],
  )
  // What a press reaches: the screen's own elements, and inside a placed block once it is selected.
  const depth = useMemo(() => reachable(allDepths, view.selection), [allDepths, view.selection])
  const names = useMemo(
    () => (screen === null ? new Map<string, string>() : namesById(screen, project)),
    [screen, project],
  )
  const boxes = useMemo(
    () =>
      drawn === null || screen === null || drawn.screen !== screen.id
        ? new Map<string, Rect>()
        : boxesOf(drawn.layout),
    [drawn, screen],
  )

  // The stage as a drop surface: a point of the window over the screen, in the page's pixels,
  // and the lawful spot nearest it. It reads the latest screen and boxes through a ref, so it is
  // registered once.
  const store = slotDragStore(slot)
  const carry = useCarry(store)
  const marksLayer = useRef<HTMLDivElement>(null)
  const scaleNow = useRef(1)
  const latest = useRef({ screen, boxes, registry, slot })
  useEffect(() => {
    latest.current = { screen, boxes, registry, slot }
  })
  useEffect(() => {
    const surface: DropSurface = {
      locate(clientX, clientY, carried) {
        const { screen: on, boxes: drawnBoxes, registry: vocabulary } = latest.current
        const layer = marksLayer.current
        if (on === null || layer === null || carried.screen !== on.id) return null
        const rect = layer.getBoundingClientRect()
        const inside =
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
        if (!inside) return null
        const scale = scaleNow.current
        return locate(stageModel(on, drawnBoxes, carried, vocabulary), {
          x: (clientX - rect.left) / scale,
          y: (clientY - rect.top) / scale,
        })
      },
    }
    store.surfaces.add(surface)
    return () => {
      store.surfaces.delete(surface)
    }
  }, [store])

  // Where what is carried would go on this screen, as the marks draw it.
  const drop = useMemo<StageDrop | null>(() => {
    if (carry === null || screen === null || carry.screen !== screen.id) return null
    const model = stageModel(screen, boxes, carry, registry)
    const spot = carry.spot
    return {
      mark: spot === null ? null : markOf(model, spot),
      parent: spot === null ? null : (boxes.get(spot.parent) ?? null),
      refused: carry.refusedAt === null ? null : (boxes.get(carry.refusedAt) ?? null),
    }
  }, [carry, screen, boxes, registry])

  // An edit in place, asked for by the layers or by a double press on the stage.
  const editing = useRef<string | null>(null)
  useEffect(() => {
    const id = view.editing
    if (id === null || editing.current !== null || screen === null) return
    const place = placesById(screen).get(id) ?? addressedPlace(project, screen, id)
    const element =
      place !== undefined && 'component' in place.node ? (place.node as ScreenElement) : null
    const target = element === null ? null : textTarget(element)
    const handle = frame.current
    if (element === null || target === null || handle === null || !writable) {
      setView({ editing: null })
      if (element !== null && target === null) {
        toast({
          tone: 'info',
          title: `${memberWords(element.component)} shows no text of its own`,
          description: 'Change what it shows in the inspector.',
        })
      }
      return
    }
    editing.current = id
    const before = document.activeElement
    const done = (text: string | null) => {
      editing.current = null
      setView({ editing: null })
      if (text !== null) {
        const step = textEdit(screen, element, target, text)
        if (step !== null) dispatch(step.ops, { label: step.label })
      }
      // Focus leaves the frame: back to where it was, or to the page.
      if (before instanceof HTMLElement && before !== document.body && before.isConnected) {
        before.focus()
      } else if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur()
      }
    }
    handle
      .edit(id, target.text, multiline(element.component))
      .then(done)
      .catch(() => {
        done(null)
        toast({
          tone: 'info',
          title: 'This text isn’t on the screen right now',
          description: 'Change it in the inspector.',
        })
      })
  }, [view.editing, screen, project, writable, dispatch, setView])

  const selecting = (view.pointer === 'select' && view.editing === null) || drop !== null
  const selected = view.selection.flatMap((id) => {
    const rect = boxes.get(id)
    return rect === undefined ? [] : [{ id, rect, name: names.get(id) ?? '' }]
  })
  // Selected and drawn nowhere: a dialog that is closed, or a component with nothing to show yet.
  const lone = view.selection.length === 1 ? view.selection[0] : undefined
  const unseen =
    lone !== undefined && drawn?.screen === screen?.id && names.has(lone) && !boxes.has(lone)
      ? names.get(lone)
      : undefined
  const empty = screen !== null && startsEmpty(screen)
  const hovered =
    view.hover === null || view.selection.includes(view.hover)
      ? null
      : (boxes.get(view.hover) ?? null)

  return (
    <>
      <PreviewStage
        startPanel={view.panels.design}
        endPanel={endOpen(view.panels, onePanel, view.area)}
        onEmptyPress={() => {
          if (view.pointer === 'select') setView({ selection: [] })
        }}
      >
        <ScreenPreview
          project={project}
          view={shown}
          onViewChange={(next) => setView(next)}
          frameRef={frame}
          height="page"
          onLayout={(next) => {
            if (screen !== null) setDrawn({ screen: screen.id, layout: next.layout })
          }}
          leading={<BackToCanvas {...slot} />}
          {...(unseen === undefined ? {} : { note: unseenWords(unseen) })}
          emptyAction={<NewScreenButton {...slot} main />}
          screenAction={<NewScreenButton {...slot} iconOnly />}
          onSelectElement={(id) => setView({ selection: [id], pointer: 'select' })}
          controls={
            <Switch
              label="Try it"
              checked={view.pointer === 'try'}
              onCheckedChange={(on) => setView({ pointer: on ? 'try' : 'select', hover: null })}
            />
          }
          overlay={({ scale, width }) => {
            scaleNow.current = scale
            return (
              <>
                <StageMarks
                  ref={marksLayer}
                  scale={scale}
                  drop={drop}
                  active={selecting}
                  hovered={selecting ? hovered : null}
                  selected={view.pointer === 'select' ? selected : []}
                  nodeAt={(x, y) => nodeAt(boxes, depth, x, y)}
                  // Hover names a node of the screen's own; inside a block it is the placement.
                  onHover={(id) =>
                    setView({ hover: id === null ? null : (id.split('/')[0] ?? id) })
                  }
                  onPress={(id, extend) => {
                    // A press on the screen takes focus from the control that had it, as a press on
                    // the page would, so the page's keys act on what it selects: Space picks it up
                    // rather than pressing a button pressed before.
                    if (
                      document.activeElement instanceof HTMLElement &&
                      document.activeElement !== document.body
                    ) {
                      document.activeElement.blur()
                    }
                    if (id === null) {
                      if (!extend) setView({ selection: [] })
                      return
                    }
                    if (!extend) setView({ selection: [id] })
                    else if (view.selection.includes(id)) {
                      setView({ selection: view.selection.filter((each) => each !== id) })
                    } else setView({ selection: [...view.selection, id] })
                  }}
                  onOpen={(id) => setView({ selection: [id], editing: id })}
                  onDragStart={(id, event) => {
                    if (!writable) return
                    const ids = view.selection.includes(id) ? view.selection : [id]
                    const picked = carryNodes(slot, ids)
                    if (!picked.ok) {
                      toast({ tone: 'info', title: picked.reason })
                      return
                    }
                    startPointerDrag(
                      store,
                      picked.carry,
                      {
                        pointerId: event.pointerId,
                        clientX: event.clientX,
                        clientY: event.clientY,
                        target: event.currentTarget,
                      },
                      {
                        onDrop: (dropped) => finishDrop(latest.current.slot, store, dropped),
                        onCancel: (dropped) => cancelDrop(store, dropped),
                      },
                    )
                  }}
                />
                {empty && carry === null ? (
                  <StageHint>
                    <EmptyState
                      icon="add"
                      title="Start this screen"
                      description="Find a component under Add. Press it to put it here, or drag it in."
                    />
                  </StageHint>
                ) : null}
                {screen === null ? null : (
                  <CommentPinsOverlay
                    project={project}
                    screen={screen.id}
                    state={view.state}
                    scale={scale}
                    width={width}
                    boxes={boxes}
                  />
                )}
              </>
            )
          }}
        />
      </PreviewStage>
      <DragLayer store={store} project={project} state={view.state} />
    </>
  )
}
