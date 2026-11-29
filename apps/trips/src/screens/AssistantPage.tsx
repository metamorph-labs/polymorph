import { useState } from 'react'

import {
  Button,
  Card,
  ChatMessage,
  EmptyState,
  Inline,
  Markdown,
  Plan,
  ReasoningDisclosure,
  ScrollArea,
  SourceList,
  Stack,
  Text,
  ToolCall,
} from '@polymorph/react-ui'

import type { Reply } from '../logic/assistant'
import { useApp } from '../state/store'
import { EXTRA } from '../words'
import { AssistantView } from './emitted/AssistantView'

interface AnswerProps {
  messageId: string
  reply: Reply
}

/** One reply as it stands: its reasoning, plan, tool calls, text, approval and sources, in the order they arrive. */
function Answer({ messageId, reply }: AnswerProps) {
  const { data, dispatch } = useApp()
  const words = data.words.assistant
  const extra = EXTRA.assistant
  const turn = data.assistant.turns[reply.turnId] ?? data.assistant.fallback
  const approval = turn.approval
  const decide = (decision: 'approved' | 'denied') =>
    dispatch({ type: 'decide', messageId, decision, data })

  return (
    <Stack gap={4}>
      {reply.reasoning === null ? null : (
        <ReasoningDisclosure
          label={reply.reasoning.streaming ? extra.thinking : extra.thought}
          streaming={reply.reasoning.streaming}
        >
          <Text size="sm" tone="secondary">
            {reply.reasoning.text}
          </Text>
        </ReasoningDisclosure>
      )}
      {reply.plan === null ? null : <Plan label={reply.plan.title} steps={reply.plan.steps} />}
      {reply.tools.map((tool) => (
        <ToolCall
          key={tool.name}
          name={tool.name}
          status={tool.status}
          summary={tool.input}
          input={tool.input}
          output={tool.status === 'done' ? <Text size="sm">{tool.result}</Text> : undefined}
        />
      ))}
      {reply.text === '' ? null : (
        <Markdown streaming={reply.status === 'streaming'}>{reply.text}</Markdown>
      )}
      {reply.asking && approval !== undefined ? (
        // A plain card, not ApprovalCard: that member is a warning or a danger, and booking a
        // ticket is neither.
        <Card as="section">
          <Stack gap={4}>
            <Stack gap={1}>
              <Text>{approval.title}</Text>
              <Text tone="secondary">{approval.summary}</Text>
            </Stack>
            {reply.decision === null || reply.decision === undefined ? (
              <Inline gap={2} wrap>
                <Button label={words.approve} onClick={() => decide('approved')} />
                <Button
                  variant="outline"
                  tone="neutral"
                  label={words.decline}
                  onClick={() => decide('denied')}
                />
              </Inline>
            ) : (
              <Text>{reply.decision === 'approved' ? approval.approved : approval.declined}</Text>
            )}
          </Stack>
        </Card>
      ) : null}
      {reply.cited && turn.sources !== undefined ? (
        <SourceList
          label={extra.sources}
          sources={turn.sources.map((source) => ({
            title: source.title,
            domain: source.site,
            href: `https://${source.site}/`,
          }))}
        />
      ) : null}
    </Stack>
  )
}

/**
 * The scripted assistant. A suggested prompt plays its turn, and any other text plays the
 * fallback. The store owns the stream, so a reply keeps arriving while the person is on another
 * screen.
 */
export function AssistantPage() {
  const { data, state, streaming, ask, stop } = useApp()
  const [draft, setDraft] = useState('')
  const words = data.words.assistant
  const extra = EXTRA.assistant
  const send = (prompt: string) => {
    ask(prompt)
    setDraft('')
  }

  return (
    <AssistantView
      words={words}
      threadLabel={extra.threadLabel}
      streaming={streaming}
      suggestionRow={
        state.thread.length === 0 ? null : (
          <ScrollArea orientation="horizontal" type="hover" label={extra.suggestions}>
            <Inline gap={2} wrap={false}>
              {data.assistant.suggestions.map((suggestion) => (
                <Button
                  key={suggestion.id}
                  variant="outline"
                  tone="neutral"
                  size="sm"
                  label={suggestion.prompt}
                  disabled={streaming}
                  onClick={() => send(suggestion.prompt)}
                />
              ))}
            </Inline>
          </ScrollArea>
        )
      }
      empty={
        <EmptyState
          icon="comment"
          title={words.emptyTitle}
          description={words.emptyBody}
          action={
            <Stack gap={2}>
              {data.assistant.suggestions.map((suggestion) => (
                <Button
                  key={suggestion.id}
                  variant="soft"
                  label={suggestion.prompt}
                  onClick={() => send(suggestion.prompt)}
                />
              ))}
            </Stack>
          }
        />
      }
      turns={state.thread.map((message) =>
        message.role === 'user' ? (
          <ChatMessage key={message.id} role="user" author={state.name}>
            <Text>{message.text}</Text>
          </ChatMessage>
        ) : (
          <ChatMessage
            key={message.id}
            role="assistant"
            author={extra.name}
            status={message.reply.status}
            statusMessage={message.reply.status === 'stopped' ? extra.stopped : undefined}
          >
            <Answer messageId={message.id} reply={message.reply} />
          </ChatMessage>
        ),
      )}
      draft={draft}
      onDraftChange={setDraft}
      onSend={send}
      onStop={stop}
      stopMessages={{
        send: extra.send,
        stop: words.stop,
        attach: extra.attach,
        remove: extra.remove,
        uploading: extra.uploading,
      }}
    />
  )
}
