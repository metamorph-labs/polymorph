import { Bespoke } from '@polymorph/react-ui'
import { useEffect, useRef, useState } from 'react'

import styles from './logo-row.module.css'

/**
 * One row of names, each with its mark when it has one, for the frameworks and platforms the
 * vocabulary is drawn on. Harness, because no member lays content out as a row that travels.
 *
 * The row stays on one line at every width. Where the names fit, they sit still in the centre.
 * Where they do not, the row travels sideways without end: the names are written twice, and the
 * track moves by the width of one copy, so the second copy arrives where the first began. The
 * second copy is hidden from a screen reader, which reads each name once.
 *
 * A person who asked for less motion gets a row that scrolls by hand and does not move.
 */
export interface LogoRowItem {
  name: string
  /** The mark's `viewBox` and one filled path, drawn in the text colour. */
  mark?: { viewBox: string; d: string }
}

/** `still`: the names fit. `travel`: they do not, and the row moves. `scroll`: they do not, and it may not. */
type Fit = 'still' | 'travel' | 'scroll'

/** The time one copy of the names takes to pass, in milliseconds: slow enough to read a name. */
const PASS = 32_000

function Names({ items, copy }: { items: readonly LogoRowItem[]; copy?: boolean }) {
  return (
    <ul className={styles.group} aria-hidden={copy || undefined} data-copy={copy ? '' : undefined}>
      {items.map((item) => (
        <li key={item.name} className={styles.item}>
          {item.mark ? (
            <svg className={styles.mark} viewBox={item.mark.viewBox} aria-hidden="true">
              <path d={item.mark.d} />
            </svg>
          ) : null}
          {item.name}
        </li>
      ))}
    </ul>
  )
}

export function LogoRow({ label, items }: { label: string; items: readonly LogoRowItem[] }) {
  const row = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState<Fit>('still')

  useEffect(() => {
    const frame = row.current
    const names = track.current?.firstElementChild
    if (!frame || !names) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    const measure = () => {
      if (names.scrollWidth <= frame.clientWidth) setFit('still')
      else setFit(calm.matches ? 'scroll' : 'travel')
    }
    const observer = new ResizeObserver(measure)
    observer.observe(frame)
    observer.observe(names)
    calm.addEventListener('change', measure)
    measure()
    return () => {
      observer.disconnect()
      calm.removeEventListener('change', measure)
    }
  }, [])

  useEffect(() => {
    if (fit !== 'travel' || !track.current) return
    // Half the track is one copy and its trailing gap, so the loop has no seam.
    const travel = track.current.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }],
      { duration: PASS, iterations: Infinity, easing: 'linear' },
    )
    return () => travel.cancel()
  }, [fit])

  return (
    <Bespoke reason="A row of marks that travels without end where it does not fit: the vocabulary has no member that moves content sideways.">
      <div ref={row} className={styles.row} role="group" aria-label={label} data-fit={fit}>
        <div ref={track} className={styles.track}>
          <Names items={items} />
          <Names items={items} copy />
        </div>
      </div>
    </Bespoke>
  )
}
