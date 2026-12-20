import { useMode } from '@polymorph/react'
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import { twoPanelsFit } from './panels'
import styles from './studio-layout.module.css'

/**
 * Studio's frame: the bar across the top and, under it, the space the canvas fills and the
 * panels float in. It fills the height of the shell's content region, which does not scroll
 * while Studio is open. Harness, because no member lays out a tool whose surface is the whole
 * region: a page archetype brings a reading measure and a page that scrolls.
 *
 * It is also the pairing Studio wears. Studio's own interface keeps one look whatever look the
 * site has been switched to, so the frame is a theme scope of `pairing` and follows the
 * document's light or dark mode. An overlay a member draws outside the page, a tooltip or a menu,
 * is drawn in the document's pairing, because the theme scope is an element and the overlay is
 * not inside it.
 *
 * It measures the space under the bar, and says to what it holds whether two panels at their
 * default width fit there side by side (`useOnePanelAtATime`).
 */
export interface StudioLayoutProps {
  /** The system and palette Studio's interface wears. */
  pairing: { system: string; palette: string }
  /** What the bar across the top holds. */
  bar: ReactNode
  /** The canvas, which fills the space under the bar, and the panels that float over it. */
  children: ReactNode
}

const OnePanel = createContext(false)

/**
 * Whether the space under the bar is too narrow for two panels side by side, so the page shows
 * one at a time. False outside a `StudioLayout`.
 */
export function useOnePanelAtATime(): boolean {
  return useContext(OnePanel)
}

/** A length token of the scope, in pixels. */
const tokenPixels = (element: HTMLElement, name: string) =>
  parseFloat(getComputedStyle(element).getPropertyValue(name)) || 0

export function StudioLayout({ pairing, bar, children }: StudioLayoutProps) {
  const { mode } = useMode()
  const workspace = useRef<HTMLDivElement>(null)
  const [one, setOne] = useState(false)

  // Measured before the first paint and again whenever the space changes size, so a page never
  // shows two panels in a space that holds one.
  useLayoutEffect(() => {
    const element = workspace.current
    if (element === null) return
    const measure = () =>
      setOne(
        !twoPanelsFit(
          element.getBoundingClientRect().width,
          tokenPixels(element, '--pm-space-10'),
          tokenPixels(element, '--pm-space-4'),
        ),
      )
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      className={styles.studio}
      data-system={pairing.system}
      data-palette={pairing.palette}
      data-mode={mode}
    >
      <OnePanel value={one}>
        <div className={styles.bar}>{bar}</div>
        <div ref={workspace} className={styles.workspace}>
          {children}
        </div>
      </OnePanel>
    </div>
  )
}
