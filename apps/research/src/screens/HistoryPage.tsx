import { useState } from 'react'

import {
  Badge,
  Button,
  ConfirmDialog,
  FilterBar,
  Link,
  List,
  ListPage,
  Menu,
  SearchInput,
  SegmentedControl,
  Select,
  Skeleton,
  Stack,
  toast,
} from '@polymorph/react-ui'

import type { Conversation } from '../data/types'
import { dayText } from '../format'
import { findConversations } from '../logic/search'
import { thread } from '../logic/tree'
import { useActs } from '../parts/acts'
import { NameDialog } from '../parts/NameDialog'
import { navigate, paths, useParam, withParam } from '../router'
import { projectOf, useApp } from '../state/store'
import { CHAT, HISTORY } from '../words'

const ANY = 'any'
type Show = 'active' | 'pinned' | 'archived'
const SHOWS: readonly Show[] = ['active', 'pinned', 'archived']

/**
 * Every conversation, newest first. The search reads titles and everything said, and its words
 * are in the address, so a search can be linked to and survives a reload.
 */
export function HistoryPage() {
  const { state, dispatch } = useApp()
  const acts = useActs()
  const words = HISTORY
  const query = useParam('q') ?? ''
  const [show, setShow] = useState<Show>('active')
  const [projectId, setProjectId] = useState<string>(ANY)
  const [renaming, setRenaming] = useState<Conversation | null>(null)
  const [removing, setRemoving] = useState<Conversation | null>(null)

  const held = state.conversations.filter((conversation) => conversation.messages.length > 0)
  const inScope = held.filter(
    (conversation) =>
      (projectId === ANY || conversation.projectId === projectId) &&
      (show === 'archived'
        ? conversation.archivedAt !== null
        : conversation.archivedAt === null && (show === 'active' || conversation.pinned)),
  )
  const hits = findConversations(inScope, query.trim()).sort((first, second) =>
    second.conversation.updatedAt.localeCompare(first.conversation.updatedAt),
  )
  const filtered = query.trim() !== '' || show !== 'active' || projectId !== ANY
  const setQuery = (text: string) => navigate(withParam('q', text), { replace: true })
  const clear = () => {
    setShow('active')
    setProjectId(ANY)
    setQuery('')
  }

  return (
    <>
      <ListPage
        title={words.title}
        description={words.description}
        filters={
          <FilterBar
            isFiltered={filtered}
            onClear={clear}
            resultCount={{ shown: hits.length, total: held.length }}
            search={
              <SearchInput
                aria-label={words.search}
                placeholder={words.search}
                value={query}
                onChange={setQuery}
                clearLabel={words.clearSearch}
              />
            }
          >
            <SegmentedControl
              size="sm"
              label={words.show}
              value={show}
              onChange={(next) => setShow(next as Show)}
              options={SHOWS.map((value) => ({ value, label: words.shows[value] }))}
            />
            <Select
              size="sm"
              aria-label={words.project}
              value={projectId}
              onChange={(next) => setProjectId(next ?? ANY)}
              options={[
                { value: ANY, label: words.anyProject },
                ...state.projects.map((project) => ({ value: project.id, label: project.name })),
              ]}
            />
          </FilterBar>
        }
        empty={state.loaded && hits.length === 0}
        emptyState={
          filtered
            ? {
                icon: 'search',
                title:
                  query.trim() === ''
                    ? words.noMatch.titleScope
                    : words.noMatch.title(query.trim()),
                description: words.noMatch.body,
                action: (
                  <Button
                    variant="outline"
                    tone="neutral"
                    label={words.noMatch.clear}
                    onClick={clear}
                  />
                ),
              }
            : {
                icon: 'comment',
                title: words.empty.title,
                description: words.empty.body,
                action: (
                  <Link href={paths.projects} variant="button">
                    {words.empty.action}
                  </Link>
                ),
              }
        }
      >
        {state.loaded ? (
          <List label={words.title}>
            {hits.map(({ conversation, excerpt }) => {
              const project = projectOf(state, conversation.projectId)
              const archived = conversation.archivedAt !== null
              return (
                <List.Item
                  key={conversation.id}
                  title={conversation.title}
                  description={
                    excerpt === ''
                      ? words.row(project?.name ?? '', thread(conversation).length)
                      : `${project?.name ?? ''} · ${excerpt}`
                  }
                  meta={dayText(conversation.updatedAt)}
                  href={paths.chat(conversation.projectId, conversation.id)}
                  leading={
                    archived ? (
                      <Badge icon="archive">{words.archived}</Badge>
                    ) : conversation.pinned ? (
                      <Badge icon="pinned" tone="accent">
                        {words.pinned}
                      </Badge>
                    ) : undefined
                  }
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
                          label={words.more(conversation.title)}
                        />
                      }
                      items={[
                        {
                          label: CHAT.header.rename,
                          icon: 'edit',
                          onSelect: () => setRenaming(conversation),
                        },
                        ...(archived
                          ? [
                              {
                                label: CHAT.header.restore,
                                icon: 'undo' as const,
                                onSelect: () => acts.restore(conversation),
                              },
                            ]
                          : [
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
                            ]),
                        { kind: 'separator' as const },
                        {
                          label: CHAT.header.remove,
                          icon: 'delete' as const,
                          tone: 'danger' as const,
                          onSelect: () => setRemoving(conversation),
                        },
                      ]}
                    />
                  }
                />
              )
            })}
          </List>
        ) : (
          <Stack gap={4} p={4}>
            <Skeleton label={words.loading} />
            <Skeleton width="threeQuarters" />
            <Skeleton />
            <Skeleton width="half" />
            <Skeleton />
          </Stack>
        )}
      </ListPage>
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
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null)
        }}
        tone="danger"
        title={CHAT.confirmDelete.title(removing?.title ?? '')}
        description={CHAT.confirmDelete.body}
        confirmLabel={CHAT.confirmDelete.confirm}
        cancelLabel={CHAT.confirmDelete.cancel}
        onConfirm={() => {
          if (removing !== null) acts.removeConversation(removing)
          setRemoving(null)
        }}
      />
    </>
  )
}
