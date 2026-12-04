import { useState } from 'react'

import type { RichTextDocument, RichTextEntity } from '@polymorph/engine/rich-text'

import {
  Avatar,
  Badge,
  Button,
  Collapsible,
  CommentThread,
  Drawer,
  EmptyState,
  Inline,
  RelativeTime,
  RichTextContent,
  RichTextInput,
  Stack,
  Text,
  toast,
  type RichTextEntitySource,
} from '@polymorph/react-ui'

import type { Comment, Page, Thread } from '../data/types'
import { plain } from '../logic/body'
import { accountOf, isOpen, personOf, threadsOf, useWiki, type WikiState } from '../state/store'
import { COMMENTS } from '../words'
import { withAddresses } from './links'
import { PersonLink } from './Person'

/** The words a reader chose to comment on, before the thread exists. */
export interface PendingComment {
  quote: string
  /** Makes the thread: the page's body with the anchor on the chosen words. */
  anchor: (threadId: string) => RichTextDocument
}

export interface CommentsProps {
  page: Page
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The thread whose anchor the reader pressed. */
  active?: string
  pending: PendingComment | null
  onPendingDone: () => void
  /** A thread was started. The page marks it as the one in hand. */
  onStarted: (threadId: string) => void
  /** Closes the drawer and marks the thread's words in the page. */
  onShow: (threadId: string) => void
}

const FORMATS = ['bold', 'italic', 'code', 'link'] as const

/** The people a comment can mention, as the editor's `@` list. */
export function mentionSource(state: WikiState): RichTextEntitySource {
  return {
    kind: 'person',
    trigger: '@',
    label: COMMENTS.people,
    options: state.people.map((person) => ({
      id: person.id,
      label: person.name,
      description: person.role,
      leading: <Avatar name={person.name} size="sm" />,
    })),
  }
}

const entity = (node: RichTextEntity) =>
  node.kind === 'person' ? <PersonLink id={node.id} label={node.label} /> : undefined

const isBlank = (value: RichTextDocument) => plain(value) === ''

let made = 0
/** An id no other thread or comment of this sitting has. */
const freshId = (prefix: string, at: string) =>
  `${prefix}-${new Date(at).getTime().toString(36)}-${++made}`

/**
 * The comment threads of a page, in a drawer beside it. Each thread is about some words of the
 * page. A reader replies, resolves, reopens, edits their own comment and deletes it, and starts a
 * thread on the words they selected.
 */
export function Comments({
  page,
  open,
  onOpenChange,
  active,
  pending,
  onPendingDone,
  onStarted,
  onShow,
}: CommentsProps) {
  const { state, dispatch, now } = useWiki()
  const [replying, setReplying] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const me = personOf(state, state.me ?? '')
  const threads = threadsOf(state, page.id)
  const openThreads = threads.filter(isOpen)
  const resolved = threads.filter((thread) => !isOpen(thread))
  const sources = [mentionSource(state)]
  // The thread the reader pressed in the page comes first.
  const ordered = [...openThreads].sort((a, b) => Number(b.id === active) - Number(a.id === active))

  const undo = (title: string) => {
    const snapshot = { pages: state.pages, threads: state.threads }
    toast({
      title,
      durationMs: 8000,
      action: { label: COMMENTS.toasts.undo, onClick: () => dispatch({ type: 'put', snapshot }) },
    })
  }

  const start = (body: RichTextDocument) => {
    if (pending === null || isBlank(body)) return
    const at = now()
    const id = freshId('t', at)
    const thread: Thread = {
      id,
      pageId: page.id,
      quote: pending.quote,
      resolvedBy: null,
      resolvedAt: null,
      comments: [{ id: freshId('c', at), by: me.id, at, body, edited: false }],
    }
    dispatch({ type: 'startThread', thread, body: pending.anchor(id) })
    onPendingDone()
    onStarted(id)
    toast.success(COMMENTS.toasts.posted, { durationMs: 3000 })
  }

  const comment = (thread: Thread, held: Comment, replies?: React.ReactNode, first = false) => {
    const author = personOf(state, held.by)
    const mine = held.by === me.id
    const key = `${thread.id}:${held.id}`
    return (
      <CommentThread.Comment
        key={held.id}
        author={author.name}
        avatar={<Avatar name={author.name} size="sm" />}
        time={<RelativeTime value={held.at} format="narrow" />}
        edited={held.edited}
        replies={replies}
        actions={
          editing === key ? undefined : (
            <>
              {first && isOpen(thread) ? (
                <>
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    label={COMMENTS.reply}
                    onClick={() => setReplying(thread.id)}
                  />
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    icon="confirm"
                    label={COMMENTS.resolve}
                    onClick={() => {
                      undo(COMMENTS.toasts.resolved)
                      dispatch({ type: 'resolve', threadId: thread.id, at: now() })
                    }}
                  />
                </>
              ) : null}
              {first && !isOpen(thread) ? (
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  label={COMMENTS.reopen}
                  onClick={() => {
                    dispatch({ type: 'reopen', threadId: thread.id })
                    toast({ title: COMMENTS.toasts.reopened, durationMs: 3000 })
                  }}
                />
              ) : null}
              {mine ? (
                <>
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    label={COMMENTS.edit}
                    onClick={() => setEditing(key)}
                  />
                  <Button
                    variant="ghost"
                    tone="neutral"
                    size="sm"
                    label={COMMENTS.remove}
                    onClick={() => {
                      undo(COMMENTS.toasts.deleted)
                      dispatch({ type: 'deleteComment', threadId: thread.id, commentId: held.id })
                    }}
                  />
                </>
              ) : null}
            </>
          )
        }
      >
        {editing === key ? (
          <RichTextInput
            aria-label={COMMENTS.field}
            defaultValue={held.body}
            formats={[...FORMATS]}
            entities={sources}
            minRows={1}
            autoFocus
            submitLabel={COMMENTS.save}
            cancelLabel={COMMENTS.cancel}
            onCancel={() => setEditing(null)}
            onSubmit={(body) => {
              if (isBlank(body)) return
              dispatch({ type: 'editComment', threadId: thread.id, commentId: held.id, body })
              setEditing(null)
              toast.success(COMMENTS.toasts.saved, { durationMs: 3000 })
            }}
          />
        ) : (
          <RichTextContent
            value={withAddresses(held.body)}
            size="sm"
            entity={entity}
            annotations={[]}
          />
        )}
      </CommentThread.Comment>
    )
  }

  const draw = (thread: Thread) => {
    const [first, ...rest] = thread.comments
    if (first === undefined) return null
    const anchored = plain(page.body).includes(thread.quote)
    const resolver = thread.resolvedBy === null ? null : personOf(state, thread.resolvedBy)
    return (
      <Stack key={thread.id} gap={3}>
        <Stack gap={1}>
          <Inline gap={2} align="center" wrap>
            <Text size="sm" tone="secondary">
              {COMMENTS.on}
            </Text>
            {thread.id === active ? <Badge tone="accent">{COMMENTS.selected}</Badge> : null}
            {resolver === null ? null : (
              <Badge tone="success" icon="confirm">
                {COMMENTS.resolvedBy(resolver.name)}
              </Badge>
            )}
          </Inline>
          <Text lines={2}>{`“${thread.quote}”`}</Text>
          {anchored ? (
            isOpen(thread) ? (
              <Inline>
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  icon="visible"
                  label={COMMENTS.show}
                  onClick={() => onShow(thread.id)}
                />
              </Inline>
            ) : null
          ) : (
            <Text size="sm" tone="secondary">
              {COMMENTS.lost}
            </Text>
          )}
        </Stack>
        <CommentThread label={COMMENTS.threadLabel(thread.quote)}>
          {comment(
            thread,
            first,
            rest.length === 0 && replying !== thread.id ? undefined : (
              <>
                {rest.map((held) => comment(thread, held))}
                {replying === thread.id ? (
                  <CommentThread.Comment
                    author={me.name}
                    avatar={<Avatar name={me.name} size="sm" />}
                  >
                    <RichTextInput
                      aria-label={COMMENTS.replyField}
                      placeholder={COMMENTS.replyPlaceholder}
                      formats={[...FORMATS]}
                      entities={sources}
                      minRows={1}
                      autoFocus
                      submitLabel={COMMENTS.send}
                      cancelLabel={COMMENTS.cancel}
                      onCancel={() => setReplying(null)}
                      onSubmit={(body) => {
                        if (isBlank(body)) return
                        const at = now()
                        dispatch({
                          type: 'reply',
                          threadId: thread.id,
                          comment: { id: freshId('c', at), by: me.id, at, body, edited: false },
                        })
                        setReplying(null)
                        toast.success(COMMENTS.toasts.replied, { durationMs: 3000 })
                      }}
                    />
                  </CommentThread.Comment>
                ) : null}
              </>
            ),
            true,
          )}
        </CommentThread>
      </Stack>
    )
  }

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side="end"
      size="md"
      title={COMMENTS.title}
      description={COMMENTS.description(openThreads.length)}
      closeLabel={COMMENTS.close}
    >
      <Stack gap={7}>
        {pending === null ? null : (
          <Stack gap={3}>
            <Stack gap={1}>
              <Text size="sm" tone="secondary">
                {COMMENTS.newOn}
              </Text>
              <Text lines={3}>{`“${pending.quote}”`}</Text>
            </Stack>
            <RichTextInput
              aria-label={COMMENTS.field}
              placeholder={COMMENTS.placeholder}
              formats={[...FORMATS]}
              entities={sources}
              minRows={3}
              autoFocus
              submitLabel={COMMENTS.post}
              cancelLabel={COMMENTS.cancel}
              onCancel={onPendingDone}
              onSubmit={start}
            />
          </Stack>
        )}
        {threads.length === 0 && pending === null ? (
          <EmptyState
            icon="comment"
            headingLevel={3}
            title={COMMENTS.empty.title}
            description={COMMENTS.empty.body}
          />
        ) : null}
        {ordered.map(draw)}
        {resolved.length === 0 ? null : (
          <Collapsible
            label={COMMENTS.showResolved(resolved.length)}
            defaultOpen={accountOf(state).preferences.showResolved}
          >
            <Stack gap={7}>{resolved.map(draw)}</Stack>
          </Collapsible>
        )}
      </Stack>
    </Drawer>
  )
}
