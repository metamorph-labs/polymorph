/**
 * The conversation with the scripted assistant: the thread above the composer.
 *
 * Emitted from a screen spec (`polymorph-screen/1`). Composition and bindings only:
 * this file holds no state, computes nothing, and expresses no style — the
 * container that renders it owns all three.
 */

import {
  Button,
  ChatThread,
  ConversationPage,
  EmptyState,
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
  /** The suggested prompts, as Buttons in the empty conversation. A press sends the prompt. */
  suggestions: string[]
  /** The ChatMessages. A reply is the app's own composition of the parts that have arrived. */
  turns: ReactNode
  /** The suggested prompts above the composer once the conversation has a turn; none before that, when the empty state holds them. */
  suggestedPrompts: string[] | undefined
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
  suggestions,
  turns,
  suggestedPrompts,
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
        <ChatThread
          label={threadLabel}
          streaming={streaming}
          empty={
            <EmptyState
              icon="comment"
              title={words.emptyTitle}
              description={words.emptyBody}
              action={
                <Stack gap={2}>
                  {suggestions.map((prompt) => (
                    <Button
                      key={prompt}
                      variant="soft"
                      label={prompt}
                      onClick={() => onSend(prompt)}
                    />
                  ))}
                </Stack>
              }
            />
          }
        >
          {turns}
        </ChatThread>
      }
      composer={
        <PromptInput
          label={words.composerLabel}
          placeholder={words.composerPlaceholder}
          value={draft}
          onChange={onDraftChange}
          onSubmit={onSend}
          onStop={onStop}
          streaming={streaming}
          messages={stopMessages}
          suggestedPrompts={suggestedPrompts}
        />
      }
    />
  )
}
