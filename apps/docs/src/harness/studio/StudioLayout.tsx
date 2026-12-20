import { useMode } from '@polymorph/react'
import type { ReactNode } from 'react'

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
 */
export interface StudioLayoutProps {
  /** The system and palette Studio's interface wears. */
  pairing: { system: string; palette: string }
  /** What the bar across the top holds. */
  bar: ReactNode
  /** The canvas, which fills the space under the bar, and the panels that float over it. */
  children: ReactNode
}

export function StudioLayout({ pairing, bar, children }: StudioLayoutProps) {
  const { mode } = useMode()
  return (
    <div
      className={styles.studio}
      data-system={pairing.system}
      data-palette={pairing.palette}
      data-mode={mode}
    >
      <div className={styles.bar}>{bar}</div>
      <div className={styles.workspace}>{children}</div>
    </div>
  )
}
