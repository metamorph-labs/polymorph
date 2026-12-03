import { useEffect } from 'react'

import { DetailPage, toast } from '@polymorph/react-ui'

import { Missing } from '../parts/Missing'
import { Thread } from '../parts/Thread'
import { TriageBar } from '../parts/TriageBar'
import { goBack, navigate, paths } from '../router'
import { useCommands } from '../state/commands'
import { usePickers } from '../state/mailbox'
import { useMail } from '../state/store'
import { MAIL } from '../words'

export interface ThreadPageProps {
  conversationId: string
}

/**
 * One conversation as a page of its own, which a search result, a notice or a shared link opens.
 * The acts are the mailbox's. The conversation stays on the page after one, so the person sees
 * what it did.
 */
export function ThreadPage({ conversationId }: ThreadPageProps) {
  const { state, dispatch, now } = useMail()
  const commands = useCommands()
  const pickers = usePickers()
  const conversation = state.conversations.find((held) => held.id === conversationId)

  const count = conversation?.messages.length
  const markRead = state.preferences?.markReadOnOpen !== false
  useEffect(() => {
    if (count === undefined || !markRead) return
    dispatch({
      type: 'triage',
      ids: [conversationId],
      change: { kind: 'read', read: true },
      silent: true,
    })
  }, [conversationId, count, markRead, dispatch])

  if (conversation === undefined) {
    return (
      <Missing
        title={MAIL.thread.missingTitle}
        body={MAIL.thread.missingBody}
        href={paths.inbox}
        action={MAIL.back}
      />
    )
  }

  return (
    <DetailPage
      title={conversation.subject === '' ? MAIL.row.noSubject : conversation.subject}
      backLabel={MAIL.thread.back}
      onBack={() => goBack(paths.inbox)}
      actions={
        <TriageBar
          conversations={[conversation]}
          labels={state.labels}
          now={now}
          star
          picker={pickers.open?.on === 'thread' ? pickers.open.picker : null}
          onPicker={(picker) => pickers.setOpen(picker === null ? null : { on: 'thread', picker })}
          onChange={(change) => commands.triage([conversation.id], change)}
          onPurge={() => {
            dispatch({ type: 'purge', ids: [conversation.id] })
            toast({ title: MAIL.done.purged(1), durationMs: 4000 })
            navigate(paths.inbox, { replace: true })
          }}
        />
      }
    >
      <Thread conversation={conversation} heading={false} />
    </DetailPage>
  )
}
