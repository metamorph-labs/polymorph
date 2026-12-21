import type { ToolbarCommand } from '@polymorph/react-ui'

import { closeComments } from '../comments/view'
import type { KeyCommand } from '../shell/commands'
import { typingIn } from '../shell/keys'
import type { StudioSlotProps } from '../shell/slots'
import { useProject, useSetView, useView } from '../state/context'
import type { StudioView } from '../state/view-store'
import { handoffView, toggleHandoff, useHandoffView } from './view'

/**
 * The bar's Handoff command and its key. Both open the Handoff panel when it is closed and close
 * it when it is open. Opening it folds the History and closes the Comments panel, which are drawn
 * at the same edge.
 *
 * The key is Shift with D, the key Figma's Dev Mode uses, with no other modifier and while the
 * person is not typing. Command or Control with D stays Duplicate.
 */

/** The change to the view that opening the panel makes: the History folds, since it shares the edge. */
export function handoffOpened(view: Pick<StudioView, 'panels'>): Partial<StudioView> | null {
  return view.panels.history ? { panels: { ...view.panels, history: false } } : null
}

/** Opens or closes the panel, making way for it at its edge when it opens. */
function toggle(view: Pick<StudioView, 'panels'>, setView: (change: Partial<StudioView>) => void) {
  const opening = !handoffView().open
  toggleHandoff()
  if (!opening) return
  closeComments()
  const change = handoffOpened(view)
  if (change !== null) setView(change)
}

/** The bar's Handoff command: pressed while the panel is open, and off while no project is open. */
export function useHandoffCommand(): ToolbarCommand {
  const project = useProject()
  const view = useView()
  const setView = useSetView()
  const { open } = useHandoffView()
  return {
    id: 'handoff',
    label: 'Handoff',
    pressed: open,
    disabled: project === null,
    onSelect: () => toggle(view, setView),
  }
}

/** Shift with D opens or closes the Handoff panel. */
export const HANDOFF_KEYS: KeyCommand = {
  id: 'handoff',
  run(keys, target, slot: StudioSlotProps) {
    if (keys.metaKey || keys.ctrlKey || keys.altKey || !keys.shiftKey) return false
    if (keys.key.toLowerCase() !== 'd' || typingIn(target)) return false
    toggle(slot.view, slot.setView)
    return true
  },
}
