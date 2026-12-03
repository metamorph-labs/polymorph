'use client'

import { useEffect, useState } from 'react'

/**
 * A modal surface's body, as a tab stop while it scrolls (`design/components/dialog.md`,
 * Dimensions; Drawer takes Dialog's rule).
 *
 * The body is the panel's one scrolling region, so the title and the actions stay in place. A
 * region that scrolls must be reachable from the keyboard, or a reader who cannot point cannot
 * read past its first screen, and a field near its top does not bring the text below the last
 * one into reach. So while the body overflows it is a tab stop, a `group` named by the panel's
 * title, as ArtifactPane's body is, and a body that fits is not a stop. It is measured when it
 * mounts, when its box resizes, and when its content changes, because a body of fixed height
 * that gains content does not resize.
 */
export interface ScrollingBody {
  /** The body's ref. */
  readonly ref: (node: HTMLDivElement | null) => void
  /** Spread on the body: a tab stop, a group and its name while it overflows, else nothing. */
  readonly attrs: { tabIndex?: 0; role?: 'group'; 'aria-label'?: string }
}

export function useScrollingBody(title: string): ScrollingBody {
  const [body, setBody] = useState<HTMLDivElement | null>(null)
  // The body that overflows, so a panel that opens again starts from its new body, unmeasured.
  const [overflowing, setOverflowing] = useState<HTMLDivElement | null>(null)

  useEffect(() => {
    if (body === null) return
    const measure = () => setOverflowing(body.scrollHeight > body.clientHeight ? body : null)
    measure()
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
    resize?.observe(body)
    const mutation =
      typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(measure)
    mutation?.observe(body, { childList: true, characterData: true, subtree: true })
    return () => {
      resize?.disconnect()
      mutation?.disconnect()
    }
  }, [body])

  return {
    ref: setBody,
    attrs:
      overflowing !== null && overflowing === body
        ? { tabIndex: 0, role: 'group', 'aria-label': title }
        : {},
  }
}
