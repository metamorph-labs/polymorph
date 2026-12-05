import { useEffect, useRef, type ReactNode } from 'react'

/**
 * A region that tells its owner whether it is in view, and hands over its element. The agent
 * demo runs only while a reader can see it, and its bridge is limited to the members inside this
 * element.
 */
export function Watched({
  onView,
  children,
}: {
  onView: (element: HTMLElement, inView: boolean) => void
  children: ReactNode
}) {
  const region = useRef<HTMLDivElement>(null)
  const told = useRef(onView)
  useEffect(() => {
    told.current = onView
  })

  useEffect(() => {
    const element = region.current
    if (element === null || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1]
        if (entry !== undefined) told.current(element, entry.isIntersecting)
      },
      { threshold: 0.4 },
    )
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }, [])

  return <div ref={region}>{children}</div>
}
