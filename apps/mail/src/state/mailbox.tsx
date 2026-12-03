import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

import { toast } from '@polymorph/react-ui'

import type { Conversation } from '../data/types'
import {
  change as changed,
  conversationsIn,
  inFolder,
  neighbour,
  type Change,
} from '../logic/mailbox'
import { mailPath, navigate, type View } from '../router'
import { MAIL } from '../words'
import { useCommands } from './commands'
import { useMail } from './store'
import type { Picker } from '../parts/TriageBar'

/** Which bar has a picker open: the open conversation's, or the ticked rows'. */
export interface OpenPicker {
  on: 'thread' | 'selection'
  picker: Picker
}

interface Pickers {
  open: OpenPicker | null
  setOpen: (open: OpenPicker | null) => void
}

const PickerContext = createContext<Pickers | null>(null)

/** Holds which picker is open, so a key pressed on the page opens one in either bar. */
export function PickerProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<OpenPicker | null>(null)
  const pickers = useMemo(() => ({ open, setOpen }), [open])
  return <PickerContext.Provider value={pickers}>{children}</PickerContext.Provider>
}

export function usePickers(): Pickers {
  const pickers = useContext(PickerContext)
  if (pickers === null) throw new Error('mail: usePickers outside PickerProvider')
  return pickers
}

export interface Mailbox {
  /** Every conversation the view holds, newest first. */
  all: Conversation[]
  /** The conversation the address names, in the view or not. */
  open: Conversation | undefined
  /** The ticked conversations that the view holds. */
  selected: Conversation[]
  /**
   * Applies a change. When the open conversation leaves the view by it, the page moves on as
   * the person's preference says, and a conversation marked unread is closed.
   */
  act: (targets: readonly Conversation[], change: Change) => void
  /** Deletes for good. */
  purge: (targets: readonly Conversation[]) => void
}

/** A view of the mailbox and the acts on it, as the page and the selection bar both use them. */
export function useMailbox(view: View, conversationId: string | null): Mailbox {
  const { state, dispatch, now } = useMail()
  const commands = useCommands()

  const all = useMemo(
    () => conversationsIn(state.conversations, view, now, state.account),
    [state.conversations, view, now, state.account],
  )
  const open =
    conversationId === null
      ? undefined
      : state.conversations.find((held) => held.id === conversationId)
  const selected = useMemo(
    () => all.filter((held) => state.selection.includes(held.id)),
    [all, state.selection],
  )

  return useMemo<Mailbox>(() => {
    const stays = (conversation: Conversation) =>
      view.kind === 'folder'
        ? inFolder(conversation, view.folder, now)
        : conversation.labels.includes(view.labelId) && conversation.place !== 'trash'
    const moveOn = (leaving: readonly string[]) => {
      if (open === undefined) return
      const after = state.preferences?.afterArchive ?? 'next'
      const rest = all
        .map((held) => held.id)
        .filter((id) => id === open.id || !leaving.includes(id))
      const next = after === 'list' ? null : neighbour(rest, open.id, after)
      navigate(mailPath(view, next), { replace: true })
    }
    return {
      all,
      open,
      selected,
      act: (targets, change) => {
        const ids = targets.map((held) => held.id)
        if (open !== undefined && ids.includes(open.id)) {
          if (!stays(changed(open, change))) moveOn(ids)
          else if (change.kind === 'read' && !change.read) navigate(mailPath(view))
        }
        commands.triage(ids, change)
      },
      purge: (targets) => {
        const ids = targets.map((held) => held.id)
        if (open !== undefined && ids.includes(open.id)) moveOn(ids)
        dispatch({ type: 'purge', ids })
        toast({ title: MAIL.done.purged(ids.length), durationMs: 4000 })
      },
    }
  }, [all, open, selected, view, now, state.preferences, commands, dispatch])
}
