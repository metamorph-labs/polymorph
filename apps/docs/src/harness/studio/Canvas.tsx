import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'

import styles from './canvas.module.css'
import {
  panBy,
  START_VIEW,
  stepZoom,
  wheelPixels,
  wheelZoom,
  zoomAt,
  zoomPercent,
  type CanvasView,
  type ViewPoint,
} from './view'

/**
 * Studio's canvas: a viewport onto a surface with no edge, whose content is drawn at the view's
 * place and scale by one CSS transform (`view.ts`). Harness, because no member pans or zooms what
 * it holds, and a design tool's surface has no page to scroll.
 *
 * A person moves around it by dragging its empty surface, by dragging with Space held or with the
 * middle button anywhere, by scrolling (Shift turns a vertical wheel sideways), and with the arrow
 * keys. They zoom with the control or command key held while scrolling, which is also how a
 * trackpad reports a pinch, and with the `+`, `-` and `0` keys. The keys work while the canvas has
 * focus, and a key pressed with control, command or option is left to the browser, whose own zoom
 * a reader may rely on.
 *
 * An owner that selects and moves what the canvas holds takes the primary button's presses
 * (`onPress`), and a drag of the empty surface is then the owner's too; Space and the middle button
 * still pan. It takes keys before the canvas does (`onKey`), draws a layer over the content in
 * the canvas's own pixels (`overlay`), which keeps its size at every zoom, and a notice in the
 * middle of the canvas (`notice`), such as an empty state. The view is the
 * canvas's own unless the owner holds it (`view`).
 *
 * The canvas is a focusable `application`, as ImageEditor's stage is, because a screen reader in
 * its reading mode keeps the arrow keys for itself. Its description says what the keys do. Its
 * zoom is shown at its bottom end, unless the owner's controls show it, and said once it has stopped
 * changing, and `onViewChange`
 * reports every view after the first.
 */
export interface CanvasProps {
  /** What the canvas holds, which names it: "Screens". */
  label: string
  /** What the pointer and the keys do, read as the canvas's description. */
  description: string
  /** The words before the zoom when it is said: "Zoom" is said "Zoom 125%". */
  zoomLabel: string
  /** The view it opens at. */
  defaultView?: CanvasView
  /** The view, for an owner that holds it: the canvas then reports each change and keeps none. */
  view?: CanvasView
  onViewChange?: (view: CanvasView) => void
  /**
   * A press of the primary button that is not a pan, at a point of the viewport: the owner's to
   * select or move with. Without it, a drag of the empty surface pans.
   */
  onPress?: (event: PointerEvent<HTMLDivElement>, at: ViewPoint) => void
  /** A key pressed while the canvas has focus, before the canvas's own keys; `true` takes it. */
  onKey?: (event: KeyboardEvent<HTMLDivElement>) => boolean
  /** The viewport's size, each time it changes. */
  onResize?: (size: { width: number; height: number }) => void
  /** The id of the element of the content that is active, which a screen reader says. */
  activeDescendant?: string
  /** Drawn over the content in the canvas's own pixels, outside the transform. */
  overlay?: ReactNode
  /** Drawn in the middle of the canvas, over everything, and taking presses: an empty state. */
  notice?: ReactNode
  /**
   * The owner's controls, drawn at the middle of the canvas's bottom edge, where the panels at its
   * sides leave room: a button that adds to the canvas.
   */
  controls?: ReactNode
  children?: ReactNode
}

/** What in the overlay takes a press of its own, so the press is not the canvas's. */
const CONTROLS = 'button, a, input, select, textarea, [role="menuitem"], [role="menu"]'

/** How far an arrow key moves the view, in screen pixels, and how far with Shift held. */
const PAN_STEP = 40
const PAN_STEP_LARGE = 200

/**
 * How long the zoom stays still before it is said. A pinch or a wheel changes it many times a
 * second, and only where it comes to rest is worth hearing.
 */
const SAY_AFTER = 400

/** The zoom below which the dots are drawn four times as far apart, so they never crowd. */
const SPARSE_BELOW = 0.5

export function Canvas({
  label,
  description,
  zoomLabel,
  controls,
  defaultView = START_VIEW,
  view: held,
  onViewChange,
  onPress,
  onKey,
  onResize,
  activeDescendant,
  overlay,
  notice,
  children,
}: CanvasProps) {
  const viewport = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState(defaultView)
  const view = held ?? own
  const descriptionId = useId()

  // Every view after the first is reported. The callback is read from a ref, so a caller that
  // passes a new function on each render does not report a view twice.
  const report = useRef(onViewChange)
  const current = useRef(view)
  useLayoutEffect(() => {
    report.current = onViewChange
    current.current = view
  })
  const first = useRef(view)
  useEffect(() => {
    if (held !== undefined || own === first.current) return
    report.current?.(own)
  }, [own, held])

  /** Moves to a view: the canvas's own, or the owner's, who is told. */
  const setView = useCallback(
    (next: CanvasView | ((before: CanvasView) => CanvasView)) => {
      if (held === undefined) {
        setOwn(next)
        return
      }
      const value = typeof next === 'function' ? next(current.current) : next
      current.current = value
      report.current?.(value)
    },
    [held],
  )

  // The viewport's size, for an owner that works out what is in view.
  const resized = useRef(onResize)
  useLayoutEffect(() => {
    resized.current = onResize
  })
  useLayoutEffect(() => {
    const element = viewport.current
    if (element === null) return
    const measure = () =>
      resized.current?.({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // The zoom is said once it has rested, and only after it has changed.
  const percent = zoomPercent(view.zoom)
  const [said, setSaid] = useState('')
  const lastSaid = useRef(percent)
  useEffect(() => {
    if (percent === lastSaid.current) return
    const timer = window.setTimeout(() => {
      lastSaid.current = percent
      setSaid(`${zoomLabel} ${String(percent)}%`)
    }, SAY_AFTER)
    return () => window.clearTimeout(timer)
  }, [percent, zoomLabel])

  // A real listener that is not passive, because it must stop the page from scrolling and the
  // browser from zooming the page. React's wheel handlers are passive.
  useEffect(() => {
    const element = viewport.current
    if (element === null) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const box = element.getBoundingClientRect()
      const dx = wheelPixels(event.deltaX, event.deltaMode, box.width)
      const dy = wheelPixels(event.deltaY, event.deltaMode, box.height)
      if (event.ctrlKey || event.metaKey) {
        const origin = { x: event.clientX - box.left, y: event.clientY - box.top }
        setView((current) => zoomAt(current, wheelZoom(current.zoom, dy), origin))
        return
      }
      // A mouse wheel turned with Shift held moves sideways. Some systems already report that as
      // travel across, and then nothing is turned here.
      const across = event.shiftKey && dx === 0
      setView((current) => panBy(current, across ? -dy : -dx, across ? 0 : -dy))
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [setView])

  const grip = useRef<{ pointer: number; from: ViewPoint; view: CanvasView } | null>(null)
  const [panning, setPanning] = useState(false)
  // Space held while the canvas has focus turns a drag of the primary button into a pan.
  const [hand, setHand] = useState(false)

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.target instanceof Element && event.target.closest(CONTROLS) !== null) return
    // The primary button pans from the empty surface, where it presses nothing else, unless the
    // owner takes its presses; with Space held it pans from anywhere, and so does the middle
    // button.
    const empty = event.target === event.currentTarget || event.target === layer.current
    const pans =
      event.button === 1 || (event.button === 0 && (hand || (empty && onPress === undefined)))
    // What the overlay draws that takes presses, such as a note, takes its own. Its empty space
    // takes none, so a press there reaches the content under it.
    const overlaid =
      event.target instanceof Element && event.target.closest('[data-canvas-overlay]') !== null
    if (event.button === 0 && !pans && onPress !== undefined) {
      if (overlaid) return
      const box = event.currentTarget.getBoundingClientRect()
      onPress(event, { x: event.clientX - box.left, y: event.clientY - box.top })
      return
    }
    if (!pans) return
    // Capture keeps the drag going when the pointer leaves the canvas. A pointer the browser is
    // not tracking, such as a test's own event, cannot be captured, and the drag still pans while
    // the pointer stays over the canvas.
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* an uncaptured drag still pans */
    }
    grip.current = { pointer: event.pointerId, from: { x: event.clientX, y: event.clientY }, view }
    setPanning(true)
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const held = grip.current
    if (held === null || held.pointer !== event.pointerId) return
    setView(panBy(held.view, event.clientX - held.from.x, event.clientY - held.from.y))
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (grip.current?.pointer !== event.pointerId) return
    grip.current = null
    setPanning(false)
  }

  // A middle press starts the browser's own scrolling, which a canvas that pans has no use for.
  function onMouseDown(event: MouseEvent<HTMLDivElement>) {
    if (event.button === 1) event.preventDefault()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    if (event.key === ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      setHand(true)
      return
    }
    if (onKey?.(event) === true) {
      event.preventDefault()
      return
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const element = viewport.current
    if (element === null) return
    const centre = { x: element.clientWidth / 2, y: element.clientHeight / 2 }
    const step = event.shiftKey ? PAN_STEP_LARGE : PAN_STEP
    // An arrow moves what is shown the way a page scrolls: the right arrow shows more of what is
    // to the right, so the content moves left.
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    }
    const move = moves[event.key]
    let next: CanvasView | null = null
    if (move !== undefined) next = panBy(view, move[0], move[1])
    else if (event.key === '+' || event.key === '=') {
      next = zoomAt(view, stepZoom(view.zoom, 1), centre)
    } else if (event.key === '-' || event.key === '_') {
      next = zoomAt(view, stepZoom(view.zoom, -1), centre)
    } else if (event.key === '0') next = zoomAt(view, 1, centre)
    if (next === null) return
    event.preventDefault()
    setView(next)
  }

  // The dots move and scale with the content, so a pan or a zoom shows on an empty canvas.
  const pitch = view.zoom < SPARSE_BELOW ? view.zoom * 4 : view.zoom
  const dots = `calc(var(--pm-space-6) * ${String(pitch)})`

  return (
    <div className={styles.canvas}>
      <div
        ref={viewport}
        className={styles.viewport}
        role="application"
        aria-roledescription="canvas"
        aria-label={label}
        aria-describedby={descriptionId}
        tabIndex={0}
        aria-activedescendant={activeDescendant}
        data-panning={panning ? '' : undefined}
        data-hand={hand ? '' : undefined}
        data-presses={onPress === undefined ? undefined : ''}
        data-zoom={view.zoom}
        style={{
          backgroundSize: `${dots} ${dots}`,
          backgroundPosition: `${String(view.x)}px ${String(view.y)}px`,
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onMouseDown={onMouseDown}
        onKeyDown={onKeyDown}
        onKeyUp={(event) => {
          if (event.key === ' ') setHand(false)
        }}
        onBlur={() => setHand(false)}
      >
        <div
          ref={layer}
          className={styles.layer}
          style={{
            transform: `translate(${String(view.x)}px, ${String(view.y)}px) scale(${String(view.zoom)})`,
          }}
        >
          {children}
        </div>
        {overlay === undefined ? null : (
          <div className={styles.overlay} data-canvas-overlay="">
            {overlay}
          </div>
        )}
      </div>
      {notice === undefined ? null : <div className={styles.notice}>{notice}</div>}
      {controls === undefined ? null : (
        <div className={styles.controls}>
          <div className={styles.dock}>{controls}</div>
        </div>
      )}
      <p id={descriptionId} hidden>
        {description}
      </p>
      {/* Drawn for the eye, where the owner's controls do not show it. A screen reader hears the
          zoom from the status below, once it rests. */}
      {controls === undefined ? (
        <p className={styles.zoom} aria-hidden="true">
          {percent}%
        </p>
      ) : null}
      <p className={styles.said} role="status">
        {said}
      </p>
    </div>
  )
}
