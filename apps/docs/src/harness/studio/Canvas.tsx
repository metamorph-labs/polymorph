import {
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
 * A person moves around it by dragging its empty surface or with the middle button anywhere, by
 * scrolling (Shift turns a vertical wheel sideways), and with the arrow keys. They zoom with the
 * control or command key held while scrolling, which is also how a trackpad reports a pinch, and
 * with the `+`, `-` and `0` keys. The keys work while the canvas has focus, and a key pressed with
 * control, command or option is left to the browser, whose own zoom a reader may rely on.
 *
 * The canvas is a focusable `application`, as ImageEditor's stage is, because a screen reader in
 * its reading mode keeps the arrow keys for itself. Its description says what the keys do. Its
 * zoom is shown at its bottom end and said once it has stopped changing, and `onViewChange`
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
  onViewChange?: (view: CanvasView) => void
  children?: ReactNode
}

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
  defaultView = START_VIEW,
  onViewChange,
  children,
}: CanvasProps) {
  const viewport = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const [view, setView] = useState(defaultView)
  const descriptionId = useId()

  // Every view after the first is reported. The callback is read from a ref, so a caller that
  // passes a new function on each render does not report a view twice.
  const report = useRef(onViewChange)
  useLayoutEffect(() => {
    report.current = onViewChange
  })
  const first = useRef(view)
  useEffect(() => {
    if (view === first.current) return
    report.current?.(view)
  }, [view])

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
  }, [])

  const grip = useRef<{ pointer: number; from: ViewPoint; view: CanvasView } | null>(null)
  const [panning, setPanning] = useState(false)

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    // The primary button pans from the empty surface, where it presses nothing else; the middle
    // button pans from anywhere.
    const empty = event.target === event.currentTarget || event.target === layer.current
    if (!(event.button === 1 || (event.button === 0 && empty))) return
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
        data-panning={panning ? '' : undefined}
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
      </div>
      <p id={descriptionId} hidden>
        {description}
      </p>
      {/* Drawn for the eye. A screen reader hears the zoom from the status below, once it rests. */}
      <p className={styles.zoom} aria-hidden="true">
        {percent}%
      </p>
      <p className={styles.said} role="status">
        {said}
      </p>
    </div>
  )
}
