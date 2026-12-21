import { useLayoutEffect, useRef, type ReactNode } from 'react'

/**
 * What moves when Play changes screens: the screen on show leaves, and once the next one is drawn
 * it arrives. Each is one animation of the Web Animations API on this element, run from the
 * numbers it is given, which are the motion tokens of the next screen's system
 * (`flows/motion.ts`). A duration of zero changes at once.
 *
 * It holds its own place and draws nothing of its own, and it adds no motion to the page's CSS:
 * the application rules keep motion out of stylesheets, and the numbers here come from a system's
 * tokens, never from this file.
 *
 * Harness, because the change between two screens of a prototype is Studio's, and no member
 * moves a document between two drawings.
 */

/** One half of a screen change: its length in milliseconds and its curve. */
export interface ChangeHalf {
  duration: number
  easing: string
}

/** A screen change, or one half of it. */
export interface StageChange {
  /** Names this change; a new one starts its half. */
  id: number
  /** The screen on show leaves, or the next one arrives. */
  phase: 'leave' | 'enter'
  /**
   * How far the screen travels, in CSS pixels, along the line of reading: positive toward the
   * end, as going forward does, negative toward the start, as going back does. Zero fades only.
   */
  travel: number
  half: ChangeHalf
}

export interface PlayStageProps {
  change: StageChange | null
  /** The screen on show has left, for the change named `id`. */
  onLeft: (id: number) => void
  children: ReactNode
}

export function PlayStage({ change, onLeft, children }: PlayStageProps) {
  const element = useRef<HTMLDivElement>(null)
  const running = useRef<Animation | null>(null)
  const left = useRef(onLeft)
  useLayoutEffect(() => {
    left.current = onLeft
  })

  useLayoutEffect(() => {
    const target = element.current
    if (change === null || target === null) return
    const { id, phase, travel, half } = change
    const away = `${String(-travel)}px 0`
    const from = `${String(travel)}px 0`
    // The leave's last frame is held until the next screen arrives, so nothing flashes between.
    const previous = running.current
    if (half.duration <= 0 || typeof target.animate !== 'function') {
      previous?.cancel()
      running.current = null
      target.style.opacity = phase === 'leave' ? '0' : ''
      if (phase === 'leave') queueMicrotask(() => left.current(id))
      return
    }
    target.style.opacity = ''
    const keyframes =
      phase === 'leave'
        ? [
            { opacity: 1, translate: '0 0' },
            { opacity: 0, translate: away },
          ]
        : [
            { opacity: 0, translate: from },
            { opacity: 1, translate: '0 0' },
          ]
    const animation = target.animate(keyframes, {
      duration: half.duration,
      easing: half.easing,
      fill: phase === 'leave' ? 'forwards' : 'none',
    })
    previous?.cancel()
    running.current = animation
    if (phase === 'leave') {
      animation.finished.then(
        () => left.current(id),
        () => {},
      )
    }
  }, [change])

  return (
    <div ref={element} data-play-stage="">
      {children}
    </div>
  )
}
