import { useMode } from '@polymorph/react'
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import styles from './player-surface.module.css'

/**
 * Play's surface: the whole window, over Studio, holding a row of the player's controls across
 * the top, the screen being played under it and, at the end edge, what the screen leads to.
 *
 * It is a modal dialog. It is drawn at the end of the page's body, so no panel of Studio and no
 * transform of the canvas holds it, and while it is open the rest of the page is inert: a reader
 * and the keyboard reach only the player. Menus a member opens from inside it are added to the
 * page after it, so they are not inert and draw over it. Focus goes to the surface as it opens,
 * so a reader says its name, and back to what had it once it closes. Escape closes it, unless a
 * member inside used the key: inside the screen's own frame, Escape belongs to the screen. What
 * the player says as the screen changes is said through a status that only a reader hears.
 *
 * It wears Studio's pairing, as `StudioLayout` does, because it is outside that frame.
 *
 * Harness, because no member covers the window with a surface that holds another document.
 */
export interface PlayerSurfaceProps {
  /** The system and palette Studio's interface wears. */
  pairing: { system: string; palette: string }
  /** The dialog's name, which a reader says as it opens. */
  label: string
  /** The player's row of controls. */
  bar: ReactNode
  /** What the screen leads to, at the end edge, or nothing. */
  aside?: ReactNode
  /** The screen being played. */
  children: ReactNode
  /** What a reader is told as it changes: the screen that has opened. */
  said: string
  /** Escape outside the screen. */
  onClose: () => void
  /** A key pressed while focus is on the player and not in the screen, before Escape is read. */
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void
}

export function PlayerSurface({
  pairing,
  label,
  bar,
  aside,
  children,
  said,
  onClose,
  onKeyDown: onKey,
}: PlayerSurfaceProps) {
  const { mode } = useMode()
  const surface = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useLayoutEffect(() => {
    close.current = onClose
  })

  // The rest of the page is inert while the player is open, and focus comes back to what had it.
  useEffect(() => {
    const element = surface.current
    if (element === null) return
    const before = document.activeElement
    const host = element.parentElement === document.body ? element : null
    const made: Element[] = []
    for (const child of document.body.children) {
      if (child === host || child.hasAttribute('inert')) continue
      child.setAttribute('inert', '')
      made.push(child)
    }
    element.focus()
    return () => {
      for (const child of made) child.removeAttribute('inert')
      if (before instanceof HTMLElement && before.isConnected) before.focus()
    }
  }, [])

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    onKey?.(event)
    if (event.key !== 'Escape' || event.defaultPrevented) return
    event.preventDefault()
    close.current()
  }

  return createPortal(
    <div
      ref={surface}
      className={styles.surface}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      data-system={pairing.system}
      data-palette={pairing.palette}
      data-mode={mode}
      data-player=""
      onKeyDown={onKeyDown}
    >
      <div className={styles.bar}>{bar}</div>
      <div className={styles.stage}>{children}</div>
      {aside === undefined ? null : <div className={styles.aside}>{aside}</div>}
      <p className={styles.said} role="status">
        {said}
      </p>
    </div>,
    document.body,
  )
}
