import type { CommentThread as Thread, ThreadTarget } from '@polymorph/project'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  CommentThread,
  FormField,
  Heading,
  Inline,
  List,
  RelativeTime,
  SegmentedControl,
  Stack,
  Text,
  Textarea,
  toast,
} from '@polymorph/react-ui'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { selectNotes } from '../notes/view'
import type { StudioSlotProps } from '../shell/slots'
import { AuthorDialog } from './AuthorDialog'
import { readAuthor, useAuthor } from './author'
import { currentTarget, showOnScreen } from './target'
import {
  COMMENT_LIMIT,
  deleteComment,
  deleteThread,
  inPlace,
  newComment,
  onNote,
  repin,
  replyTo,
  resolveThread,
  startThread,
  targetWords,
  threadsByState,
  threadWords,
} from './threads'
import { draftFor, showList, showThread, useCommentsView } from './view'
import { ago, sentence } from './words'

/**
 * The Comments panel: the project's comment threads, open or resolved, the latest first. A
 * designer opens a thread to read it, replies, resolves it or opens it again, and shows the place
 * it is pinned to. A new comment is pinned to what is selected: an element of the screen on show
 * (in the state on show), the screen itself, or a note. Every change is one step of undo.
 *
 * The name comments are signed with is asked once, before the first, and kept in this browser.
 *
 * The page draws the panel at the end edge, in the inspector's place, while the comments' view
 * says it is open (`view.ts`), as it draws the history panel.
 */
export interface CommentsPanelProps extends StudioSlotProps {
  /**
   * The place a new comment is for, as the page reads its selection: a frame's screen and state,
   * an element, a note. When absent, the panel reads the Screen area's selection and the notes'.
   */
  target?: ThreadTarget | null
  /**
   * Shows the place a thread is on: selects its frame or note on the canvas, or opens its screen
   * with its element selected. When absent, the panel shows a screen's place in the Screen area
   * and selects a note on the canvas.
   */
  onShow?: (on: ThreadTarget) => void
}

export function CommentsPanel(props: CommentsPanelProps) {
  const { project, view, setView, onShow } = props
  const comments = useCommentsView()
  const author = useAuthor()
  const [naming, setNaming] = useState<null | (() => void)>(null)
  const thread =
    comments.thread === null
      ? null
      : (project.comments.find((each) => each.id === comments.thread) ?? null)

  // A thread that is gone, after an undo or a change made outside Studio, leaves the panel.
  useEffect(() => {
    if (comments.thread !== null && thread === null) showThread(null)
  }, [comments.thread, thread])

  /** Runs `then` once the person has a name to sign with, asking for it first when they have none. */
  const signed = (then: () => void) => {
    if (readAuthor() !== '') then()
    else setNaming(() => then)
  }

  const show = (on: ThreadTarget) => {
    if (onShow !== undefined) onShow(on)
    else if (onNote(on)) selectNotes([on.note])
    else showOnScreen(on, setView)
  }

  const target = props.target === undefined ? currentTarget(project, view) : props.target

  return (
    <Stack gap={6}>
      {comments.draft !== null ? (
        <NewComment {...props} on={comments.draft} signed={signed} />
      ) : thread !== null ? (
        <ThreadView {...props} thread={thread} signed={signed} show={show} />
      ) : (
        <ThreadList {...props} target={target} />
      )}
      <Inline gap={2} align="center" wrap>
        <Text size="sm" tone="secondary">
          {author === '' ? 'You haven’t given your name yet.' : `You comment as ${author}.`}
        </Text>
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          label={author === '' ? 'Give your name' : 'Change your name'}
          onClick={() => setNaming(() => () => {})}
        />
      </Inline>
      <AuthorDialog
        open={naming !== null}
        onOpenChange={(open) => {
          if (!open) setNaming(null)
        }}
        onNamed={() => {
          const then = naming
          setNaming(null)
          then?.()
        }}
      />
    </Stack>
  )
}

/** The threads, open or resolved, and the command that starts a new one. */
function ThreadList({
  project,
  writable,
  target,
}: CommentsPanelProps & { target: ThreadTarget | null }) {
  const comments = useCommentsView()
  const { open, resolved } = threadsByState(project)
  const listed = comments.show === 'open' ? open : resolved

  return (
    <Stack gap={4}>
      <Stack gap={2}>
        <Inline>
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            icon="comment"
            label="New comment"
            disabled={!writable || target === null}
            onClick={() => {
              if (target !== null) draftFor(target)
            }}
          />
        </Inline>
        <Text size="sm" tone="secondary">
          {target === null
            ? 'Select a screen, an element or a note to comment on it.'
            : `${sentence(`On ${targetWords(project, target)}`)} Press C to start one from anywhere.`}
        </Text>
      </Stack>
      <SegmentedControl
        label="Which comments"
        size="sm"
        value={comments.show}
        onChange={(value) => showList(value === 'resolved' ? 'resolved' : 'open')}
        options={[
          { value: 'open', label: `Open (${String(open.length)})` },
          { value: 'resolved', label: `Resolved (${String(resolved.length)})` },
        ]}
      />
      {listed.length === 0 ? (
        <Text size="sm" tone="secondary">
          {comments.show === 'open'
            ? 'No open comments. Comments you and others leave on screens and notes show here.'
            : 'No resolved comments yet.'}
        </Text>
      ) : (
        <List label={comments.show === 'open' ? 'Open comments' : 'Resolved comments'}>
          {listed.map((each) => {
            const first = each.comments[0]
            const replies = each.comments.length - 1
            return (
              <List.Item
                key={each.id}
                title={threadWords(each) || 'An empty comment'}
                description={`${first?.author || 'Someone'} · ${targetWords(project, each.on)}${
                  replies === 0
                    ? ''
                    : replies === 1
                      ? ' · 1 reply'
                      : ` · ${String(replies)} replies`
                }`}
                meta={ago(each.comments.at(-1)?.at ?? '')}
                leading={<Avatar name={first?.author ?? ''} size="sm" />}
                trailing={
                  inPlace(project, each.on) ? undefined : (
                    <Badge tone="warning" variant="soft">
                      Lost its place
                    </Badge>
                  )
                }
                onSelect={() => showThread(each.id)}
              />
            )
          })}
        </List>
      )}
    </Stack>
  )
}

/** A field a comment is written in, sent with its button or with Command or Control and Enter. */
function Composer({
  label,
  send,
  sendLabel,
  disabled,
  autoFocus = false,
  onCancel,
}: {
  label: string
  /** Sends the text, and calls `sent` once it is sent, which empties the field. */
  send: (text: string, sent: () => void) => void
  sendLabel: string
  disabled: boolean
  autoFocus?: boolean
  onCancel?: () => void
}) {
  const [text, setText] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const latest = useRef({ text, send })
  useEffect(() => {
    latest.current = { text, send }
  })

  const submit = () => {
    if (latest.current.text.trim() === '') return
    latest.current.send(latest.current.text, () => setText(''))
  }

  // Command or Control with Enter sends, as in a chat; Enter alone starts a new line.
  useEffect(() => {
    const element = field.current
    if (element === null) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey) || event.isComposing) return
      event.preventDefault()
      submit()
    }
    element.addEventListener('keydown', onKey)
    return () => element.removeEventListener('keydown', onKey)
  }, [])

  return (
    <Stack gap={3}>
      <FormField label={label} description="Command or Control with Enter sends it.">
        <Textarea
          controlRef={field}
          value={text}
          rows={3}
          autosize
          autoFocus={autoFocus}
          maxLength={COMMENT_LIMIT}
          disabled={disabled}
          onChange={setText}
        />
      </FormField>
      <Inline gap={2} justify="end">
        {onCancel === undefined ? null : (
          <Button variant="outline" tone="neutral" size="sm" label="Cancel" onClick={onCancel} />
        )}
        <Button
          variant="solid"
          size="sm"
          icon="send"
          label={sendLabel}
          disabled={disabled || text.trim() === ''}
          onClick={submit}
        />
      </Inline>
    </Stack>
  )
}

type Signed = (then: () => void) => void

/** A new comment being written for a place. */
function NewComment({
  project,
  writable,
  dispatch,
  on,
  signed,
}: CommentsPanelProps & { on: ThreadTarget; signed: Signed }) {
  const send = (text: string, sent: () => void) => {
    signed(() => {
      const step = startThread(on, newComment(readAuthor(), text))
      if (!dispatch(step.ops, { label: step.label }).ok) {
        toast({ tone: 'danger', title: 'The comment couldn’t be added' })
        return
      }
      sent()
      showThread(step.thread.id)
    })
  }
  return (
    <Stack gap={4}>
      <Stack gap={1}>
        <Heading level={3} size="md">
          New comment
        </Heading>
        <Text size="sm" tone="secondary">
          {`On ${targetWords(project, on)}`}
        </Text>
      </Stack>
      <Composer
        label="Comment"
        sendLabel="Comment"
        disabled={!writable}
        autoFocus
        send={send}
        onCancel={() => draftFor(null)}
      />
    </Stack>
  )
}

/** One thread: its comments, a reply, resolve or reopen, and the place it is pinned to. */
function ThreadView({
  project,
  writable,
  dispatch,
  thread,
  signed,
  show,
}: CommentsPanelProps & { thread: Thread; signed: Signed; show: (on: ThreadTarget) => void }) {
  const [first, ...replies] = thread.comments
  const placed = inPlace(project, thread.on)
  const run = (step: { ops: Parameters<typeof dispatch>[0]; label: string }) =>
    dispatch(step.ops, { label: step.label }).ok

  const reply = (text: string, sent: () => void) => {
    signed(() => {
      if (run(replyTo(thread, newComment(readAuthor(), text)))) sent()
    })
  }

  const commentOf = (comment: Thread['comments'][number], index: number, inner?: ReactNode) => (
    <CommentThread.Comment
      key={comment.id}
      author={comment.author === '' ? 'Someone' : comment.author}
      avatar={<Avatar name={comment.author} />}
      time={<RelativeTime value={comment.at} format="long" />}
      meta={
        index === 0 && thread.resolved ? (
          <Badge tone="success" variant="soft">
            Resolved
          </Badge>
        ) : undefined
      }
      actions={
        // A reply is deleted alone; the first comment goes with its thread, as in Figma.
        writable && index > 0 ? (
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            icon="delete"
            label="Delete the reply"
            onClick={() => {
              run(deleteComment(thread, comment.id))
            }}
          />
        ) : undefined
      }
      replies={inner}
    >
      <Text size="sm">{comment.text}</Text>
    </CommentThread.Comment>
  )

  return (
    <Stack gap={5}>
      <Inline>
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          icon="back"
          label="All comments"
          onClick={() => showThread(null)}
        />
      </Inline>
      <Stack gap={2}>
        <Heading level={3} size="md">
          {targetWords(project, thread.on)}
        </Heading>
        <Inline gap={2} wrap>
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            label={onNote(thread.on) ? 'Show the note' : 'Show where it is'}
            disabled={!placed && onNote(thread.on)}
            onClick={() => show(thread.on)}
          />
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            icon={thread.resolved ? 'undo' : 'confirm'}
            label={thread.resolved ? 'Reopen' : 'Resolve'}
            disabled={!writable}
            onClick={() => {
              if (run(resolveThread(thread, !thread.resolved)) && !thread.resolved) {
                toast({
                  tone: 'success',
                  title: 'Resolved',
                  description: 'It’s listed under Resolved.',
                })
              }
            }}
          />
        </Inline>
      </Stack>
      {placed || onNote(thread.on) ? null : (
        <Alert
          tone="warning"
          title="This comment lost its place"
          action={
            writable ? (
              <Button
                variant="ghost"
                tone="neutral"
                size="sm"
                label="Pin it to the screen"
                onClick={() => {
                  if ('screen' in thread.on) {
                    run(repin(project, thread, { screen: thread.on.screen }))
                  }
                }}
              />
            ) : undefined
          }
        >
          What it was on is no longer on the screen. It stays here until you pin it again or delete
          it.
        </Alert>
      )}
      {first === undefined ? null : (
        <CommentThread label="Comments">
          {commentOf(
            first,
            0,
            replies.length === 0
              ? undefined
              : replies.map((each, index) => commentOf(each, index + 1)),
          )}
        </CommentThread>
      )}
      <Composer label="Reply" sendLabel="Reply" disabled={!writable} send={reply} />
      {writable ? (
        <Inline>
          <Button
            variant="ghost"
            tone="danger"
            size="sm"
            icon="delete"
            label="Delete the thread"
            onClick={() => {
              if (run(deleteThread(thread))) showThread(null)
            }}
          />
        </Inline>
      ) : null}
    </Stack>
  )
}
