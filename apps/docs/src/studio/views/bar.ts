import type { ToolbarCommand } from '@polymorph/react-ui'

import { useProject, useSetView, useView } from '../state/context'
import { viewNames } from './ViewsNotice'
import { NO_VIEWS, viewsOn } from './views'

/**
 * The bar's command for the views, for the page to place in the bar: while a view is on it says
 * which, wherever Studio is, on the canvas as in the preview, and a press turns every view off.
 * While every view is off there is no command, and the views are turned on from the preview's
 * switches or by their keys (`commands.ts`).
 */
export function useViewsCommand(): ToolbarCommand | null {
  const project = useProject()
  const view = useView()
  const setView = useSetView()
  if (project === null || viewsOn(view.views).length === 0) return null
  return {
    id: 'views',
    label: `Previewing: ${viewNames(view.views)}`,
    pressed: true,
    onSelect: () => setView({ views: NO_VIEWS }),
  }
}
