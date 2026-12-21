import { useLayoutEffect, useRef, type ReactNode } from 'react'

import styles from './canvas-layer.module.css'

/**
 * A layer drawn over the canvas's frames, in the canvas's own pixels: it fills the canvas, takes
 * no press on its empty space, so a drag there still pans the canvas, and what it holds takes its
 * own presses. It says `said` to a screen reader once, as a polite status, and reports its size
 * each time it changes, so its owner knows which part of the canvas is on show.
 *
 * Harness, because no member is drawn over a surface that pans and zooms.
 */
export interface CanvasLayerElementProps {
  /** A name the layer is found by in tests and by the page: `notes`, `comment-pins`. */
  name: string
  /** What a screen reader is told, as a status; empty says nothing. */
  said?: string
  /** The layer's size in the canvas's pixels, when it is first drawn and when it changes. */
  onSize?: (size: { width: number; height: number }) => void
  children?: ReactNode
}

export function CanvasLayer({ name, said = '', onSize, children }: CanvasLayerElementProps) {
  const layer = useRef<HTMLDivElement>(null)
  const report = useRef(onSize)
  useLayoutEffect(() => {
    report.current = onSize
  })

  useLayoutEffect(() => {
    const element = layer.current
    if (element === null) return
    const measure = () =>
      report.current?.({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={layer} className={styles.layer} data-canvas-layer={name}>
      {children}
      <p className={styles.said} role="status">
        {said}
      </p>
    </div>
  )
}
