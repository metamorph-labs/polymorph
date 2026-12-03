'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

import { readMotionEnvironment, resolveBinding } from '@polymorph/react/motion'

/**
 * A notice's departure when a person or an agent dismisses it, which Alert and Banner share
 * (`alert.dismiss`, `design/motion/motion.md` §9). The member plays the departure and the
 * application owns the unmount: `closing` turns true, the recipe closes the row on the member's
 * `data-state="closed"`, and `onDismiss` runs once the row has closed.
 *
 * The binding sets the wait. `collapse` in exit mode fades the content over the first half and
 * closes the row over the second. Both are zero at `none`, so `onDismiss` runs at once. Under
 * reduced motion only the size is instant, so the wait is the longer of the two. The environment
 * is read from the member's node when it is dismissed, so a `[data-motion]` scope above it
 * applies and a notice nobody dismisses costs nothing.
 *
 * If the application removes the member before the row has closed, for example on a route
 * change, `onDismiss` does not run afterwards, and an agent's step still ends.
 */
export function useDeparture(
  root: RefObject<HTMLElement | null>,
  onDismiss: (() => void) | undefined,
): {
  /** Whether the departure is playing. */
  closing: boolean
  /** Starts the departure, as the ✕ does. */
  dismiss: () => void
  /** Starts the departure for an agent: the step ends once `onDismiss` has run. */
  dismissForAgent: () => Promise<void>
} {
  const [closing, setClosing] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // Ends an agent's dismiss: once `onDismiss` has run, or once the member has unmounted first.
  const settle = useRef<(() => void) | undefined>(undefined)

  useEffect(
    () => () => {
      clearTimeout(timer.current)
      settle.current?.()
    },
    [],
  )

  const dismiss = useCallback(() => {
    if (!onDismiss) return
    setClosing(true)
    const departure = resolveBinding(
      'alert.dismiss',
      readMotionEnvironment(root.current ?? document.documentElement),
    )
    const runtime =
      departure.kind === 'collapse'
        ? Math.max(departure.sizeDurationMs, departure.contentFadeMs)
        : 0
    const done = () => {
      onDismiss()
      settle.current?.()
    }
    clearTimeout(timer.current)
    if (runtime === 0) {
      done()
      return
    }
    timer.current = setTimeout(done, runtime)
  }, [root, onDismiss])

  const dismissForAgent = useCallback(
    () =>
      new Promise<void>((resolve) => {
        settle.current = () => {
          settle.current = undefined
          resolve()
        }
        dismiss()
      }),
    [dismiss],
  )

  return { closing, dismiss, dismissForAgent }
}
