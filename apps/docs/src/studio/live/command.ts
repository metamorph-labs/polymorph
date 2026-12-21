import type { ToolbarCommand } from '@polymorph/react-ui'

import { useProject } from '../state/context'
import { openConnectDialog, useLive } from './store'

/**
 * The bar's command that opens the Connect dialog. It is pressed while an agent is connected, and
 * off while no project is open, since an agent works in a project.
 */
export function useAgentCommand(): ToolbarCommand {
  const project = useProject()
  const { status } = useLive()
  const connected = status.kind === 'connected'
  return {
    id: 'agent',
    label: connected ? `${status.agent} connected` : 'Connect an agent',
    icon: 'connect',
    pressed: connected,
    disabled: project === null && !connected,
    onSelect: openConnectDialog,
  }
}
