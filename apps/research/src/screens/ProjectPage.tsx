import { useState } from 'react'

import {
  Button,
  ConfirmDialog,
  DescriptionList,
  DetailPage,
  EmptyState,
  InlineEdit,
  Link,
  List,
  Menu,
  Skeleton,
  Stack,
  Tabs,
  Text,
  toast,
} from '@polymorph/react-ui'

import type { Conversation } from '../data/types'
import { countText, dayText, plural } from '../format'
import { wordCount } from '../logic/text'
import { thread } from '../logic/tree'
import { useActs } from '../parts/acts'
import { Missing } from '../parts/Missing'
import { NameDialog } from '../parts/NameDialog'
import { ProjectDialog } from '../parts/ProjectDialog'
import { navigate, paths, PROJECT_TABS, useParam, withParam, type ProjectTab } from '../router'
import { projectOf, useApp } from '../state/store'
import { ARTIFACT, CHAT, LIBRARY, PROJECT, PROJECTS } from '../words'

/**
 * One project: its conversations, its sources and what was written in it, each behind a tab the
 * address names.
 */
export function ProjectPage({ projectId }: { projectId: string }) {
  const { state, dispatch } = useApp()
  const acts = useActs()
  const words = PROJECT
  const asked = useParam('tab')
  const tab: ProjectTab = PROJECT_TABS.find((each) => each === asked) ?? 'conversations'
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [renaming, setRenaming] = useState<Conversation | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const project = projectOf(state, projectId)

  if (project === undefined) {
    return (
      <Missing
        title={words.missing.title}
        body={words.missing.body}
        href={paths.projects}
        action={words.missing.action}
      />
    )
  }

  const mine = <Item extends { projectId: string }>(items: Item[]) =>
    items.filter((item) => item.projectId === projectId)
  const sources = mine(state.sources)
  const artifacts = mine(state.artifacts)
  const all = mine(state.conversations).filter((conversation) => conversation.messages.length > 0)
  const archived = all.filter((conversation) => conversation.archivedAt !== null)
  const conversations = all
    .filter((conversation) => showArchived || conversation.archivedAt === null)
    .sort(
      (first, second) =>
        Number(second.pinned) - Number(first.pinned) ||
        second.updatedAt.localeCompare(first.updatedAt),
    )
  const words_ = sources.reduce((sum, source) => sum + wordCount(source.paragraphs.join(' ')), 0)

  const body = !state.loaded ? (
    <Stack gap={4}>
      <Skeleton label={words.loading} width="half" />
      <Skeleton />
      <Skeleton />
      <Skeleton width="threeQuarters" />
    </Stack>
  ) : (
    <Tabs
      tabs={[
        {
          value: 'conversations',
          label: words.tabs.conversations,
          icon: 'comment',
          count: conversations.length,
        },
        { value: 'sources', label: words.tabs.sources, icon: 'document', count: sources.length },
        {
          value: 'artifacts',
          label: words.tabs.artifacts,
          icon: 'artifact',
          count: artifacts.length,
        },
      ]}
      value={tab}
      onChange={(next) =>
        navigate(withParam('tab', next === 'conversations' ? null : next), { replace: true })
      }
    >
      <Tabs.Content value="conversations">
        {conversations.length === 0 ? (
          <EmptyState
            icon="comment"
            title={words.conversations.empty.title}
            description={
              sources.length === 0
                ? words.conversations.empty.bodyNoSources
                : words.conversations.empty.body
            }
            action={
              sources.length === 0 ? (
                <Link href={paths.library(projectId)} variant="button">
                  {words.sources.open}
                </Link>
              ) : (
                <Link href={paths.chat(projectId)} variant="button">
                  {words.newChat}
                </Link>
              )
            }
          />
        ) : (
          <Stack gap={3}>
            <List label={words.tabs.conversations}>
              {conversations.map((conversation) => (
                <List.Item
                  key={conversation.id}
                  title={conversation.title}
                  description={words.conversations.row(
                    thread(conversation).length,
                    dayText(conversation.updatedAt),
                    conversation.archivedAt !== null
                      ? words.conversations.archived
                      : conversation.pinned
                        ? words.conversations.pinned
                        : '',
                  )}
                  href={paths.chat(projectId, conversation.id)}
                  trailing={
                    <Menu
                      align="end"
                      trigger={
                        <Button
                          variant="ghost"
                          tone="neutral"
                          size="sm"
                          iconOnly
                          icon="overflow"
                          label={words.conversations.more(conversation.title)}
                        />
                      }
                      items={[
                        {
                          label: CHAT.header.rename,
                          icon: 'edit',
                          onSelect: () => setRenaming(conversation),
                        },
                        ...(conversation.archivedAt === null
                          ? [
                              {
                                label: conversation.pinned ? CHAT.header.unpin : CHAT.header.pin,
                                icon: 'pinned' as const,
                                onSelect: () => acts.pin(conversation),
                              },
                              {
                                label: CHAT.header.archive,
                                icon: 'archive' as const,
                                onSelect: () => acts.archive(conversation),
                              },
                            ]
                          : [
                              {
                                label: CHAT.header.restore,
                                icon: 'undo' as const,
                                onSelect: () => acts.restore(conversation),
                              },
                            ]),
                        { kind: 'separator' as const },
                        {
                          label: CHAT.header.remove,
                          icon: 'delete' as const,
                          tone: 'danger' as const,
                          onSelect: () => acts.removeConversation(conversation),
                        },
                      ]}
                    />
                  }
                />
              ))}
            </List>
            {archived.length === 0 ? null : (
              <Button
                variant="ghost"
                tone="neutral"
                size="sm"
                icon="archive"
                label={
                  showArchived
                    ? words.conversations.hideArchived
                    : words.conversations.showArchived(archived.length)
                }
                onClick={() => setShowArchived((shown) => !shown)}
              />
            )}
          </Stack>
        )}
      </Tabs.Content>
      <Tabs.Content value="sources">
        {sources.length === 0 ? (
          <EmptyState
            icon="document"
            title={LIBRARY.empty.title}
            description={LIBRARY.empty.body}
            action={
              <Link href={paths.library(projectId)} variant="button">
                {words.sources.open}
              </Link>
            }
          />
        ) : (
          <Stack gap={3}>
            <List label={words.tabs.sources}>
              {sources.map((source) => (
                <List.Item
                  key={source.id}
                  title={source.title}
                  description={`${source.author} · ${source.published}`}
                  meta={LIBRARY.kinds[source.kind]}
                  href={paths.library(projectId, source.id)}
                />
              ))}
            </List>
            <Link href={paths.library(projectId)} variant="standalone">
              {words.sources.open}
            </Link>
          </Stack>
        )}
      </Tabs.Content>
      <Tabs.Content value="artifacts">
        {artifacts.length === 0 ? (
          <EmptyState
            icon="artifact"
            title={words.artifacts.empty.title}
            description={words.artifacts.empty.body}
          />
        ) : (
          <List label={words.tabs.artifacts}>
            {artifacts.map((artifact) => {
              const last = artifact.versions[artifact.versions.length - 1]
              return (
                <List.Item
                  key={artifact.id}
                  title={artifact.title}
                  description={words.artifacts.row(
                    ARTIFACT.kinds[artifact.kind],
                    artifact.versions.length,
                    last === undefined ? '' : dayText(last.at),
                  )}
                  href={paths.artifact(artifact.id)}
                />
              )
            })}
          </List>
        )}
      </Tabs.Content>
    </Tabs>
  )

  return (
    <>
      <DetailPage
        backLabel={PROJECTS.title}
        onBack={() => navigate(paths.projects)}
        title={project.name}
        titleEdit={
          <InlineEdit
            value={project.name}
            label={words.rename}
            required
            maxLength={60}
            onCommit={(name) => {
              if (name.trim() === '' || name.trim() === project.name) return
              dispatch({ type: 'editProject', id: project.id, patch: { name: name.trim() } })
              toast.success(PROJECTS.toasts.saved, { durationMs: 3000 })
            }}
          />
        }
        meta={
          <Text tone="secondary">
            {project.summary === '' ? PROJECTS.card.noSummary : project.summary}
          </Text>
        }
        actions={
          <>
            <Link href={paths.chat(projectId)} variant="button">
              {words.newChat}
            </Link>
            <Link href={paths.library(projectId)} variant="button" buttonVariant="outline">
              {words.library}
            </Link>
            <Menu
              align="end"
              trigger={
                <Button
                  variant="ghost"
                  tone="neutral"
                  iconOnly
                  icon="overflow"
                  label={words.more}
                />
              }
              items={[
                { label: PROJECTS.card.edit, icon: 'edit', onSelect: () => setEditing(true) },
                { kind: 'separator' },
                {
                  label: PROJECTS.card.remove,
                  icon: 'delete',
                  tone: 'danger',
                  onSelect: () => setRemoving(true),
                },
              ]}
            />
          </>
        }
        aside={
          <DescriptionList
            items={[
              { term: words.facts.created, detail: dayText(project.createdAt) },
              { term: words.facts.sources, detail: plural(sources.length, 'source') },
              { term: words.facts.words, detail: countText(words_) },
              { term: words.facts.conversations, detail: String(all.length) },
              { term: words.facts.artifacts, detail: String(artifacts.length) },
            ]}
          />
        }
      >
        {body}
      </DetailPage>
      <ProjectDialog
        open={editing}
        onClose={() => setEditing(false)}
        project={project}
        onSave={(patch) => {
          dispatch({ type: 'editProject', id: project.id, patch })
          toast.success(PROJECTS.toasts.saved, { durationMs: 3000 })
        }}
      />
      <NameDialog
        open={renaming !== null}
        onClose={() => setRenaming(null)}
        value={renaming?.title ?? ''}
        words={CHAT.rename}
        onSave={(title) => {
          if (renaming === null) return
          dispatch({ type: 'renameConversation', id: renaming.id, title })
          toast.success(CHAT.toasts.renamed, { durationMs: 3000 })
        }}
      />
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        tone="danger"
        title={PROJECTS.confirmDelete.title(project.name)}
        description={PROJECTS.confirmDelete.body}
        confirmLabel={PROJECTS.confirmDelete.confirm}
        cancelLabel={PROJECTS.confirmDelete.cancel}
        onConfirm={() => {
          setRemoving(false)
          acts.removeProject(project)
          navigate(paths.projects, { replace: true })
        }}
      />
    </>
  )
}
