import { Tour } from '@polymorph/react-ui'
import { useEffect, useMemo } from 'react'

import { useProject } from '../state/context'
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
