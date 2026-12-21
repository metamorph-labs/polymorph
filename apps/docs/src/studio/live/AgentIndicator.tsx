import { Button } from '@polymorph/react-ui'

import { openConnectDialog, useLive } from './store'

/**
 * The bar's mark of a connected agent: its name, and a press that opens the Connect dialog, where
 * the designer ends the connection. It draws nothing while no agent is connected.
 */
export function AgentIndicator() {
  const { status } = useLive()
  if (status.kind !== 'connected') return null
  return (
    <Button
      variant="ghost"
      tone="accent"
      size="sm"
      icon="connect"
      label={`${status.agent} connected`}
      onClick={openConnectDialog}
    />
  )
}
