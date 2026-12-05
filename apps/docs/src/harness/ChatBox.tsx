import { useEffect, useRef, type ReactNode } from 'react'

import styles from './chat-box.module.css'

/**
 * A box of fixed height for a conversation: the thread above, the composer below. `onSeen` is
 * called once, the first time half of the box is in view, so a recorded conversation starts when
 * a reader reaches it rather than while the page loads.
 */
export function ChatBox({
  thread,
  composer,
  onSeen,
}: {
  thread: ReactNode
  composer: ReactNode
  onSeen?: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const seen = useRef(onSeen)
  useEffect(() => {
    seen.current = onSeen
  })

  useEffect(() => {
    const element = box.current
    if (element === null || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect()
          seen.current?.()
        }
      },
      { threshold: 0.5 },
    )
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }, [])

  return (
    <div ref={box} className={styles.box}>
      {thread}
      {composer}
    </div>
  )
}
