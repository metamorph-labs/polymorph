/**
 * The conversation with the scripted assistant: the thread above the composer.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import {
  ChatThread,
  ConversationPage,
  PromptInput,
  Stack,
  type PromptInputMessages,
} from '@polymorph/react-ui'
import type { Words } from '../../data/types'
import type { ReactNode } from 'react'

export interface AssistantViewProps {
  /** The screen's words, from the data file. */
  words: Words['assistant']
  threadLabel: string
  streaming: boolean
  /** The empty state with the suggested prompts as Buttons: a spec has no loop. */
  empty: ReactNode
  /** The ChatMessages: a spec has no loop. */
  turns: ReactNode
  /** The suggested prompts as one row that scrolls sideways, once the conversation has a turn; nothing before that, when the empty state holds them. */
  suggestionRow: ReactNode
  draft: string
  onDraftChange: (value: string) => void
  onSend: (value: string) => void
  onStop: () => void
  stopMessages: PromptInputMessages | undefined
}

export function AssistantView({
  words,
  threadLabel,
  streaming,
  empty,
  turns,
  suggestionRow,
  draft,
  onDraftChange,
  onSend,
  onStop,
  stopMessages,
}: AssistantViewProps) {
  return (
    <ConversationPage
      title={words.title}
      thread={
        <ChatThread label={threadLabel} streaming={streaming} empty={empty}>
          {turns}
        </ChatThread>
      }
      composer={
        <Stack gap={3}>
          {suggestionRow}
          <PromptInput
            label={words.composerLabel}
            placeholder={words.composerPlaceholder}
            value={draft}
            onChange={onDraftChange}
            onSubmit={onSend}
            onStop={onStop}
            streaming={streaming}
            messages={stopMessages}
          />
        </Stack>
      }
    />
  )
}
