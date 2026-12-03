import { useMemo } from 'react'

import { toast } from '@polymorph/react-ui'

import type { AccountId, Conversation, Draft, DraftMode, Party, Place } from '../data/types'
import { whenText } from '../format'
import { blankDraft, draftFor, isUntouched, sendProblem } from '../logic/compose'
import { isUnread, type Change } from '../logic/mailbox'
import { navigate, paths } from '../router'
import { COMPOSE, MAIL } from '../words'
import { myAddresses, useMail, type MailState } from './store'

/**
 * What a person does to mail, as the screens call it. Each act changes the store and says what
 * it did in a toast with an Undo, so the list, the thread's toolbar, the context menu, the
 * palette and the keys all do the same thing in the same words.
 */

const UNDO_MS = 8000

export interface Commands {
  /** Applies one change to some conversations and offers to undo it. */
  triage: (ids: readonly string[], change: Change) => void
  archive: (ids: readonly string[]) => void
  move: (ids: readonly string[], place: Place) => void
  /** Marks every one read when any is unread, else marks them unread. */
  toggleRead: (conversations: readonly Conversation[]) => void
  toggleStar: (conversation: Conversation) => void
  snooze: (ids: readonly string[], until: string | null) => void
  label: (ids: readonly string[], labelId: string, on: boolean) => void
  undo: () => void
  /** Starts a reply or a forward in a conversation, or returns the draft it already has. */
  answer: (conversation: Conversation, mode: Exclude<DraftMode, 'new'>, messageId?: string) => Draft
  /** Starts a new message and opens its page. */
  compose: (to?: Party[]) => void
  /** Sends a draft, at once or at `sendAt`. Returns what stops it, or null when it went. */
  send: (draft: Draft, sendAt?: string) => 'noRecipient' | 'noSubject' | null
  /** Takes back a message that has not left yet. Its draft returns. */
  unsend: (messageId: string) => void
}

function said(change: Change, count: number, state: MailState): string {
  const words = MAIL.done
  switch (change.kind) {
    case 'move':
      return change.place === 'archive'
        ? words.archived(count)
        : change.place === 'trash'
          ? words.trashed(count)
          : words.toInbox(count)
    case 'read':
      return change.read ? words.read(count) : words.unread(count)
    case 'star':
      return change.starred ? words.starred(count) : words.unstarred(count)
    case 'snooze':
      return change.until === null ? words.unsnoozed : words.snoozed(count, whenText(change.until))
    case 'label': {
      const name = state.labels.find((label) => label.id === change.labelId)?.name ?? ''
      return change.on ? words.labelled(count, name) : words.unlabelled(count, name)
    }
  }
}

export function useCommands(): Commands {
  const { state, dispatch, newId, clock } = useMail()

  return useMemo<Commands>(() => {
    const undo = () => {
      dispatch({ type: 'undo' })
      // The toast that offered this undo has nothing left to offer.
      toast.dismiss('triage')
      toast({ title: MAIL.done.undone, durationMs: 2500 })
    }
    const triage = (ids: readonly string[], change: Change) => {
      if (ids.length === 0) return
      dispatch({ type: 'triage', ids: [...ids], change })
      toast({
        id: 'triage',
        title: said(change, ids.length, state),
        action: { label: MAIL.done.undo, onClick: undo },
        durationMs: UNDO_MS,
      })
    }
    const signature = (account: AccountId) =>
      state.preferences?.signatures[account] ?? { format: 'polymorph-rich-text/1', blocks: [] }

    const unsend = (messageId: string) => {
      dispatch({ type: 'unsend', messageId })
      toast.dismiss(`send-${messageId}`)
    }

    return {
      triage,
      archive: (ids) => triage(ids, { kind: 'move', place: 'archive' }),
      move: (ids, place) => triage(ids, { kind: 'move', place }),
      toggleRead: (conversations) =>
        triage(
          conversations.map((held) => held.id),
          { kind: 'read', read: conversations.some(isUnread) },
        ),
      toggleStar: (conversation) =>
        triage([conversation.id], { kind: 'star', starred: !conversation.starred }),
      snooze: (ids, until) => triage(ids, { kind: 'snooze', until }),
      label: (ids, labelId, on) => triage(ids, { kind: 'label', labelId, on }),
      undo,
      answer: (conversation, mode, messageId) => {
        // One draft at a time in a conversation. Its composer changes what kind of answer it is.
        const held = state.drafts.find((draft) => draft.conversationId === conversation.id)
        if (held !== undefined) return held
        const draft = draftFor(
          conversation,
          mode,
          {
            id: newId('d'),
            at: clock(),
            account: conversation.account,
            signature: signature(conversation.account),
            mine: myAddresses(state),
          },
          messageId,
        )
        dispatch({ type: 'saveDraft', draft })
        return draft
      },
      compose: (to = []) => {
        const account: AccountId = state.account === 'all' ? 'work' : state.account
        // A new message nobody has written in is used again, so Drafts does not fill with them.
        const blank = state.drafts.find(
          (held) => held.mode === 'new' && isUntouched(held, signature(held.account)),
        )
        if (blank !== undefined && to.length === 0) {
          navigate(paths.compose(blank.id))
          return
        }
        const draft = blankDraft(
          { id: newId('d'), at: clock(), account, signature: signature(account), mine: [] },
          to,
        )
        dispatch({ type: 'saveDraft', draft })
        navigate(paths.compose(draft.id))
      },
      send: (draft, sendAt) => {
        const problem = sendProblem(draft)
        if (problem !== null) return problem
        // The newest text is stored before it is sent, because the send reads the stored draft.
        dispatch({ type: 'saveDraft', draft })
        dispatch({ type: 'send', draftId: draft.id, at: clock(), sendAt })
        const messageId = `m-${draft.id}`
        if (sendAt === undefined) {
          toast({
            id: `send-${messageId}`,
            title: COMPOSE.sending.title,
            action: {
              label: COMPOSE.sending.undo,
              onClick: () => {
                unsend(messageId)
                toast({ title: COMPOSE.sending.undone, durationMs: 4000 })
                if (draft.conversationId === undefined) navigate(paths.compose(draft.id))
              },
            },
            durationMs: (state.preferences?.undoSeconds ?? 10) * 1000,
          })
        } else {
          toast({
            id: `send-${messageId}`,
            title: COMPOSE.sending.scheduled(whenText(sendAt)),
            action: {
              label: COMPOSE.sending.cancel,
              onClick: () => {
                unsend(messageId)
                toast({ title: COMPOSE.sending.cancelled, durationMs: 4000 })
                if (draft.conversationId === undefined) navigate(paths.compose(draft.id))
              },
            },
            durationMs: UNDO_MS,
          })
        }
        return null
      },
      unsend,
    }
  }, [state, dispatch, newId, clock])
}
