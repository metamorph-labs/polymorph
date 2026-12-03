import { memo, useState } from 'react'

import {
  ApprovalCard,
  AttachmentChip,
  AudioPlayer,
  Button,
  Card,
  ChatMessage,
  CodeBlock,
  CopyButton,
  FormField,
  Inline,
  Markdown,
  Plan,
  ReasoningDisclosure,
  SourceList,
  Stack,
  StreamingText,
  Text,
  Textarea,
  ToolCall,
  Tooltip,
  type CitationSource,
} from '@polymorph/react-ui'

import type { Attachment, Decision, Message, Part, Source } from '../data/types'
import { lengthText, turnTime } from '../format'
import { clip } from '../logic/text'
import { paths } from '../router'
import { artifactOf, useApp } from '../state/store'
import { ARTIFACT, ASSISTANT, CHAT } from '../words'
import { soundOf } from './voice'

/** What a turn asks of the page. The page keeps one object, so a turn is not drawn again for it. */
export interface TurnActs {
  openArtifact: (artifactId: string) => void
  viewSources: (message: Message) => void
  /** Sends an edited message beside the one it replaces. */
  edit: (message: Message, text: string) => void
  regenerate: (promptId: string) => void
  branch: (messageId: string) => void
  feedback: (message: Message, value: 'helpful' | 'unhelpful') => void
  answer: (messageId: string, decision: Decision) => void
}

export interface MessageViewProps {
  message: Message
  projectId: string
  /** Where the message stands among the versions of its turn. */
  place: number
  count: number
  previous: string | null
  next: string | null
  /** The project's sources, which a citation names. */
  sources: Source[]
  showReasoning: boolean
  /** The instant the page was opened, which a turn's time is written against. */
  now: string
  /** Nothing in an archived conversation is changed. */
  locked: boolean
  /** A reply is being written, so no other is asked for. */
  busy: boolean
  acts: TurnActs
}

/** The passages a reply cites, as the sources its marks and its list point into. */
export function citedSources(
  message: Message,
  sources: Source[],
  projectId: string,
): CitationSource[] {
  return message.cites.map((cite) => {
    const source = sources.find(({ id }) => id === cite.sourceId)
    if (source === undefined) return { title: CHAT.turn.removedSource }
    return {
      title: source.title,
      href: paths.library(projectId, source.id, cite.paragraph + 1),
      domain: source.origin,
      snippet: clip(source.paragraphs[cite.paragraph] ?? '', 220),
    }
  })
}

/** A reply's words, as a person copies them. */
export function answerText(message: Message): string {
  return message.parts
    .filter((part): part is Extract<Part, { type: 'text' }> => part.type === 'text')
    .map((part) => part.text)
    .join('\n\n')
}

function ArtifactCard({
  artifactId,
  version,
  onOpen,
}: {
  artifactId: string
  version: number
  onOpen: () => void
}) {
  const { state } = useApp()
  const artifact = artifactOf(state, artifactId)
  if (artifact === undefined) {
    return (
      <Text size="sm" tone="secondary">
        {CHAT.turn.artifactGone}
      </Text>
    )
  }
  const held = artifact.versions.find(({ number }) => number === version)
  return (
    <Card title={artifact.title} headingLevel={3}>
      <Inline gap={3} align="center" justify="between" wrap>
        <Text size="sm" tone="secondary">
          {held?.streaming === true
            ? CHAT.turn.writing
            : held?.partial === true
              ? `${CHAT.turn.artifactMeta(ARTIFACT.kinds[artifact.kind], version)} · ${CHAT.turn.partial}`
              : CHAT.turn.artifactMeta(ARTIFACT.kinds[artifact.kind], version)}
        </Text>
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          icon="artifact"
          label={CHAT.turn.openArtifact}
          aria-label={CHAT.turn.openArtifactNamed(artifact.title)}
          onClick={onOpen}
        />
      </Inline>
    </Card>
  )
}

function Files({ files }: { files: Attachment[] }) {
  if (files.length === 0) return null
  return (
    <Stack gap={2}>
      {files.map((file) => {
        if (file.voice === undefined)
          return <AttachmentChip key={file.id} name={file.name} size={file.size} />
        const sound = soundOf(file.id)
        const length = lengthText(file.voice.seconds)
        return sound === undefined ? (
          <Stack gap={1} key={file.id}>
            <AttachmentChip name={file.name} icon="record" />
            <Text size="sm" tone="secondary">
              {CHAT.voice.gone}
            </Text>
          </Stack>
        ) : (
          <AudioPlayer
            key={file.id}
            src={sound}
            label={CHAT.voice.player(length)}
            duration={file.voice.seconds}
          />
        )
      })}
    </Stack>
  )
}

interface VersionsProps {
  place: number
  count: number
  previous: string | null
  next: string | null
  disabled: boolean
  onBranch: (messageId: string) => void
}

/** The step between the versions of a turn: the messages an edit or another answer put beside it. */
function Versions({ place, count, previous, next, disabled, onBranch }: VersionsProps) {
  if (count < 2) return null
  return (
    <Inline gap={1} align="center">
      <Button
        variant="ghost"
        tone="neutral"
        size="sm"
        iconOnly
        icon="previous"
        label={CHAT.turn.previous}
        disabled={disabled || previous === null}
        onClick={() => {
          if (previous !== null) onBranch(previous)
        }}
      />
      <Text size="sm" tone="secondary">
        {CHAT.turn.place(place, count)}
      </Text>
      <Button
        variant="ghost"
        tone="neutral"
        size="sm"
        iconOnly
        icon="next"
        label={CHAT.turn.next}
        disabled={disabled || next === null}
        onClick={() => {
          if (next !== null) onBranch(next)
        }}
      />
    </Inline>
  )
}

function PersonTurn({
  message,
  place,
  count,
  previous,
  next,
  now,
  locked,
  busy,
  acts,
}: MessageViewProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const editing = draft !== null
  return (
    <ChatMessage
      role="user"
      author={CHAT.you}
      time={turnTime(message.at, now)}
      actions={
        editing ? undefined : (
          <>
            <Versions
              place={place}
              count={count}
              previous={previous}
              next={next}
              disabled={busy}
              onBranch={acts.branch}
            />
            {message.text === '' ? null : (
              <CopyButton
                size="sm"
                value={message.text}
                label={CHAT.turn.copyPrompt}
                copiedLabel={CHAT.turn.copiedPrompt}
              />
            )}
            {locked || message.text === '' ? null : (
              <Tooltip content={CHAT.turn.edit}>
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  icon="edit"
                  label={CHAT.turn.edit}
                  onClick={() => setDraft(message.text)}
                />
              </Tooltip>
            )}
          </>
        )
      }
    >
      {editing ? (
        <Stack gap={3}>
          <FormField label={CHAT.turn.editLabel} description={CHAT.turn.editHelp}>
            <Textarea value={draft} onChange={setDraft} rows={3} autoFocus />
          </FormField>
          <Inline gap={2} justify="end">
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              label={CHAT.turn.editCancel}
              onClick={() => setDraft(null)}
            />
            <Button
              size="sm"
              icon="send"
              label={CHAT.turn.editSend}
              disabled={draft.trim() === '' || draft.trim() === message.text.trim()}
              onClick={() => {
                acts.edit(message, draft.trim())
                setDraft(null)
              }}
            />
          </Inline>
        </Stack>
      ) : (
        <Stack gap={2}>
          {message.text === '' ? null : <StreamingText>{message.text}</StreamingText>}
          <Files files={message.attachments} />
        </Stack>
      )}
    </ChatMessage>
  )
}

function FernTurn({
  message,
  projectId,
  place,
  count,
  previous,
  next,
  sources,
  showReasoning,
  now,
  locked,
  busy,
  acts,
}: MessageViewProps) {
  const streaming = message.status === 'streaming'
  const settled = message.status !== 'streaming' && message.status !== 'waiting'
  const cited = citedSources(message, sources, projectId)
  const text = answerText(message)
  const last = message.parts[message.parts.length - 1]
  const promptId = message.parentId

  return (
    <ChatMessage
      role="assistant"
      author={ASSISTANT}
      time={turnTime(message.at, now)}
      status={message.status === 'waiting' ? 'complete' : message.status}
      statusMessage={
        message.status === 'stopped'
          ? CHAT.turn.stopped
          : message.status === 'error'
            ? CHAT.turn.failed
            : undefined
      }
      actions={
        settled ? (
          <>
            <Versions
              place={place}
              count={count}
              previous={previous}
              next={next}
              disabled={busy}
              onBranch={acts.branch}
            />
            {text === '' ? null : (
              <CopyButton
                size="sm"
                value={text}
                label={CHAT.turn.copy}
                copiedLabel={CHAT.turn.copied}
              />
            )}
            {message.cites.length === 0 ? null : (
              <Tooltip content={CHAT.turn.viewSources}>
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  icon="cite"
                  label={CHAT.turn.viewSources}
                  onClick={() => acts.viewSources(message)}
                />
              </Tooltip>
            )}
            {locked || promptId === null || message.status !== 'complete' ? null : (
              <Tooltip content={CHAT.turn.regenerate}>
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  icon="refresh"
                  label={CHAT.turn.regenerate}
                  disabled={busy}
                  onClick={() => acts.regenerate(promptId)}
                />
              </Tooltip>
            )}
            {message.status !== 'complete' ? null : (
              <>
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  icon="helpful"
                  label={CHAT.turn.helpful}
                  pressed={message.feedback === 'helpful'}
                  onClick={() => acts.feedback(message, 'helpful')}
                />
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  icon="unhelpful"
                  label={CHAT.turn.unhelpful}
                  pressed={message.feedback === 'unhelpful'}
                  onClick={() => acts.feedback(message, 'unhelpful')}
                />
              </>
            )}
          </>
        ) : undefined
      }
    >
      {message.parts.map((part, index) => {
        const key = `${part.type}:${index}`
        switch (part.type) {
          case 'reasoning':
            return showReasoning ? (
              <ReasoningDisclosure
                key={key}
                label={
                  part.seconds === null ? CHAT.turn.reasoning : CHAT.turn.reasoned(part.seconds)
                }
                streaming={part.seconds === null && streaming}
              >
                <StreamingText size="sm" streaming={part.seconds === null && streaming}>
                  {part.text}
                </StreamingText>
              </ReasoningDisclosure>
            ) : null
          case 'plan':
            return <Plan key={key} label={CHAT.turn.plan} steps={part.steps} />
          case 'tool':
            return (
              <ToolCall
                key={key}
                name={part.name}
                summary={part.summary}
                status={part.status}
                icon={part.icon}
                input={part.input}
                output={part.output}
                message={part.message}
                duration={part.duration}
              />
            )
          case 'text':
            return (
              <Markdown key={key} streaming={streaming && part === last} sources={cited}>
                {part.text}
              </Markdown>
            )
          case 'artifact':
            return (
              <ArtifactCard
                key={key}
                artifactId={part.artifactId}
                version={part.version}
                onOpen={() => acts.openArtifact(part.artifactId)}
              />
            )
          case 'approval':
            return (
              <ApprovalCard
                key={key}
                title={part.title}
                description={part.description}
                tone={part.tone}
                approveLabel={part.approveLabel}
                denyLabel={part.denyLabel}
                decision={part.decision}
                messages={{ approved: CHAT.turn.approved, denied: CHAT.turn.denied }}
                onApprove={() => acts.answer(message.id, 'approved')}
                onDeny={() => acts.answer(message.id, 'denied')}
              >
                <CodeBlock>{part.detail}</CodeBlock>
              </ApprovalCard>
            )
        }
      })}
      {settled && cited.length > 0 ? (
        <SourceList sources={cited} label={CHAT.turn.sources} />
      ) : null}
      {/* A reply that did not finish says so beside the way to ask again, where it is read. */}
      {(message.status === 'stopped' || message.status === 'error') &&
      !locked &&
      promptId !== null ? (
        <Inline>
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            icon="refresh"
            label={CHAT.turn.retry}
            disabled={busy}
            onClick={() => acts.regenerate(promptId)}
          />
        </Inline>
      ) : null}
    </ChatMessage>
  )
}

/**
 * One turn of a conversation. It is drawn again only when its own message changes, so a reply
 * that arrives a word at a time does not redraw the turns above it.
 */
export const MessageView = memo(function MessageView(props: MessageViewProps) {
  return props.message.role === 'user' ? <PersonTurn {...props} /> : <FernTurn {...props} />
})
