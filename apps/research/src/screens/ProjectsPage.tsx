import { useState } from 'react'

import {
  Button,
  Card,
  ConfirmDialog,
  ContextMenu,
  Grid,
  Heading,
  Inline,
  Link,
  List,
  ListPage,
  Menu,
  Skeleton,
  Stack,
  Text,
  toast,
  type MenuEntry,
} from '@polymorph/react-ui'

import type { Project } from '../data/types'
import { dayText, plural } from '../format'
import { useActs } from '../parts/acts'
import { ProjectDialog } from '../parts/ProjectDialog'
import { navigate, paths } from '../router'
import { personOf, projectOf, useApp } from '../state/store'
import { PROJECTS } from '../words'

/**
 * Home: the projects, each with what it holds, and the conversations touched last. A project's
 * acts are on its card's menu and on a right-click or long press of the card.
 */
export function ProjectsPage() {
  const { state, dispatch, now, newId } = useApp()
  const acts = useActs()
  const words = PROJECTS
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Project | null>(null)
  const [removing, setRemoving] = useState<Project | null>(null)
  const me = personOf(state, state.me)

  const recent = state.conversations
    .filter((conversation) => conversation.archivedAt === null && conversation.messages.length > 0)
    .sort((first, second) => second.updatedAt.localeCompare(first.updatedAt))
    .slice(0, 5)

  const entries = (project: Project): MenuEntry[] => [
    { label: words.card.open, icon: 'folder', onSelect: () => navigate(paths.project(project.id)) },
    {
      label: words.card.newChat,
      icon: 'comment',
      onSelect: () => navigate(paths.chat(project.id)),
    },
    {
      label: words.card.library,
      icon: 'document',
      onSelect: () => navigate(paths.library(project.id)),
    },
    { label: words.card.edit, icon: 'edit', onSelect: () => setEditing(project) },
    { kind: 'separator' },
    {
      label: words.card.remove,
      icon: 'delete',
      tone: 'danger',
      onSelect: () => setRemoving(project),
    },
  ]

  return (
    <>
      <ListPage
        title={words.title}
        description={words.description(me.name.split(' ')[0] ?? me.name)}
        body="bare"
        actions={<Button icon="add" label={words.create} onClick={() => setCreating(true)} />}
        empty={state.loaded && state.projects.length === 0}
        emptyState={{
          icon: 'folder',
          title: words.empty.title,
          description: words.empty.body,
          action: <Button icon="add" label={words.create} onClick={() => setCreating(true)} />,
        }}
      >
        {state.loaded ? (
          <Stack gap={8}>
            <Grid columns={3} gap={4}>
              {state.projects.map((project) => {
                const count = <Item extends { projectId: string }>(items: Item[]) =>
                  items.filter(({ projectId }) => projectId === project.id).length
                const chats = state.conversations.filter(
                  (conversation) =>
                    conversation.projectId === project.id && conversation.archivedAt === null,
                )
                const last = chats
                  .map(({ updatedAt }) => updatedAt)
                  .sort()
                  .pop()
                return (
                  <ContextMenu key={project.id} entries={entries(project)}>
                    <Card
                      title={project.name}
                      headingLevel={2}
                      href={paths.project(project.id)}
                      label={words.card.openNamed(project.name)}
                    >
                      <Stack gap={3}>
                        <Text tone="secondary" lines={3}>
                          {project.summary === '' ? words.card.noSummary : project.summary}
                        </Text>
                        <Text size="sm" tone="secondary">
                          {[
                            plural(count(state.sources), 'source'),
                            plural(chats.length, 'conversation'),
                            plural(count(state.artifacts), 'artifact'),
                          ].join(' · ')}
                        </Text>
                        <Inline gap={2} align="center" justify="between">
                          <Text size="sm" tone="secondary">
                            {last === undefined
                              ? words.card.quiet
                              : words.card.active(dayText(last))}
                          </Text>
                          <Menu
                            align="end"
                            trigger={
                              <Button
                                variant="ghost"
                                tone="neutral"
                                size="sm"
                                iconOnly
                                icon="overflow"
                                label={words.card.more(project.name)}
                              />
                            }
                            items={entries(project)}
                          />
                        </Inline>
                      </Stack>
                    </Card>
                  </ContextMenu>
                )
              })}
            </Grid>
            {recent.length === 0 ? null : (
              <Stack gap={3}>
                <Inline gap={3} align="center" justify="between">
                  <Heading level={2}>{words.recent}</Heading>
                  <Link href={paths.history()} variant="standalone">
                    {words.allHistory}
                  </Link>
                </Inline>
                <List label={words.recent}>
                  {recent.map((conversation) => (
                    <List.Item
                      key={conversation.id}
                      title={conversation.title}
                      description={projectOf(state, conversation.projectId)?.name ?? ''}
                      meta={dayText(conversation.updatedAt)}
                      href={paths.chat(conversation.projectId, conversation.id)}
                    />
                  ))}
                </List>
              </Stack>
            )}
          </Stack>
        ) : (
          <Grid columns={3} gap={4}>
            {[0, 1, 2].map((index) => (
              <Card key={index}>
                <Stack gap={3}>
                  <Skeleton
                    textStep="lg"
                    width="half"
                    {...(index === 0 ? { label: words.loading } : {})}
                  />
                  <Skeleton />
                  <Skeleton />
                  <Skeleton width="threeQuarters" />
                </Stack>
              </Card>
            ))}
          </Grid>
        )}
      </ListPage>
      <ProjectDialog
        open={creating}
        onClose={() => setCreating(false)}
        onSave={({ name, summary }) => {
          const id = newId('p')
          dispatch({
            type: 'newProject',
            project: { id, name, summary, icon: 'folder', createdAt: now() },
          })
          toast.success(words.toasts.created(name), { durationMs: 4000 })
          navigate(paths.project(id))
        }}
      />
      <ProjectDialog
        // The dialog starts from the project it was opened for.
        key={editing?.id ?? 'none'}
        open={editing !== null}
        onClose={() => setEditing(null)}
        {...(editing === null ? {} : { project: editing })}
        onSave={(patch) => {
          if (editing === null) return
          dispatch({ type: 'editProject', id: editing.id, patch })
          toast.success(words.toasts.saved, { durationMs: 3000 })
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null)
        }}
        tone="danger"
        title={words.confirmDelete.title(removing?.name ?? '')}
        description={words.confirmDelete.body}
        confirmLabel={words.confirmDelete.confirm}
        cancelLabel={words.confirmDelete.cancel}
        onConfirm={() => {
          if (removing !== null) acts.removeProject(removing)
          setRemoving(null)
        }}
      />
    </>
  )
}
