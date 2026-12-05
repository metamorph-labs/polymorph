import { useEffect, useRef, useState, type ReactNode } from 'react'

/**
 * A screen drawn at its own size and scaled down to the width it is given. A frame shell decides
 * its layout from its window's width, so a desktop screen is drawn in a desktop-sized window and
 * shown smaller, never drawn in a window as narrow as the page's column, where it would take its
 * phone layout. A screen narrower than its column is drawn at its own size.
 *
 * The scale is a size the page measures, so it is written as an inline style. It does not move.
 */
export function ScreenScale({
  width,
  height,
  children,
}: {
  width: number
  height: number
  children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    const element = box.current
    if (!element) return
    const measure = () => {
      setScale(Math.min(1, element.clientWidth / width))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }, [width])

  return (
    <div ref={box} style={{ blockSize: height * scale, overflow: 'hidden' }}>
      <div
        style={{
          inlineSize: width,
          blockSize: height,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        {children}
      </div>
    </div>
  )
}
