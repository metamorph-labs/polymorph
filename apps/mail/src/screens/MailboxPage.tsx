import { useEffect, useRef, useState } from 'react'

import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  ContextMenu,
  CursorPagination,
  EmptyState,
  Icon,
  Inline,
  Link,
  List,
  MasterDetailPage,
  ScrollArea,
  Select,
  Skeleton,
  Stack,
  toast,
  type EmptyStateProps,
} from '@polymorph/react-ui'
import { richTextExcerpt } from '@polymorph/engine/rich-text'

import type { Conversation, Draft } from '../data/types'
import { rowTime, whenText } from '../format'
import {
  correspondents,
  hasAttachments,
  hasScheduled,
  isUnread,
  latestAt,
  snippet,
  type AccountFilter,
} from '../logic/mailbox'
import { triageEntries } from '../parts/entries'
import { useKeys } from '../parts/keys'
import { Thread } from '../parts/Thread'
import { TriageBar, type Picker } from '../parts/TriageBar'
import { mailPath, navigate, paths, type View } from '../router'
import { useCommands } from '../state/commands'
import { useMailbox, usePickers } from '../state/mailbox'
import { useMail, writtenDrafts } from '../state/store'
import { MAIL, SHELL } from '../words'

/** How many rows a window of the list holds. The list grows by a window at a time. */
const WINDOW = 50

const ROWS_LOADING = [0, 1, 2, 3, 4, 5, 6, 7]

/**
 * The list's share of the split until the person moves it. The list is the main thing in a
 * mailbox, so it starts wider than the page's own default, with room for a subject beside its
 * time and marks. The detail's floor still holds in a narrow window.
 */
const LIST_SHARE = 0.4

export interface MailboxPageProps {
  view: View
  conversationId: string | null
}

/** The id of the conversation a row is for, read from the row's own link. */
function rowId(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null
  const href = target.closest('li')?.querySelector('a')?.getAttribute('href')
  const id = href?.split('/').pop()
  return id === undefined || id === '' ? null : decodeURIComponent(id)
}

/**
 * A view of the mailbox: its conversations beside the one that is open. The open conversation
 * is in the address, so the browser's back button closes it and a link to one opens it. Rows are
 * ticked to act on several at once, a right-click on a row lists the same acts, and every act
 * has a key.
 */
export function MailboxPage({ view, conversationId }: MailboxPageProps) {
  const mail = useMail()
  const { state, dispatch, now, pace, fetchNext } = mail
  const commands = useCommands()
  const { all, open, act, purge } = useMailbox(view, conversationId)
  const pickers = usePickers()
  const [windows, setWindows] = useState(1)
  const [refreshing, setRefreshing] = useState(false)
  const [emptying, setEmptying] = useState(false)
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const surface = useRef<HTMLDivElement>(null)
  const byKey = useRef(false)

  const folder = view.kind === 'folder' ? view.folder : null
  const label = view.kind === 'label' ? state.labels.find((held) => held.id === view.labelId) : null
  const drafts = folder === 'drafts'
  const me = state.preferences?.name ?? ''

  // The mailbox loads once in a sitting. Nothing is fetched, so the wait is a timer.
  const loading = !state.loaded
  useEffect(() => {
    if (!loading) return undefined
    const timer = setTimeout(() => dispatch({ type: 'loaded' }), pace.loadMs)
    return () => clearTimeout(timer)
  }, [loading, dispatch, pace.loadMs])

  useEffect(() => {
    if (!refreshing) return undefined
    const timer = setTimeout(() => {
      setRefreshing(false)
      if (!fetchNext()) toast({ title: MAIL.done.nothingNew, durationMs: 3000 })
    }, pace.loadMs)
    return () => clearTimeout(timer)
  }, [refreshing, pace.loadMs, fetchNext])

  // Opening a conversation reads it, and so does a message that arrives while it is open.
  const openId = open?.id
  const openCount = open?.messages.length
  const markRead = state.preferences?.markReadOnOpen !== false
  useEffect(() => {
    if (openId === undefined || !markRead) return
    dispatch({ type: 'triage', ids: [openId], change: { kind: 'read', read: true }, silent: true })
  }, [openId, openCount, markRead, dispatch])

  // The row the gesture began on, for the context menu. One menu serves the whole list, because
  // a list item cannot be a menu's surface.
  useEffect(() => {
    const note = (event: Event) => {
      if (surface.current?.contains(event.target as Node) === true) setMenuFor(rowId(event.target))
    }
    document.addEventListener('contextmenu', note, true)
    document.addEventListener('pointerdown', note, true)
    return () => {
      document.removeEventListener('contextmenu', note, true)
      document.removeEventListener('pointerdown', note, true)
    }
  }, [])

  // A move by key brings the current row into view and gives it focus, so Tab goes on from it.
  useEffect(() => {
    if (!byKey.current) return
    byKey.current = false
    const row = surface.current?.querySelector<HTMLElement>('[aria-current]')
    row?.closest('li')?.scrollIntoView({ block: 'nearest' })
    row?.focus({ preventScroll: true })
  }, [conversationId])

  const shown = all.slice(0, windows * WINDOW)
  const unread = all.filter(isUnread).length
  const ticked = shown.filter((held) => state.selection.includes(held.id))
  const title = folder !== null ? SHELL.folders[folder] : (label?.name ?? MAIL.empty.label.title)

  const go = (direction: 'next' | 'previous') => {
    const ids = all.map((held) => held.id)
    const at = conversationId === null ? -1 : ids.indexOf(conversationId)
    const next = at === -1 ? ids[0] : ids[direction === 'next' ? at + 1 : at - 1]
    if (next === undefined) return
    if (ids.indexOf(next) >= windows * WINDOW) setWindows((count) => count + 1)
    byKey.current = true
    navigate(mailPath(view, next), { replace: conversationId !== null })
  }

  /** What a key acts on: the ticked rows, else the open conversation, else the focused row. */
  const targets = (): Conversation[] => {
    if (ticked.length > 0) return ticked
    if (open !== undefined) return [open]
    const focused = rowId(document.activeElement)
    const row = all.find((held) => held.id === focused)
    return row === undefined ? [] : [row]
  }
  const pick = (picker: Picker) => {
    if (ticked.length > 0) pickers.setOpen({ on: 'selection', picker })
    else if (open !== undefined) pickers.setOpen({ on: 'thread', picker })
  }

  useKeys((key) => {
    if (drafts) return false
    const on = targets()
    const [one] = on
    switch (key) {
      case 'j':
        go('next')
        return true
      case 'k':
        go('previous')
        return true
      case 'Escape':
        if (state.selection.length > 0) dispatch({ type: 'select', ids: [] })
        else if (conversationId !== null) navigate(mailPath(view))
        else return false
        return true
      case 'x': {
        const id = open?.id ?? rowId(document.activeElement)
        if (id === null || id === undefined) return false
        dispatch({ type: 'toggle', id })
        return true
      }
      case 'z':
        if (state.undo === null) return false
        commands.undo()
        return true
    }
    if (one === undefined) return false
    const trashed = on.every((held) => held.place === 'trash')
    switch (key) {
      case 'e':
        if (trashed) return false
        act(on, { kind: 'move', place: 'archive' })
        return true
      case '#':
      case 'Delete':
        if (trashed) return false
        act(on, { kind: 'move', place: 'trash' })
        return true
      case 's':
        act(on, { kind: 'star', starred: !on.every((held) => held.starred) })
        return true
      case 'u':
        act(on, { kind: 'read', read: on.some(isUnread) })
        return true
      case 'b':
        pick('snooze')
        return !trashed
      case 'l':
        pick('label')
        return !trashed
      case 'v':
        pick('move')
        return !trashed
      case 'r':
      case 'a':
      case 'f':
        if (open === undefined || trashed) return false
        commands.answer(open, key === 'r' ? 'reply' : key === 'a' ? 'replyAll' : 'forward')
        return true
    }
    return false
  })

  const emptyState: EmptyStateProps =
    state.account !== 'all' && state.conversations.length > 0
      ? {
          icon: 'inbox',
          ...(folder !== null ? MAIL.empty[folder] : MAIL.empty.label),
          action: (
            <Button
              variant="soft"
              label={MAIL.empty.otherAccount}
              onClick={() => dispatch({ type: 'account', account: 'all' })}
            />
          ),
        }
      : {
          icon: folder === 'trash' ? 'delete' : folder === 'starred' ? 'favorite' : 'inbox',
          ...(folder !== null ? MAIL.empty[folder] : MAIL.empty.label),
          action:
            folder === 'inbox' || folder === 'sent' || folder === 'drafts' ? (
              <Button
                variant="soft"
                label={MAIL.empty.compose}
                onClick={() => commands.compose()}
              />
            ) : undefined,
        }

  const menuTargets =
    menuFor === null
      ? []
      : state.selection.includes(menuFor)
        ? ticked
        : all.filter((held) => held.id === menuFor)
  const accounts = state.persona === null ? [] : Object.values(state.persona.accounts)
  const heldDrafts = writtenDrafts(state)
    .filter((draft) => state.account === 'all' || draft.account === state.account)
    .sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1))
  const total = drafts ? heldDrafts.length : all.length

  const toolbar = (
    <Inline gap={3} align="center" justify="between" wrap>
      {drafts || shown.length === 0 ? null : (
        <Checkbox
          label={MAIL.row.selectAll}
          checked={
            ticked.length === 0 ? false : ticked.length === shown.length ? true : 'indeterminate'
          }
          onCheckedChange={(checked) =>
            dispatch({
              type: 'select',
              ids: checked === true ? shown.map((held) => held.id) : [],
            })
          }
        />
      )}
      <Select
        size="sm"
        aria-label={MAIL.account.label}
        value={state.account}
        options={[
          { value: 'all', label: MAIL.account.all },
          ...accounts.map((account) => ({ value: account.id, label: account.label })),
        ]}
        onChange={(account) => {
          if (account !== null) dispatch({ type: 'account', account: account as AccountFilter })
        }}
      />
    </Inline>
  )

  const rows = (
    <List label={title}>
      {shown.map((conversation) => {
        const subject = conversation.subject === '' ? MAIL.row.noSubject : conversation.subject
        const people = MAIL.row.count(
          correspondents(conversation, me),
          conversation.messages.length,
        )
        const hasDraft = state.drafts.some((draft) => draft.conversationId === conversation.id)
        const marks = [
          hasDraft ? MAIL.row.draft : null,
          hasScheduled(conversation) ? MAIL.row.scheduled : null,
          conversation.returned === true ? MAIL.row.returned : null,
        ].filter((mark) => mark !== null)
        // The time leads the second line, because the list's pane can be 240px wide and a
        // time beside the title would leave the title a word a line there.
        const time =
          folder === 'snoozed' && conversation.snoozedUntil !== undefined
            ? whenText(conversation.snoozedUntil)
            : rowTime(latestAt(conversation), now)
        return (
          <List.Item
            key={conversation.id}
            title={subject}
            description={MAIL.row.line([time, ...marks, people].join(' · '), snippet(conversation))}
            href={mailPath(view, conversation.id)}
            current={conversation.id === conversationId}
            trailing={
              <Inline gap={1} align="center">
                {isUnread(conversation) ? (
                  <Badge dot tone="accent">
                    {MAIL.row.unread}
                  </Badge>
                ) : null}
                {hasAttachments(conversation) ? (
                  <Icon name="attach" size="sm" label={MAIL.row.attachment} />
                ) : null}
                {conversation.starred ? (
                  <Icon name="favorite" size="sm" label={MAIL.row.starred} />
                ) : null}
                <Checkbox
                  aria-label={MAIL.row.select(subject)}
                  checked={state.selection.includes(conversation.id)}
                  onCheckedChange={() => dispatch({ type: 'toggle', id: conversation.id })}
                />
              </Inline>
            }
          />
        )
      })}
    </List>
  )

  const draftRows = (
    <List label={title}>
      {heldDrafts.map((draft: Draft) => (
        <List.Item
          key={draft.id}
          title={draft.subject === '' ? MAIL.row.noSubject : draft.subject}
          description={MAIL.row.draftLine(
            draft.to.length === 0
              ? MAIL.row.toNobody
              : `To ${draft.to.map((party) => party.name).join(', ')}`,
            richTextExcerpt(draft.body, 80),
          )}
          meta={rowTime(draft.savedAt, now)}
          href={paths.compose(draft.id)}
          leading={<Icon name="edit" />}
        />
      ))}
    </List>
  )

  const list = loading ? (
    <Stack gap={4} p={4}>
      {ROWS_LOADING.map((row) => (
        <Inline key={row} gap={3} align="center">
          <Skeleton shape="circle" size={7} label={row === 0 ? MAIL.row.loading : undefined} />
          <Stack gap={2}>
            <Skeleton shape="text" width={10} />
            <Skeleton shape="text" width={9} />
          </Stack>
        </Inline>
      ))}
    </Stack>
  ) : (
    <ScrollArea label={MAIL.listLabel}>
      <Stack gap={0}>
        <Stack p={3}>{toolbar}</Stack>
        {total === 0 ? (
          <Stack p={5}>
            <EmptyState {...emptyState} headingLevel={2} />
          </Stack>
        ) : drafts ? (
          draftRows
        ) : (
          <>
            <ContextMenu
              entries={triageEntries(menuTargets, state.labels, now, {
                onChange: (change) => act(menuTargets, change),
                onPurge: () => purge(menuTargets),
                onOpen:
                  menuTargets.length === 1 && menuFor !== null
                    ? () => navigate(mailPath(view, menuFor))
                    : undefined,
              })}
            >
              <div ref={surface}>{rows}</div>
            </ContextMenu>
            <Stack p={3}>
              <CursorPagination
                mode="append"
                label={MAIL.more.label}
                hasPrevious={false}
                hasNext={shown.length < all.length}
                onNext={() => setWindows((count) => count + 1)}
                position={MAIL.more.position(shown.length, all.length)}
                messages={{
                  previous: '',
                  next: MAIL.more.more,
                  more: MAIL.more.more,
                  end: MAIL.more.end,
                }}
              />
            </Stack>
          </>
        )}
      </Stack>
    </ScrollArea>
  )

  const detail =
    conversationId === null ? undefined : open === undefined ? (
      <Stack p={5}>
        <EmptyState
          icon="mail"
          title={MAIL.thread.missingTitle}
          description={MAIL.thread.missingBody}
          headingLevel={2}
          action={
            <Link href={mailPath(view)} variant="button" buttonVariant="soft">
              {MAIL.back}
            </Link>
          }
        />
      </Stack>
    ) : (
      <Thread
        key={open.id}
        conversation={open}
        toolbar={
          <Inline gap={1} align="center">
            <TriageBar
              conversations={[open]}
              labels={state.labels}
              now={now}
              star
              picker={pickers.open?.on === 'thread' ? pickers.open.picker : null}
              onPicker={(picker) =>
                pickers.setOpen(picker === null ? null : { on: 'thread', picker })
              }
              onChange={(change) => act([open], change)}
              onPurge={() => purge([open])}
            />
            <Link
              href={paths.thread(open.id)}
              variant="button"
              buttonVariant="ghost"
              tone="neutral"
            >
              {MAIL.act.openPage}
            </Link>
          </Inline>
        }
      />
    )

  const trash = folder === 'trash' ? all : []
  return (
    <>
      <MasterDetailPage
        title={title}
        description={
          folder === 'inbox'
            ? MAIL.description.inbox(unread, all.length)
            : drafts
              ? MAIL.description.drafts(total)
              : MAIL.description.count(total)
        }
        listLabel={MAIL.listLabel}
        defaultRatio={state.preferences?.listShare ?? LIST_SHARE}
        onCommit={(listShare) => dispatch({ type: 'preferences', patch: { listShare } })}
        backLabel={MAIL.back}
        onBack={() => navigate(mailPath(view))}
        onRefresh={() => setRefreshing(true)}
        refreshing={refreshing}
        refreshLabel={MAIL.refresh}
        emptyState={{ icon: 'mail', ...MAIL.empty.pick }}
        actions={
          trash.length > 0 ? (
            <Button
              variant="outline"
              tone="danger"
              icon="delete"
              label={MAIL.act.emptyTrash}
              onClick={() => setEmptying(true)}
            />
          ) : undefined
        }
        list={list}
        detail={detail}
      />
      <ConfirmDialog
        title={MAIL.forever.emptyTitle}
        description={MAIL.forever.emptyDescription(trash.length)}
        confirmLabel={MAIL.forever.emptyConfirm}
        cancelLabel={MAIL.forever.cancel}
        tone="danger"
        open={emptying}
        onOpenChange={setEmptying}
        onConfirm={() => purge(trash)}
      />
    </>
  )
}
