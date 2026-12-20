import { Button, Heading } from '@polymorph/react-ui'
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'

import styles from './overlay-panel.module.css'

/**
 * A panel that floats over Studio's canvas, docked at the start or the end edge of the space under
 * the bar. Harness, because no member floats over a surface that pans: a Drawer is modal and a
 * SplitPane gives the canvas less room. The panel is a sibling of the canvas, never inside its
 * transform, so it keeps its size at every zoom, and a drag on it does not pan the canvas.
 *
 * Its header holds its heading and the control that folds it to the header and opens it again.
 * The edge it faces the canvas with is a separator a person drags, or moves with the arrow keys,
 * Home and End, to set its width, and Enter on the separator folds the panel, as the
 * window-splitter pattern says. The width lasts for the panel's life. Its default, least and most
 * widths are tokens in its stylesheet, which the separator reads back from the panel to say its
 * value. Whether it is folded is its own, or its owner's when `collapsed` is given. An owner that
 * shows one panel at a time hides the other with `hidden`, which keeps what it holds, its width
 * and its fold, and draws nothing.
 */
export interface OverlayPanelProps {
  /** The panel's heading, which names it. */
  title: string
  /** The name of the control that folds the panel: "Hide the design panel". */
  collapseLabel: string
  /** The name of the control that opens a folded panel: "Show the design panel". */
  expandLabel: string
  /** The name of the separator that sets the panel's width: "Resize the design panel". */
  resizeLabel: string
  defaultCollapsed?: boolean
  /** Whether the panel is folded, for an owner that keeps it; the panel keeps it when absent. */
  collapsed?: boolean
  /** Hears the panel fold or open, from its control or its separator. */
  onCollapsedChange?: (collapsed: boolean) => void
  /** The edge of the space the panel is docked at: the start edge unless given. */
  edge?: 'start' | 'end'
  /** Draws nothing, while keeping what the panel holds as it is. */
  hidden?: boolean
  children: ReactNode
}

/** How far an arrow key moves the separator, in pixels, and how far with Shift held. */
const STEP = 16
const STEP_LARGE = 64

/** The width the panel has and the least and most it may have, as drawn. */
interface Reading {
  now: number
  min: number
  max: number
}

/** A computed length in pixels, or `fallback` where the stylesheet sets none. */
function pixels(value: string, fallback: number): number {
  const parsed = parseFloat(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function read(panel: HTMLElement): Reading {
  const style = getComputedStyle(panel)
  const now = panel.getBoundingClientRect().width
  return {
    now: Math.round(now),
    min: Math.round(pixels(style.minInlineSize, now)),
    max: Math.round(pixels(style.maxInlineSize, now)),
  }
}

export function OverlayPanel({
  title,
  collapseLabel,
  expandLabel,
  resizeLabel,
  defaultCollapsed = false,
  collapsed: held,
  onCollapsedChange,
  edge = 'start',
  hidden = false,
  children,
}: OverlayPanelProps) {
  const panel = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState(defaultCollapsed)
  const collapsed = held ?? own
  const setCollapsed = (next: boolean) => {
    setOwn(next)
    onCollapsedChange?.(next)
  }
  const [width, setWidth] = useState<number | null>(null)
  const [reading, setReading] = useState<Reading | null>(null)
  const titleId = useId()
  const bodyId = useId()
  const panelId = useId()

  // The separator says the width as drawn, which the stylesheet's bounds may have changed from
  // the one asked for. It is read again whenever the space the panel floats in changes size.
  useLayoutEffect(() => {
    const element = panel.current
    const space = element?.parentElement
    if (element == null || space == null || collapsed || hidden) return
    const measure = () => setReading(read(element))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(space)
    return () => observer.disconnect()
  }, [collapsed, hidden, width])

  /** Sets the width, held to the stylesheet's bounds. */
  function resize(next: number) {
    const element = panel.current
    if (element === null) return
    const { min, max } = read(element)
    setWidth(Math.round(Math.min(max, Math.max(min, next))))
  }

  /** Folds the panel from its separator, and gives focus to the control that opens it again. */
  function fold() {
    setCollapsed(true)
    // The separator that had focus is not drawn once the panel folds.
    requestAnimationFrame(() => toggle.current?.querySelector('button')?.focus())
  }

  /**
   * Whether the separator is on the panel's left side: the end edge of a start panel in a
   * right-to-left document, or the start edge of an end panel in a left-to-right one.
   */
  const leftward = () => {
    const rtl = panel.current !== null && getComputedStyle(panel.current).direction === 'rtl'
    return edge === 'end' ? !rtl : rtl
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const element = panel.current
    if (element === null) return
    const step = event.shiftKey ? STEP_LARGE : STEP
    const wider = leftward() ? 'ArrowLeft' : 'ArrowRight'
    const narrower = leftward() ? 'ArrowRight' : 'ArrowLeft'
    const now = element.getBoundingClientRect().width
    if (event.key === wider) resize(now + step)
    else if (event.key === narrower) resize(now - step)
    else if (event.key === 'Home') resize(0)
    else if (event.key === 'End') resize(Number.POSITIVE_INFINITY)
    else if (event.key === 'Enter') fold()
    else return
    event.preventDefault()
  }

  const drag = useRef<{ pointer: number; from: number; width: number } | null>(null)

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    const element = panel.current
    if (element === null || event.button !== 0) return
    event.preventDefault()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* an uncaptured drag still resizes while the pointer stays on the separator */
    }
    drag.current = {
      pointer: event.pointerId,
      from: event.clientX,
      width: element.getBoundingClientRect().width,
    }
    event.currentTarget.focus()
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const held = drag.current
    if (held === null || held.pointer !== event.pointerId) return
    const travel = event.clientX - held.from
    resize(held.width + (leftward() ? -travel : travel))
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointer === event.pointerId) drag.current = null
  }

  return (
    <section
      ref={panel}
      id={panelId}
      className={styles.panel}
      aria-labelledby={titleId}
      data-collapsed={collapsed ? '' : undefined}
      data-edge={edge}
      hidden={hidden}
      style={width === null ? undefined : { inlineSize: width }}
    >
      <div className={styles.header}>
        <Heading id={titleId} level={2} size="md">
          {title}
        </Heading>
        <div ref={toggle}>
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            iconOnly
            icon={collapsed ? 'expand' : 'collapse'}
            label={collapsed ? expandLabel : collapseLabel}
            expanded={!collapsed}
            aria-controls={bodyId}
            onClick={() => setCollapsed(!collapsed)}
          />
        </div>
      </div>
      <div id={bodyId} className={styles.body} hidden={collapsed}>
        {children}
      </div>
      {collapsed ? null : (
        <div
          className={styles.handle}
          role="separator"
          aria-orientation="vertical"
          aria-label={resizeLabel}
          aria-controls={panelId}
          aria-valuenow={reading?.now}
          aria-valuemin={reading?.min}
          aria-valuemax={reading?.max}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        />
      )}
    </section>
  )
}
