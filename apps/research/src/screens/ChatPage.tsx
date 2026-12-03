import { useEffect, useMemo, useState } from 'react'

import {
  Button,
  ChatThread,
  ConfirmDialog,
  ConversationPage,
  EmptyState,
  Link,
  Menu,
  Skeleton,
  Stack,
  toast,
  type MenuEntry,
} from '@polymorph/react-ui'

import type { Message } from '../data/types'
import { running, standing, thread } from '../logic/tree'
import { ArtifactPanel } from '../parts/ArtifactPanel'
import { useActs } from '../parts/acts'
import { adopt } from '../parts/chatKeys'
import { Composer, MESSAGE_FIELD, useDraft } from '../parts/Composer'
import { MessageView, type TurnActs } from '../parts/Message'
import { Missing } from '../parts/Missing'
import { NameDialog } from '../parts/NameDialog'
import { SourcesDrawer } from '../parts/SourcesDrawer'
import { navigate, paths, useParam, withParam } from '../router'
import { artifactOf, conversationOf, preferencesOf, projectOf, useApp } from '../state/store'
import { ARTIFACT, CHAT, PROJECT } from '../words'

/**
 * Opens or closes the pane beside the thread, and keeps the keyboard's place through it.
 * ConversationPage draws the thread and the composer again when its aside comes or goes, so the
 * control that had focus is gone afterwards. A person who was typing is put back in the message
 * field, and anyone else is put on the pane that opened.
 */
function movePane(href: string): void {
  const typing = document.activeElement?.id === MESSAGE_FIELD
  navigate(href, { replace: true })
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      const field = document.getElementById(MESSAGE_FIELD)
      if (typing) field?.focus()
      else if (document.activeElement === document.body) {
        const pane = document.querySelector<HTMLElement>('[data-member="artifact-pane"] button')
        ;(pane ?? field)?.focus()
      }
    })
  })
}

export interface ChatPageProps {
  projectId: string
  /** The conversation. Null is the empty one that a first message starts. */
  conversationId: string | null
}

/**
 * A conversation with Fern: the thread, the composer under it, and the artifact a reply wrote
 * beside them. The artifact that is open is named in the address, so a link opens the same view.
 */
export function ChatPage({ projectId, conversationId }: ChatPageProps) {
  const { state, dispatch, send, regenerate, answer, now } = useApp()
  const acts = useActs()
  const project = projectOf(state, projectId)
  const conversation = conversationId === null ? undefined : conversationOf(state, conversationId)
  const openId = useParam('artifact')
  const open = artifactOf(state, openId)
  const [opened] = useState(now)
  const [reading, setReading] = useState<string | null>(null)
  const [renaming, setRenaming] = useState(false)
  const [removing, setRemoving] = useState(false)
  const draft = useDraft()

  // An artifact that starts to arrive opens beside the thread, so it is read as it is written.
  const arriving = state.artifacts.find(
    (artifact) =>
      artifact.conversationId === conversationId &&
      artifact.versions[artifact.versions.length - 1]?.streaming === true,
  )?.id
  useEffect(() => {
    if (arriving !== undefined) movePane(withParam('artifact', arriving))
  }, [arriving])

  const id = conversationId
  const turnActs = useMemo<TurnActs>(
    () => ({
      openArtifact: (artifactId) => movePane(withParam('artifact', artifactId)),
      viewSources: (message) => setReading(message.id),
      edit: (message, text) => {
        if (id === null) return
        send({
          projectId,
          conversationId: id,
          text,
          parentId: message.parentId,
          attachments: message.attachments,
          ...(message.about === undefined ? {} : { about: message.about }),
        })
      },
      regenerate: (promptId) => {
        if (id !== null) regenerate(id, promptId)
      },
      branch: (messageId) => {
        if (id !== null) dispatch({ type: 'branch', conversationId: id, messageId })
      },
      feedback: (message, value) => {
        if (id === null) return
        const next = message.feedback === value ? undefined : value
        dispatch({
          type: 'feedback',
          ref: { conversationId: id, messageId: message.id },
          value: next,
        })
        if (next !== undefined) toast({ title: CHAT.turn.thanks, durationMs: 2500 })
      },
      answer: (messageId, decision) => {
        if (id !== null) answer({ conversationId: id, messageId }, decision)
      },
    }),
    [id, projectId, send, regenerate, answer, dispatch, setReading],
  )

  if (project === undefined) {
    return (
      <Missing
        title={PROJECT.missing.title}
        body={PROJECT.missing.body}
        href={paths.projects}
        action={PROJECT.missing.action}
      />
    )
  }
  if (conversationId !== null && conversation === undefined && state.loaded) {
    return (
      <Missing
        title={CHAT.missing.title}
        body={CHAT.missing.body}
        href={paths.project(projectId)}
        action={CHAT.missing.action}
      />
    )
  }

  const sources = state.sources.filter((source) => source.projectId === projectId)
  const messages = conversation === undefined ? [] : thread(conversation)
  const busy = conversation !== undefined && running(conversation) !== undefined
  const locked = conversation !== undefined && conversation.archivedAt !== null
  const showReasoning = preferencesOf(state).showReasoning
  const written = state.artifacts.filter((artifact) => artifact.conversationId === conversation?.id)
  const readingMessage: Message | null =
    conversation?.messages.find((message) => message.id === reading) ?? null
  const closePane = () => movePane(withParam('artifact', null))

  const ask = (text: string, change: boolean) => {
    if (open === undefined) return
    const sentTo = send({
      projectId,
      conversationId: conversation?.id ?? null,
      text,
      about: { artifactId: open.id, ...(change ? { change: true } : {}) },
    })
    if (conversation === undefined) {
      adopt(projectId, sentTo)
      navigate(paths.chat(projectId, sentTo, open.id), { replace: true })
    }
    toast({ title: ARTIFACT.toasts.asked, durationMs: 2500 })
  }

  const menu: MenuEntry[] =
    conversation === undefined
      ? []
      : [
          { label: CHAT.header.rename, icon: 'edit', onSelect: () => setRenaming(true) },
          {
            label: conversation.pinned ? CHAT.header.unpin : CHAT.header.pin,
            icon: 'pinned',
            disabled: locked,
            onSelect: () => acts.pin(conversation),
          },
          locked
            ? {
                label: CHAT.header.restore,
                icon: 'undo',
                onSelect: () => acts.restore(conversation),
              }
            : {
                label: CHAT.header.archive,
                icon: 'archive',
                onSelect: () => acts.archive(conversation),
              },
          { kind: 'separator' },
          {
            label: CHAT.header.remove,
            icon: 'delete',
            tone: 'danger',
            onSelect: () => setRemoving(true),
          },
        ]

  const page = {
    title:
      conversation === undefined || conversation.title === '' ? CHAT.newTitle : conversation.title,
    description: CHAT.description(sources.length),
    backLabel: CHAT.back(project.name),
    onBack: () => navigate(paths.project(projectId)),
    actions: (
      <>
        {written.length === 0 ? null : (
          <Menu
            align="end"
            trigger={
              <Button
                variant="ghost"
                tone="neutral"
                size="sm"
                iconOnly
                icon="artifact"
                label={CHAT.header.artifacts}
                count={{ value: written.length, label: CHAT.header.artifactCount(written.length) }}
              />
            }
            items={written.map((artifact) => ({
              label: artifact.title,
              icon: 'artifact' as const,
              onSelect: () => turnActs.openArtifact(artifact.id),
            }))}
          />
        )}
        {conversation === undefined ? null : (
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            iconOnly
            icon="add"
            label={CHAT.header.newChat}
            onClick={() => navigate(paths.chat(projectId))}
          />
        )}
        {menu.length === 0 ? null : (
          <Menu
            align="end"
            trigger={
              <Button
                variant="ghost"
                tone="neutral"
                size="sm"
                iconOnly
                icon="overflow"
                label={CHAT.header.more}
              />
            }
            items={menu}
          />
        )}
      </>
    ),
    thread: state.loaded ? (
      <ChatThread
        label={CHAT.thread}
        streaming={busy}
        messages={{ jumpToLatest: CHAT.jump }}
        empty={
          <EmptyState
            icon="reasoning"
            title={CHAT.empty.title(project.name)}
            description={
              sources.length === 0 ? CHAT.empty.bodyNone : CHAT.empty.body(sources.length)
            }
            action={
              <Link href={paths.library(projectId)} variant="standalone">
                {CHAT.empty.library}
              </Link>
            }
          />
        }
      >
        {messages.length === 0 || conversation === undefined
          ? null
          : messages.map((message) => {
              const stands = standing(conversation, message)
              return (
                <MessageView
                  key={message.id}
                  message={message}
                  projectId={projectId}
                  place={stands.place}
                  count={stands.count}
                  previous={stands.previous}
                  next={stands.next}
                  sources={sources}
                  showReasoning={showReasoning}
                  now={opened}
                  locked={locked}
                  busy={busy}
                  acts={turnActs}
                />
              )
            })}
      </ChatThread>
    ) : (
      <Stack gap={5} p={5}>
        <Skeleton label={CHAT.loading} width="half" />
        <Skeleton />
        <Skeleton />
        <Skeleton width="threeQuarters" />
        <Skeleton shape="rect" size={10} />
      </Stack>
    ),
    composer: (
      <Composer
        draft={draft}
        projectId={projectId}
        conversation={conversation}
        openArtifactId={open?.id ?? null}
        onStarted={(started) => {
          adopt(projectId, started)
          navigate(paths.chat(projectId, started, open?.id), { replace: true })
        }}
      />
    ),
  }

  return (
    <>
      {openId === null ? (
        <ConversationPage {...page} />
      ) : (
        <ConversationPage
          {...page}
          aside={<ArtifactPanel artifactId={openId} onClose={closePane} onAsk={ask} />}
          asideLabel={CHAT.pane}
        />
      )}
      {conversation === undefined ? null : (
        <>
          <SourcesDrawer
            conversation={conversation}
            message={readingMessage}
            onClose={() => setReading(null)}
          />
          <NameDialog
            open={renaming}
            onClose={() => setRenaming(false)}
            value={conversation.title}
            words={CHAT.rename}
            onSave={(title) => {
              dispatch({ type: 'renameConversation', id: conversation.id, title })
              toast.success(CHAT.toasts.renamed, { durationMs: 3000 })
            }}
          />
          <ConfirmDialog
            open={removing}
            onOpenChange={setRemoving}
            tone="danger"
            title={CHAT.confirmDelete.title(conversation.title)}
            description={CHAT.confirmDelete.body}
            confirmLabel={CHAT.confirmDelete.confirm}
            cancelLabel={CHAT.confirmDelete.cancel}
            onConfirm={() => {
              setRemoving(false)
              acts.removeConversation(conversation)
              navigate(paths.project(projectId), { replace: true })
            }}
          />
        </>
      )}
    </>
  )
}
