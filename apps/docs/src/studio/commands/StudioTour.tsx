import { Tour } from '@polymorph/react-ui'
import { useEffect, useMemo } from 'react'

import { COVERED } from '../../harness/studio/covered'
import { useProject, useSession } from '../state/context'
import {
  endTour,
  showTour,
  showTourStep,
  tourSeen,
  tourSteps,
  TOUR_MESSAGES,
  useTourState,
} from './tour'

export interface StudioTourProps {
  /**
   * Whether the tour shows by itself the first time a project is on show in this browser. The
   * Help menu's "Show the tour" shows it either way.
   */
  firstOpen: boolean
}

/** A dialog of the page or a member, open over it. */
const OPEN_DIALOG = '[role="dialog"], [role="alertdialog"]'

/** How often the tour looks again for a dialog to close before it shows. */
const WAIT = 250

/**
 * The first-time tour (`tour.ts`), drawn once on the page inside Studio's provider. It waits for
 * any dialog open over the page to close, such as New's, so it never opens over another one.
 */
export function StudioTour({ firstOpen }: StudioTourProps) {
  const opened = useProject() !== null
  const { open, step } = useTourState()
  const steps = useMemo(() => tourSteps(), [])

  // The design panel's step speaks of the system, so the panel shows it while that step does, and
  // then what it showed before.
  const session = useSession()
  const onSystem = open && steps[step]?.id === 'design'
  useEffect(() => {
    if (!onSystem) return
    const { start, panels } = session.view.getSnapshot()
    session.view.set({ start: 'system', panels: { ...panels, design: true } })
    return () =>
      session.view.set({
        start,
        panels: {
          ...session.view.getSnapshot().panels,
          // Where the panel covers the canvas, it folds again, so the next step's part is in view.
          design: panels.design && !window.matchMedia(COVERED).matches,
        },
      })
  }, [onSystem, session])

  // The tour belongs to the page: it ends when the page goes.
  useEffect(() => endTour, [])

  useEffect(() => {
    if (!firstOpen || !opened || tourSeen()) return
    const timer = window.setInterval(() => {
      if (document.querySelector(OPEN_DIALOG) !== null) return
      window.clearInterval(timer)
      if (!tourSeen()) showTour()
    }, WAIT)
    return () => window.clearInterval(timer)
  }, [firstOpen, opened])

  return (
    <Tour
      steps={steps}
      open={open}
      step={step}
      onStepChange={showTourStep}
      onEnd={endTour}
      messages={TOUR_MESSAGES}
    />
  )
}
