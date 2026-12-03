import { FormPage } from '@polymorph/react-ui'

import type { Draft } from '../data/types'
import { useComposer } from '../parts/Composer'
import { Missing } from '../parts/Missing'
import { goBack, navigate, paths } from '../router'
import { useMail } from '../state/store'
import { COMPOSE } from '../words'

export interface ComposePageProps {
  draftId: string
}

interface WritingProps {
  draft: Draft
}

function Writing({ draft }: WritingProps) {
  const { state } = useMail()
  const conversation = state.conversations.find((held) => held.id === draft.conversationId)
  const leave = () =>
    navigate(conversation === undefined ? paths.inbox : paths.thread(conversation.id), {
      replace: true,
    })
  const { fields, actions, overlays } = useComposer(draft, { page: true, onLeave: leave })

  return (
    <>
      <FormPage
        title={draft.mode === 'new' ? COMPOSE.title : COMPOSE.modes[draft.mode]}
        description={
          conversation === undefined
            ? COMPOSE.description
            : draft.mode === 'forward'
              ? COMPOSE.forwardOf(conversation.subject)
              : COMPOSE.replyTo(conversation.subject)
        }
        backLabel={COMPOSE.back}
        onBack={() => goBack(paths.folder('drafts'))}
        actions={actions}
      >
        {fields}
      </FormPage>
      {overlays}
    </>
  )
}

/**
 * A message on a page of its own: a new one, or a draft opened from Drafts. The draft is in the
 * address, so a reload or the back button returns to what was written.
 */
export function ComposePage({ draftId }: ComposePageProps) {
  const { state } = useMail()
  const draft = state.drafts.find((held) => held.id === draftId)
  if (draft === undefined) {
    return (
      <Missing
        title={COMPOSE.missingTitle}
        body={COMPOSE.missingBody}
        href={paths.folder('drafts')}
        action={COMPOSE.toDrafts}
      />
    )
  }
  return <Writing key={draft.id} draft={draft} />
}
