import { Button, EmptyState, Tour } from '@polymorph/react-ui'
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react'

import { Announcer } from '../../harness/studio/Announcer'
import { Canvas } from '../../harness/studio/Canvas'
import { CanvasFrame, FrameList } from '../../harness/studio/CanvasFrame'
import { CanvasMarks } from '../../harness/studio/CanvasMarks'
import { Darkroom, type DarkroomJob, type DarkroomPicture } from '../../harness/studio/Darkroom'
import { DEVICES, type FrameDrawn, type FrameRequest } from '../../harness/studio/ScreenFrame'
import { stepZoom, zoomAt, type CanvasView, type ViewPoint } from '../../harness/studio/view'
import type { Rect } from '../screen/hit'
import type { StudioSlotProps } from '../shell/slots'
import { NewScreenButton } from '../templates/NewScreenButton'
import { frameViews } from '../views/views'
import { moveFrames } from './arrange'
import { frameModes, letLoad, pictureOrder, REST_MS, STILL_MARGIN } from './budget'
import { FrameMenu } from './FrameMenu'
import { frameEveryScreen, unframed } from './framing'
import {
  between,
  bounds,
  fitView,
  frameBox,
  holds,
  onCanvas,
  onScreen,
  overlaps,
  revealView,
  shownArea,
  type Size,
} from './geometry'
import { CANVAS_LAYERS } from './layers'
import { openFrame } from './open'
import { readingOrder, stepFor, stepTo } from './order'
import { frameRequests } from './requests'
import { addedBoxes, arrange, hearCanvas } from './run'
import { liveCanvasSelection, selectedFrames } from './selection'
import { lineUp, type Guide } from './snap'
import { canvasSpace, snapped } from './space'
import { count, frameName, frameWords } from './words'
import { ZoomControls } from './ZoomControls'
import { TOUR_TARGETS } from '../commands/tour'

/**
 * The Canvas area: every frame of the project's canvas, each a screen shown at a size, in a state,
 * light or dark, and in a system, laid out on a surface that pans and zooms. A designer selects
 * frames with a press, Shift and a box dragged across the canvas, moves them by dragging, opens one
 * with a double press or Enter, and arranges them from the frame's menu, the inspector and the
 * keys (`commands.ts`). The layers other parts of Studio draw (`layers.ts`) are drawn over the
 * frames, outside the canvas's transform, each filling the canvas.
 *
 * Frames are drawn within a budget (`budget.ts`): live while in view and seen at half their size
 * or more, as a still picture otherwise, and not at all far from view. Nothing loads and no
 * picture is made while the view moves; the work starts once it has rested.
 *
 * The canvas's place is held here while it moves and written to the view once it rests, so the
 * canvas opens again where it was left. A view with no place yet shows every frame.
 */

/** How far a press moves, in screen pixels, before it is a drag. */
const DRAG_FROM = 3

/**
 * How far a group's outline is drawn round its frames: four grid steps of the standard space at
 * the view's zoom, in screen pixels, between 4 and 24, so groups placed near each other keep
 * apart as the canvas zooms out.
 */
const groupPad = (zoom: number) => Math.min(24, Math.max(4, 32 * zoom))

/** The room a frame's name takes over its frame, in screen pixels, which a group's outline clears. */
const NAME_ROOM = 20

/** The room over the top frames for a group's name and a frame's, in screen pixels. */
const LABEL_ROOM = 44

/** The room under the frames for the canvas's controls, in screen pixels. */
const CONTROLS_ROOM = 56

/** A group's outline on screen, round the box of its frames on screen. */
const groupOutline = (box: Rect, zoom: number): Rect => {
  const pad = groupPad(zoom)
  return {
    x: box.x - pad,
    y: box.y - pad - NAME_ROOM,
    width: box.width + pad * 2,
    height: box.height + pad * 2 + NAME_ROOM,
  }
}

const DESCRIPTION =
  'Press a frame to select it, drag it to move it, or drag across the canvas to select several. Double-click a frame, or press Enter, to open its screen. The arrow keys move between frames, and Option or Alt with the arrow keys moves the selected ones. Hold Space and drag, or scroll, to move around. Scroll with Control or Command held, or press plus and minus, to zoom, and press Shift 1 to see every frame.'

/** How near, in screen pixels, a dragged frame's edge or middle comes to another's to line up on it. */
const LINE_UP_REACH = 6

type Gesture =
  | {
      kind: 'move'
      pointer: number
      from: ViewPoint
      zoom: number
      ids: ReadonlySet<string>
      box: Rect
      moved: boolean
      /** How far the frames have been dragged, in canvas units, snapped. */
      dx: number
      dy: number
      /** The frame pressed, which becomes the selection when the press does not drag. */
      pressed: string | null
    }
  | { kind: 'select'; pointer: number; from: ViewPoint; base: string[]; moved: boolean }

interface Held {
  request: FrameRequest
  bitmap: ImageBitmap
}

const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>) =>
  a.size === b.size && [...a].every((id) => b.has(id))

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, index) => id === b[index])

const NO_PLACE: CanvasView = { x: 0, y: 0, zoom: 1 }

/**
 * The first frame, in the order given, whose picture is missing or shows what it no longer is. A
 * picture that could not be made is not asked for again until what it shows changes.
 */
function pictureWanted(
  order: readonly string[],
  requests: ReadonlyMap<string, FrameRequest | null>,
  boxes: ReadonlyMap<string, Rect>,
  pictures: ReadonlyMap<string, Held>,
  failed: ReadonlyMap<string, FrameRequest>,
): { frame: string; request: FrameRequest; width: number; height: number } | null {
  for (const id of order) {
    const request = requests.get(id) ?? null
    const box = boxes.get(id)
    if (request === null || box === undefined) continue
    if (pictures.get(id)?.request === request || failed.get(id) === request) continue
    return { frame: id, request, width: box.width, height: box.height }
  }
  return null
}

const ShownFrame = memo(CanvasFrame)

export function CanvasArea(slot: StudioSlotProps) {
  const { project, view, setView, writable } = slot
  const frames = project.canvas.frames
  const selection = useMemo(
    () => liveCanvasSelection(project, view.canvasSelection),
    [project, view.canvasSelection],
  )
  const prefix = useId()
  const itemId = useCallback((frame: string) => `${prefix}${frame}`, [prefix])
  const host = useRef<HTMLDivElement>(null)

  const [size, setSize] = useState<Size | null>(null)
  const [place, setPlace] = useState<CanvasView | null>(view.canvas)
  const [rest, setRest] = useState<CanvasView | null>(view.canvas)
  const [drag, setDrag] = useState<{
    ids: ReadonlySet<string>
    dx: number
    dy: number
    guides: readonly Guide[]
  } | null>(null)
  const [marquee, setMarquee] = useState<Rect | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [saying, setSaying] = useState({ key: 0, words: '' })
  const say = useCallback((words: string) => setSaying((was) => ({ key: was.key + 1, words })), [])

  // The frames' boxes, and those being dragged where the drag has them.
  const boxes = useMemo(() => new Map(frames.map((frame) => [frame.id, frameBox(frame)])), [frames])
  const shownBoxes = useMemo<ReadonlyMap<string, Rect>>(() => {
    if (drag === null) return boxes
    return new Map(
      [...boxes].map(([id, box]) => [
        id,
        drag.ids.has(id) ? { ...box, x: box.x + drag.dx, y: box.y + drag.dy } : box,
      ]),
    )
  }, [boxes, drag])
  const placed = useMemo(
    () =>
      frames.map((frame) => ({ id: frame.id, box: shownBoxes.get(frame.id) ?? frameBox(frame) })),
    [frames, shownBoxes],
  )

  /**
   * The part of the canvas no panel covers, in the canvas's own pixels: where a view that fits or
   * reveals frames puts them. Read from the page, so only in a handler.
   */
  const room = (measured: Size | null = size): Rect => {
    const viewport = host.current?.querySelector('[aria-roledescription="canvas"]')
    const whole = { x: 0, y: 0, width: measured?.width ?? 0, height: measured?.height ?? 0 }
    if (viewport === null || viewport === undefined) return whole
    const box = viewport.getBoundingClientRect()
    let start = 0
    let end = box.width
    let top = LABEL_ROOM
    // A panel is beside the canvas, or in the element the tour points at round it.
    const panels = host.current?.parentElement?.querySelectorAll<HTMLElement>(
      ':scope > section, :scope > span > section',
    )
    for (const panel of panels ?? []) {
      if (panel.hidden) continue
      const covered = panel.getBoundingClientRect()
      if (covered.width === 0) continue
      // Folded to its header, a panel covers a strip at the top and nothing beside it.
      if (covered.height < box.height / 4) {
        top = Math.max(top, covered.bottom - box.top + LABEL_ROOM)
        continue
      }
      if (covered.width > box.width / 2) continue
      if (panel.dataset.edge === 'end') end = Math.min(end, covered.left - box.left)
      else start = Math.max(start, covered.right - box.left)
    }
    // Over the frames are their names and their group's, and under them the canvas's controls.
    const down = { y: top, height: Math.max(0, box.height - top - CONTROLS_ROOM) }
    return end - start < box.width / 3
      ? { x: 0, width: box.width, ...down }
      : { x: start, width: end - start, ...down }
  }

  /** The view that shows the whole of a box in the room. */
  const fitTo = (box: Rect | null, measured: Size | null = size): CanvasView => {
    const shown = room(measured)
    const fitted = fitView(box, shown)
    return { ...fitted, x: fitted.x + shown.x, y: fitted.y + shown.y }
  }

  /** The view that brings a box into the room, at the same zoom where it fits there. */
  const showing = (from: CanvasView, box: Rect): CanvasView => {
    const shown = room()
    if (box.width * from.zoom > shown.width || box.height * from.zoom > shown.height) {
      return fitTo(box)
    }
    const moved = revealView({ ...from, x: from.x - shown.x, y: from.y - shown.y }, box, shown)
    return { ...moved, x: moved.x + shown.x, y: moved.y + shown.y }
  }

  /** Moves the canvas at once, as a key or a command does: it rests where it lands. */
  const goTo = (next: CanvasView) => {
    setPlace(next)
    setRest(next)
    setView({ canvas: next })
  }

  // A canvas with no place yet shows every frame, once its size is known. The canvas measures
  // itself before the panels beside it can be read, and the frames would then open under them, so
  // it is placed once the page has committed, still before it is painted.
  const unplaced = place === null && size !== null
  useLayoutEffect(() => {
    if (!unplaced) return undefined
    let live = true
    queueMicrotask(() => {
      if (live) goTo(fitTo(bounds(frames.map(frameBox))))
    })
    return () => {
      live = false
    }
  })

  // The view rests once it has not moved for a while: then frames load, pictures are made, and
  // the place is written to the view.
  useEffect(() => {
    if (place === rest) return
    const timer = window.setTimeout(() => {
      setRest(place)
      if (place !== null) setView({ canvas: place })
    }, REST_MS)
    return () => window.clearTimeout(timer)
  }, [place, rest, setView])

  // Until it is placed, no frame is in view, so none has asked for its picture yet.
  const busy = place === null || place !== rest || drag !== null || marquee !== null

  // What the rest of the page asks: words to say, frames to bring into view.
  const showBoxes = useRef((_boxes: Rect[]) => {})
  const readBox = useRef((_box: Rect, _zoom: number) => {})
  useLayoutEffect(() => {
    showBoxes.current = (asked) => {
      const box = bounds(asked)
      if (place !== null && box !== null) goTo(showing(place, box))
    }
    readBox.current = (box, least) => {
      if (place === null) return
      if (place.zoom >= least) {
        goTo(showing(place, box))
        return
      }
      // The box's middle comes to the middle of the room, at the zoom asked for.
      const shown = room()
      goTo({
        zoom: least,
        x: shown.x + shown.width / 2 - (box.x + box.width / 2) * least,
        y: shown.y + shown.height / 2 - (box.y + box.height / 2) * least,
      })
    }
  })
  useEffect(
    () =>
      hearCanvas(setView, (request) => {
        if (request.kind === 'say') say(request.words)
        else if (request.kind === 'show') showBoxes.current(request.boxes)
        else readBox.current(request.box, request.zoom)
      }),
    [setView, say],
  )

  // Returning from a screen, focus comes back to the canvas, which it left with the frame opened.
  // A canvas drawn for the first time leaves focus where the page puts it.
  const returning = useRef(view.canvas !== null)
  useEffect(() => {
    if (!returning.current || document.activeElement !== document.body) return
    host.current
      ?.querySelector<HTMLElement>('[aria-roledescription="canvas"]')
      ?.focus({ preventScroll: true })
  }, [])

  // The frames' requests, each kept while nothing it is made from changes, with the views every
  // frame is seen through.
  const [keeper] = useState(frameRequests)
  const views = useMemo(() => frameViews(view.views), [view.views])
  const requests = useMemo(
    () => keeper.of(project, frames, views),
    [keeper, project, frames, views],
  )

  // Which frames are live: worked out once the view rests, a few loading at a time. The frames
  // live before keep their place over others that rank the same.
  const [allowed, setAllowed] = useState<ReadonlySet<string>>(() => new Set())
  const [drawn, setDrawn] = useState<ReadonlySet<string>>(() => new Set())
  const modes = useMemo(
    () => (rest === null || size === null ? null : frameModes(placed, rest, size, allowed)),
    [placed, rest, size, allowed],
  )
  if (!busy && modes !== null) {
    const wanted = modes.live.filter((id) => (requests.get(id) ?? null) !== null)
    const next = letLoad(wanted, allowed, drawn)
    if (!sameSet(next, allowed)) {
      setAllowed(next)
      setDrawn(new Set([...drawn].filter((id) => next.has(id))))
    }
  }

  const onDrawn = useCallback(
    (frame: string) => setDrawn((was) => (was.has(frame) ? was : new Set([...was, frame]))),
    [],
  )
  const [layouts, setLayouts] = useState<ReadonlyMap<string, FrameDrawn['layout']>>(() => new Map())
  const onLayout = useCallback(
    (frame: string, answer: FrameDrawn) =>
      setLayouts((was) => new Map(was).set(frame, answer.layout)),
    [],
  )

  // The still pictures, one for each frame, made one at a time while the view rests.
  const [pictures, setPictures] = useState<ReadonlyMap<string, Held>>(() => new Map())
  const [failed, setFailed] = useState<ReadonlyMap<string, FrameRequest>>(() => new Map())
  const [job, setJob] = useState<(DarkroomJob & { frame: string }) | null>(null)
  const jobs = useRef(0)
  const held = useRef({ job, pictures, failed })
  useLayoutEffect(() => {
    held.current = { job, pictures, failed }
  })
  const nextJob = useMemo(
    () =>
      busy || job !== null || modes === null || rest === null || size === null
        ? null
        : pictureWanted(
            pictureOrder(placed, modes.modes, rest, size),
            requests,
            boxes,
            pictures,
            failed,
          ),
    [busy, job, modes, rest, size, placed, requests, boxes, pictures, failed],
  )
  // A job is handed to the darkroom after the render that finds it.
  useEffect(() => {
    if (nextJob === null) return
    const timer = window.setTimeout(() => {
      jobs.current += 1
      setJob({ ...nextJob, key: `${nextJob.frame}:${String(jobs.current)}` })
    }, 0)
    return () => window.clearTimeout(timer)
  }, [nextJob])
  const onPicture = useCallback((key: string, picture: DarkroomPicture | null) => {
    const { job: current, pictures: known, failed: missed } = held.current
    if (current?.key !== key) {
      picture?.bitmap.close()
      return
    }
    if (picture === null) {
      setFailed(new Map(missed).set(current.frame, current.request))
    } else {
      known.get(current.frame)?.bitmap.close()
      setPictures(
        new Map(known).set(current.frame, { request: current.request, bitmap: picture.bitmap }),
      )
    }
    setJob(null)
  }, [])

  // A frame taken off the canvas lets go of its picture, and every picture goes with the canvas.
  useEffect(() => {
    const ids = new Set(frames.map((frame) => frame.id))
    const gone = [...held.current.pictures.keys()].filter((id) => !ids.has(id))
    if (gone.length === 0) return
    const timer = window.setTimeout(() => {
      const kept = new Map(held.current.pictures)
      for (const id of gone) {
        kept.get(id)?.bitmap.close()
        kept.delete(id)
      }
      setPictures(kept)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [frames])
  useEffect(() => {
    const owned = held
    return () => {
      for (const each of owned.current.pictures.values()) each.bitmap.close()
    }
  }, [])

  // Where each element a live frame drew is, in canvas units, for the layers.
  const elements = useMemo(() => {
    const made = new Map<string, ReadonlyMap<string, Rect>>()
    for (const [frame, layout] of layouts) {
      const box = shownBoxes.get(frame)
      if (box === undefined || !allowed.has(frame) || !drawn.has(frame)) continue
      made.set(
        frame,
        new Map(
          Object.entries(layout).map(([id, rect]) => [
            id,
            { x: box.x + rect.x, y: box.y + rect.y, width: rect.width, height: rect.height },
          ]),
        ),
      )
    }
    return made
  }, [layouts, shownBoxes, allowed, drawn])
  const elementBoxes = useCallback((frame: string) => elements.get(frame) ?? null, [elements])

  // What is selected, and the frame the keys move from.
  const direct = useMemo(() => new Set(selection), [selection])
  const focusFrame = useMemo(() => {
    for (const id of [...selection].reverse()) {
      if (boxes.has(id)) return id
      const group = project.canvas.groups.find((each) => each.id === id)
      if (group?.frames[0] !== undefined) return group.frames[0]
    }
    return null
  }, [selection, boxes, project.canvas.groups])

  /** Selects, and says what is selected. */
  const select = (next: string[], words?: string) => {
    setView({ canvasSelection: next })
    if (words !== undefined) say(words)
  }
  const selectedWords = (ids: readonly string[]) => {
    const [first] = ids
    if (first === undefined) return 'Nothing selected.'
    const frame = ids.length === 1 ? frames.find((each) => each.id === first) : undefined
    if (frame !== undefined) return `${frameWords(project, frame)}, selected.`
    const group =
      ids.length === 1 ? project.canvas.groups.find((each) => each.id === first) : undefined
    if (group !== undefined) return `The group ${group.name}, selected.`
    return `${count(ids.length, 'thing')} selected.`
  }

  /** The frame drawn at a point of the viewport, the topmost first. */
  const frameAt = (at: ViewPoint, from: CanvasView): string | null => {
    const point = onCanvas(at, from)
    for (let index = placed.length - 1; index >= 0; index -= 1) {
      const item = placed[index]
      if (item !== undefined && holds(item.box, point)) return item.id
    }
    return null
  }
  /** The group whose outline, round its frames, holds a point of the viewport. */
  const groupAt = (at: ViewPoint, from: CanvasView): string | null => {
    for (const group of [...project.canvas.groups].reverse()) {
      const box = bounds(group.frames.flatMap((id) => shownBoxes.get(id) ?? []))
      if (box !== null && holds(groupOutline(onScreen(box, from), from.zoom), at)) return group.id
    }
    return null
  }

  const open = (frame: string) => {
    const found = frames.find((each) => each.id === frame)
    if (found !== undefined && project.screens[found.screen] !== undefined) {
      openFrame(setView, found)
    }
  }

  // A press: on a frame it selects and drags it, on a group's outline the group, and on the
  // empty canvas it drags a box that selects what it touches.
  const gesture = useRef<Gesture | null>(null)
  const current = useRef({ slot, selection, place, placed })
  useLayoutEffect(() => {
    current.current = { slot, selection, place, placed }
  })

  const onPress = (event: PointerEvent<HTMLDivElement>, at: ViewPoint) => {
    if (place === null) return
    setMenuOpen(false)
    setHover(null)
    const additive = event.shiftKey
    const pressed = frameAt(at, place) ?? groupAt(at, place)
    if (pressed !== null) {
      const already = selectedFrames(project, selection).some((frame) => frame.id === pressed)
      const next = additive
        ? selection.includes(pressed)
          ? selection.filter((id) => id !== pressed)
          : [...selection, pressed]
        : direct.has(pressed) || already
          ? selection
          : [pressed]
      if (next !== selection) select(next, selectedWords(next))
      const ids = new Set(selectedFrames(project, next).map((frame) => frame.id))
      const box = bounds([...ids].flatMap((id) => boxes.get(id) ?? []))
      if (!writable || box === null || (additive && !next.includes(pressed))) return
      gesture.current = {
        kind: 'move',
        pointer: event.pointerId,
        from: { x: event.clientX, y: event.clientY },
        zoom: place.zoom,
        ids,
        box,
        moved: false,
        dx: 0,
        dy: 0,
        pressed: additive || next.length <= 1 ? null : pressed,
      }
    } else {
      if (!additive && selection.length > 0) select([])
      gesture.current = {
        kind: 'select',
        pointer: event.pointerId,
        from: at,
        base: additive ? selection : [],
        moved: false,
      }
    }
    const viewportBox = event.currentTarget.getBoundingClientRect()
    const onMove = (moved: globalThis.PointerEvent) => {
      const going = gesture.current
      if (going === null || going.pointer !== moved.pointerId) return
      if (going.kind === 'move') {
        const across = moved.clientX - going.from.x
        const down = moved.clientY - going.from.y
        if (!going.moved && Math.hypot(across, down) < DRAG_FROM) return
        going.moved = true
        const { grid } = canvasSpace(current.current.slot.project)
        let dx = across / going.zoom
        let dy = down / going.zoom
        let guides: Guide[] = []
        // Option or Alt held places frames freely. Otherwise they line up on the frames near
        // them, and on the grid where none is near.
        if (!moved.altKey) {
          const others = current.current.placed
            .filter((item) => !going.ids.has(item.id))
            .map((item) => item.box)
          const lined = lineUp(
            { ...going.box, x: going.box.x + dx, y: going.box.y + dy },
            others,
            LINE_UP_REACH / going.zoom,
          )
          dx = lined.x ? dx + lined.dx : snapped(going.box.x + dx, grid) - going.box.x
          dy = lined.y ? dy + lined.dy : snapped(going.box.y + dy, grid) - going.box.y
          guides = lined.guides
        }
        going.dx = dx
        going.dy = dy
        setDrag({ ids: going.ids, dx, dy, guides })
        return
      }
      const point = { x: moved.clientX - viewportBox.left, y: moved.clientY - viewportBox.top }
      if (!going.moved && Math.hypot(point.x - going.from.x, point.y - going.from.y) < DRAG_FROM) {
        return
      }
      going.moved = true
      const drawnBox = between(going.from, point)
      setMarquee(drawnBox)
      const { place: shown, placed: items, selection: now } = current.current
      if (shown === null) return
      const touched = items
        .filter((item) => overlaps(onScreen(item.box, shown), drawnBox))
        .map((item) => item.id)
      const next = [...going.base, ...touched.filter((id) => !going.base.includes(id))]
      if (!sameList(next, now)) current.current.slot.setView({ canvasSelection: next })
    }
    const onEnd = (ended: globalThis.PointerEvent) => {
      const going = gesture.current
      if (going === null || going.pointer !== ended.pointerId) return
      gesture.current = null
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
      if (going.kind === 'select') {
        setMarquee(null)
        if (going.moved) say(selectedWords(current.current.selection))
        return
      }
      setDrag(null)
      if (going.moved && ended.type === 'pointerup') {
        const now = current.current.slot
        arrange(now, moveFrames(now.project, [...going.ids], going.dx, going.dy), { quiet: true })
      }
      if (!going.moved && going.pressed !== null) {
        select([going.pressed], selectedWords([going.pressed]))
      }
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
  }

  // A pointer over a frame marks it; a double press opens it; a press of the other button
  // selects it and opens its menu.
  const pointAt = (event: MouseEvent): ViewPoint | null => {
    const viewport = host.current?.querySelector('[aria-roledescription="canvas"]')
    if (viewport === null || viewport === undefined) return null
    const box = viewport.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }
  const overOverlay = (event: MouseEvent) =>
    event.target instanceof Element && event.target.closest('[data-canvas-overlay]') !== null
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (gesture.current !== null || place === null) return
    const at = pointAt(event)
    const next = at === null || overOverlay(event) ? null : frameAt(at, place)
    if (next !== hover) setHover(next)
  }
  const onDoubleClick = (event: MouseEvent<HTMLDivElement>) => {
    const at = pointAt(event)
    if (at === null || place === null || overOverlay(event)) return
    const frame = frameAt(at, place)
    if (frame !== null) open(frame)
  }
  const onContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    const at = pointAt(event)
    if (at === null || place === null || overOverlay(event)) return
    const frame = frameAt(at, place)
    if (frame === null) return
    event.preventDefault()
    if (!sameList(selection, [frame])) select([frame], selectedWords([frame]))
    setMenuOpen(true)
  }

  // The keys the canvas takes while it has focus: move between frames, open one, show them all.
  const onKey = (event: KeyboardEvent<HTMLDivElement>): boolean => {
    if (event.altKey || event.metaKey || event.ctrlKey || place === null) return false
    const step = stepFor(event.key)
    if (step !== null && placed.length > 0) {
      const to = stepTo(placed, focusFrame, step)
      if (to === null) return true
      const next = event.shiftKey ? [...selection.filter((id) => id !== to), to] : [to]
      const frame = frames.find((each) => each.id === to)
      const position = readingOrder(placed).indexOf(to)
      if (frame !== undefined) {
        select(
          next,
          event.shiftKey
            ? `${frameWords(project, frame)} added, ${count(next.length, 'thing')} selected.`
            : `${frameWords(project, frame)}, ${String(position + 1)} of ${String(placed.length)}.`,
        )
      }
      const box = boxes.get(to)
      if (box !== undefined) goTo(showing(place, box))
      return true
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      if (focusFrame !== null) open(focusFrame)
      return focusFrame !== null
    }
    if (event.shiftKey && event.code === 'Digit1') {
      goTo(fitTo(bounds(frames.map(frameBox))))
      say('Showing every frame.')
      return true
    }
    if (event.shiftKey && event.code === 'Digit2') {
      const box = bounds(selectedFrames(project, selection).map(frameBox))
      if (box !== null) goTo(fitTo(box))
      return box !== null
    }
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      if (focusFrame === null) return false
      if (!sameList(selection, [focusFrame])) select([focusFrame])
      setMenuOpen(true)
      return true
    }
    return false
  }

  // What a screen reader hears of each frame, and the name drawn over it.
  const names = useMemo(
    () => new Map(frames.map((frame) => [frame.id, frameName(project, frame)])),
    [project, frames],
  )
  const labels = useMemo(
    () =>
      new Map(
        frames.map((frame) => [
          frame.id,
          `${frameWords(project, frame)}${direct.has(frame.id) ? ', selected' : ''}`,
        ]),
      ),
    [project, frames, direct],
  )

  const near = place === null || size === null ? null : shownArea(place, size, STILL_MARGIN)
  const items = frames.map((frame) => {
    const box = shownBoxes.get(frame.id) ?? frameBox(frame)
    const request = allowed.has(frame.id) ? (requests.get(frame.id) ?? null) : null
    const shown = request !== null || (near !== null && overlaps(box, near))
    return (
      <ShownFrame
        key={frame.id}
        frame={frame.id}
        id={itemId(frame.id)}
        label={labels.get(frame.id) ?? ''}
        box={box}
        request={request}
        title={names.get(frame.id) ?? ''}
        drawn={drawn.has(frame.id)}
        picture={shown ? (pictures.get(frame.id)?.bitmap ?? null) : null}
        onDrawn={onDrawn}
        onLayout={onLayout}
      />
    )
  })

  // The marks over the frames in view, in the canvas's own pixels.
  const viewportBox = size === null ? null : { x: 0, y: 0, width: size.width, height: size.height }
  const markFrames =
    place === null || viewportBox === null
      ? []
      : placed.flatMap(({ id, box }) => {
          const drawnBox = onScreen(box, place)
          if (!overlaps(drawnBox, viewportBox)) return []
          return [
            {
              id,
              box: drawnBox,
              name: names.get(id) ?? '',
              selected: direct.has(id),
              hovered: hover === id,
            },
          ]
        })
  const markGroups =
    place === null
      ? []
      : project.canvas.groups.flatMap((group) => {
          const box = bounds(group.frames.flatMap((id) => shownBoxes.get(id) ?? []))
          if (box === null) return []
          return [
            {
              id: group.id,
              box: groupOutline(onScreen(box, place), place.zoom),
              name: group.name,
              selected: direct.has(group.id),
            },
          ]
        })
  const menuFrame =
    selection.length === 1 && drag === null && marquee === null
      ? frames.find((frame) => frame.id === selection[0])
      : undefined
  const origin = useMemo(() => ({ x: place?.x ?? 0, y: place?.y ?? 0 }), [place?.x, place?.y])

  const leftOff = unframed(project)
  const putEveryScreen = () => {
    const found = frameEveryScreen(project, DEVICES.desktop, canvasSpace(project))
    if (found === null) return
    const change = { ok: true as const, ...found }
    if (arrange(slot, change)) goTo(fitTo(bounds(addedBoxes(change))))
  }
  const notice =
    frames.length > 0 ? undefined : (
      // The tour's canvas step points at this message while the canvas has no frames.
      <Tour.Target name={TOUR_TARGETS.canvas}>
        <EmptyState
          icon="device"
          headingLevel={3}
          title={leftOff.length > 0 ? 'Your screens aren’t on the canvas yet' : 'No screens yet'}
          description={
            leftOff.length > 0
              ? 'Put them on the canvas to see them side by side, at any size and in any state.'
              : 'Each screen you add shows here, beside the others.'
          }
          action={
            leftOff.length > 0 ? (
              <Button
                label="Put every screen on the canvas"
                disabled={!writable}
                onClick={putEveryScreen}
              />
            ) : (
              <NewScreenButton {...slot} main />
            )
          }
        />
      </Tour.Target>
    )

  const loading = [...allowed].some((id) => !drawn.has(id))
  return (
    <div
      ref={host}
      data-canvas-area=""
      data-busy={busy || job !== null || nextJob !== null || loading ? '' : undefined}
      onPointerMove={onPointerMove}
      onPointerLeave={() => setHover(null)}
      onDoubleClick={onDoubleClick}
      onContextMenu={onContextMenu}
    >
      <Canvas
        label="Canvas"
        description={DESCRIPTION}
        zoomLabel="Zoom"
        view={place ?? NO_PLACE}
        onViewChange={setPlace}
        onPress={onPress}
        onKey={onKey}
        onResize={setSize}
        {...(focusFrame === null ? {} : { activeDescendant: itemId(focusFrame) })}
        {...(notice === undefined ? {} : { notice })}
        // An empty canvas offers New screen in its notice; one with frames, below them.
        // The tour's canvas step points here, below the frames, where no panel covers it.
        {...(frames.length > 0
          ? {
              controls: (
                <>
                  <Tour.Target name={TOUR_TARGETS.canvas}>
                    <NewScreenButton {...slot} />
                  </Tour.Target>
                  <ZoomControls
                    zoom={place?.zoom ?? 1}
                    onStep={(direction) => {
                      if (place === null) return
                      const shown = room()
                      const middle = { x: shown.x + shown.width / 2, y: shown.y + shown.height / 2 }
                      goTo(zoomAt(place, stepZoom(place.zoom, direction), middle))
                    }}
                    onFull={() => {
                      if (place === null) return
                      const shown = room()
                      const middle = { x: shown.x + shown.width / 2, y: shown.y + shown.height / 2 }
                      goTo(zoomAt(place, 1, middle))
                    }}
                    onAll={() => goTo(fitTo(bounds(frames.map(frameBox))))}
                    {...(selectedFrames(project, selection).length === 0
                      ? {}
                      : {
                          onSelection: () =>
                            goTo(fitTo(bounds(selectedFrames(project, selection).map(frameBox)))),
                        })}
                  />
                </>
              ),
            }
          : {})}
        overlay={
          place === null ? null : (
            <>
              <CanvasMarks
                frames={markFrames}
                groups={markGroups}
                marquee={marquee}
                guides={
                  place === null
                    ? []
                    : (drag?.guides ?? []).map((guide) => ({
                        axis: guide.axis,
                        at: (guide.axis === 'x' ? place.x : place.y) + guide.at * place.zoom,
                      }))
                }
                menu={
                  menuFrame === undefined
                    ? null
                    : {
                        frame: menuFrame.id,
                        node: (
                          <FrameMenu
                            {...slot}
                            frame={menuFrame}
                            open={menuOpen}
                            onOpenChange={setMenuOpen}
                          />
                        ),
                      }
                }
              />
              {CANVAS_LAYERS.map(({ id, Layer }) => (
                <Layer
                  key={id}
                  {...slot}
                  zoom={place.zoom}
                  origin={origin}
                  frameBoxes={shownBoxes}
                  elementBoxes={elementBoxes}
                />
              ))}
            </>
          )
        }
      >
        <FrameList label="Frames">{items}</FrameList>
      </Canvas>
      <Announcer saying={saying} />
      <Darkroom job={job} onPicture={onPicture} />
    </div>
  )
}
