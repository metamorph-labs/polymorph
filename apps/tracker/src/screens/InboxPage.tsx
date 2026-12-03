import { useEffect, useRef, useState } from 'react'

import {
  Badge,
  Button,
  EmptyState,
  Heading,
  Inline,
  Link,
  List,
  MasterDetailPage,
  SegmentedControl,
  Stack,
  Text,
  toast,
} from '@polymorph/react-ui'

import type { Notification } from '../data/types'
import { momentText, shortDay } from '../format'
import { navigate, paths } from '../router'
import { PriorityBadge, StatusBadge } from '../shell/parts'
import { Rich } from '../shell/rich'
import { useApp } from '../state/store'
import { WORDS } from '../words'

export interface InboxPageProps {
  noteId: string | null
}

/** What happened to the signed-in person's issues, beside the issue each notification is about. */
export function InboxPage({ noteId }: InboxPageProps) {
  const app = useApp()
  const { data, state, dispatch, me, person, issue } = app
  const words = WORDS.inbox
  const [only, setOnly] = useState('all')
  const mine = state.notifications
    .filter((entry) => entry.personId === me.id)
    .toSorted((a, b) => b.at.localeCompare(a.at))
  const unread = mine.filter((entry) => !entry.read)
  const shown =
    only === 'unread' ? mine.filter((entry) => !entry.read || entry.id === noteId) : mine
  const chosen = mine.find((entry) => entry.id === noteId)
  const chosenId = chosen?.id
  const chosenRead = chosen?.read

  // Opening a notification is reading it. Only a newly opened one is marked, so marking one
  // unread again holds while it stays open.
  const marked = useRef<string | null>(null)
  useEffect(() => {
    if (chosenId === undefined || marked.current === chosenId) return
    marked.current = chosenId
    if (chosenRead === false) dispatch({ type: 'read', ids: [chosenId], read: true })
  }, [chosenId, chosenRead, dispatch])

  const line = (entry: Notification) =>
    words.line(person(entry.actorId)?.name ?? WORDS.issue.activity.someone, entry.summary)

  const archive = (ids: string[]) => {
    if (ids.length === 0) return
    const said = WORDS.said.archived(ids.length)
    app.undoable({ type: 'archive', ids, label: said }, said)
    if (noteId !== null && ids.includes(noteId)) navigate(paths.inbox)
  }

  const read = mine.filter((entry) => entry.read)

  return (
    <MasterDetailPage
      title={words.title}
      description={words.description(unread.length)}
      listLabel={words.list}
      defaultRatio={0.42}
      backLabel={words.back}
      onBack={() => navigate(paths.inbox)}
      actions={
        <>
          <SegmentedControl
            label={words.filter}
            size="sm"
            options={[
              { value: 'all', label: words.all },
              { value: 'unread', label: words.unreadOnly },
            ]}
            value={only}
            onChange={setOnly}
          />
          <Button
            variant="outline"
            tone="neutral"
            icon="confirm"
            label={words.markAllRead}
            disabled={unread.length === 0}
            onClick={() => {
              dispatch({ type: 'read', ids: unread.map((entry) => entry.id), read: true })
              toast.success(words.readAll)
            }}
          />
          <Button
            variant="outline"
            tone="neutral"
            icon="archive"
            label={words.archiveRead}
            disabled={read.length === 0}
            onClick={() => archive(read.map((entry) => entry.id))}
          />
        </>
      }
      emptyState={
        noteId !== null && chosen === undefined
          ? { icon: 'warning', title: words.gone }
          : { icon: 'inbox', title: words.emptyTitle, description: words.emptyBody }
      }
      list={
        mine.length === 0 ? (
          <EmptyState icon="inbox" title={words.zeroTitle} description={words.zeroBody} />
        ) : shown.length === 0 ? (
          <EmptyState icon="confirm" title={words.noUnread} />
        ) : (
          <List label={words.list}>
            {shown.map((entry) => (
              <List.Item
                key={entry.id}
                title={line(entry)}
                description={`${entry.issueId} · ${issue(entry.issueId)?.title ?? ''}`}
                meta={shortDay(entry.at.slice(0, 10), data.today)}
                trailing={
                  entry.read ? undefined : (
                    <Badge dot tone="accent">
                      {words.unread}
                    </Badge>
                  )
                }
                current={entry.id === noteId}
                href={paths.note(entry.id)}
              />
            ))}
          </List>
        )
      }
      detail={
        chosen === undefined ? undefined : (
          <NoteDetail
            key={chosen.id}
            note={chosen}
            line={line(chosen)}
            onArchive={() => archive([chosen.id])}
          />
        )
      }
    />
  )
}

function NoteDetail({
  note,
  line,
  onArchive,
}: {
  note: Notification
  line: string
  onArchive: () => void
}) {
  const { data, dispatch, issue, person } = useApp()
  const words = WORDS.inbox
  const about = issue(note.issueId)
  const latest = about?.comments.at(-1)
  const lastReply = latest?.replies.at(-1) ?? latest

  return (
    <Stack gap={6}>
      <Stack gap={3}>
        <Inline gap={2} align="center" wrap>
          <Badge variant="outline">{words.kinds[note.kind]}</Badge>
          <Text size="sm" tone="secondary">
            {momentText(note.at, data.today)}
          </Text>
        </Inline>
        <Heading level={2}>{line}</Heading>
      </Stack>
      {about === undefined ? (
        <Text tone="secondary">{WORDS.issue.notFoundBody}</Text>
      ) : (
        <Stack gap={4} as="section">
          <Heading level={3}>{words.about}</Heading>
          <Text>{`${about.id} · ${about.title}`}</Text>
          <Inline gap={2} wrap>
            <StatusBadge status={about.status} />
            <PriorityBadge priority={about.priority} />
          </Inline>
          <Stack gap={2}>
            <Heading level={4}>{words.latest}</Heading>
            {lastReply === undefined ? (
              <Text tone="secondary">{words.noComment}</Text>
            ) : (
              <>
                <Text size="sm" tone="secondary">
                  {words.by(person(lastReply.authorId)?.name ?? WORDS.issue.activity.someone)}
                </Text>
                <Rich value={lastReply.body} size="sm" />
              </>
            )}
          </Stack>
        </Stack>
      )}
      <Inline gap={3} wrap>
        {about === undefined ? null : (
          <Link href={paths.issue(about.id)} variant="button">
            {words.openIssue}
          </Link>
        )}
        <Button
          variant="ghost"
          tone="neutral"
          label={words.markUnread}
          onClick={() => {
            dispatch({ type: 'read', ids: [note.id], read: false })
            navigate(paths.inbox)
          }}
        />
        <Button
          variant="ghost"
          tone="neutral"
          icon="archive"
          label={words.archive}
          onClick={onArchive}
        />
      </Inline>
    </Stack>
  )
}
