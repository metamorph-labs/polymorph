import type { ReactNode } from 'react'

import styles from './stage.module.css'

interface StageProps {
  system: string
  palette: string
  mode: 'light' | 'dark'
  /** The pairing's own stylesheet, when the page has not installed one for it. */
  css?: string
  children: ReactNode
}

/**
 * A framed region that wears its own pairing: a nested scope with the page
 * surface painted behind it. The members inside read the scope's tokens, so one
 * screen can be shown in a look the rest of the page does not wear.
 *
 * `css` is the block of a pairing made on the page. It is written beside the
 * scope and replaced whenever the pairing changes, which a block appended to
 * the document's head once per pairing cannot be.
 */
export function Stage({ system, palette, mode, css, children }: StageProps) {
  return (
    <>
      {css === undefined ? null : <style>{css}</style>}
      <div className={styles.stage} data-system={system} data-palette={palette} data-mode={mode}>
        {children}
      </div>
    </>
  )
}
