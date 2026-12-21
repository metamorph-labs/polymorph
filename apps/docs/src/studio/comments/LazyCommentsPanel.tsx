import { lazy, Suspense } from 'react'

import type { CommentsPanelProps } from './CommentsPanel'

/** The panel's module, loaded the first time the panel opens. */
const Panel = lazy(() =>
  import('./CommentsPanel').then((module) => ({ default: module.CommentsPanel })),
)

/**
 * The Comments panel as the page places it: the same props as `CommentsPanel`, with its module
 * loaded the first time the panel is drawn, so the page does not carry it before.
 */
export function LazyCommentsPanel(props: CommentsPanelProps) {
  return (
    <Suspense fallback={null}>
      <Panel {...props} />
    </Suspense>
  )
}
