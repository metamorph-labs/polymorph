import { Button, Card, Inline, Text } from '@polymorph/react-ui'

import type { View } from '../router'
import { useMailbox, usePickers } from '../state/mailbox'
import { useMail } from '../state/store'
import { MAIL } from '../words'
import { TriageBar } from './TriageBar'

export interface SelectionBarProps {
  view: View
  conversationId: string | null
}

/**
 * The ticked conversations and the acts on all of them at once. The shell draws it in its dock
 * while any row is ticked, so it stays in reach however far the list has scrolled.
 */
export function SelectionBar({ view, conversationId }: SelectionBarProps) {
  const { state, dispatch, now } = useMail()
  const { selected, act, purge } = useMailbox(view, conversationId)
  const { open, setOpen } = usePickers()
  if (selected.length === 0) return null

  return (
    <Card as="section">
      <Inline gap={3} align="center" justify="between" wrap>
        <Text>{MAIL.bar.selected(selected.length)}</Text>
        <Inline gap={2} align="center" wrap>
          <TriageBar
            conversations={selected}
            labels={state.labels}
            now={now}
            picker={open?.on === 'selection' ? open.picker : null}
            onPicker={(picker) => setOpen(picker === null ? null : { on: 'selection', picker })}
            onChange={(change) => act(selected, change)}
            onPurge={() => purge(selected)}
          />
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            icon="close"
            label={MAIL.bar.clear}
            onClick={() => dispatch({ type: 'select', ids: [] })}
          />
        </Inline>
      </Inline>
    </Card>
  )
}
