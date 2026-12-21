import { lazy, Suspense } from 'react'

import type { HandoffPanelProps } from './HandoffPanel'
import { useHandoffView } from './view'

/** The panel's module, loaded the first time the panel opens. */
const Panel = lazy(() =>
  import('./HandoffPanel').then((module) => ({ default: module.HandoffPanel })),
)

/**
 * The Handoff panel as the page places it: the same props as `HandoffPanel`, drawn only while the
 * panel is open (`useHandoffView().open`). Its module loads the first time it opens, and the code
 * writers load when it first shows code, so a page that never opens it carries neither.
 */
export function LazyHandoffPanel(props: HandoffPanelProps) {
  const { open } = useHandoffView()
  if (!open) return null
  return (
    <Suspense fallback={null}>
      <Panel {...props} />
    </Suspense>
  )
}
