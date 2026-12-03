import { useState } from 'react'

import {
  Badge,
  Button,
  ConfirmDialog,
  FilterBar,
  HoverCard,
  Link,
  ListPage,
  Menu,
  SearchInput,
  Select,
  Skeleton,
  Stack,
  Table,
  Text,
  toast,
} from '@polymorph/react-ui'

import type { Artifact, ArtifactKind } from '../data/types'
import { dayText } from '../format'
import { fileName, saveText } from '../logic/export'
import { clip } from '../logic/text'
import { thread } from '../logic/tree'
import { useActs } from '../parts/acts'
import { navigate, paths } from '../router'
import { conversationOf, projectOf, useApp } from '../state/store'
import { ARTIFACT, ARTIFACTS } from '../words'

const KINDS: readonly ArtifactKind[] = ['document', 'code', 'table', 'chart', 'screen']
const ANY = 'any'

/** Everything Fern or a person wrote, across every project, with a filter by word, kind and project. */
export function ArtifactsPage() {
  const { state } = useApp()
  const acts = useActs()
  const words = ARTIFACTS
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<string>(ANY)
  const [projectId, setProjectId] = useState<string>(ANY)
  const [removing, setRemoving] = useState<Artifact | null>(null)

  const asked = query.trim().toLowerCase()
  const shown = state.artifacts
    .filter(
      (artifact) =>
        (kind === ANY || artifact.kind === kind) &&
        (projectId === ANY || artifact.projectId === projectId) &&
        (asked === '' ||
          artifact.title.toLowerCase().includes(asked) ||
          artifact.versions.some((version) => version.text.toLowerCase().includes(asked))),
    )
    .sort((first, second) =>
      (second.versions[second.versions.length - 1]?.at ?? '').localeCompare(
        first.versions[first.versions.length - 1]?.at ?? '',
      ),
    )
  const filtered = asked !== '' || kind !== ANY || projectId !== ANY
  const clear = () => {
    setQuery('')
    setKind(ANY)
    setProjectId(ANY)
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
            resultCount={{ shown: shown.length, total: state.artifacts.length }}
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
            <Select
              size="sm"
              aria-label={words.kind}
              value={kind}
              onChange={(next) => setKind(next ?? ANY)}
              options={[
                { value: ANY, label: words.anyKind },
                ...KINDS.map((value) => ({ value, label: ARTIFACT.kinds[value] })),
              ]}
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
        empty={state.loaded && shown.length === 0}
        emptyState={
          filtered
            ? {
                icon: 'search',
                title: words.noMatch.title,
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
                icon: 'artifact',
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
          <Table caption={words.title}>
            <Table.Head>
              <Table.Row>
                <Table.Header>{words.columns.title}</Table.Header>
                <Table.Header>{words.columns.kind}</Table.Header>
                <Table.Header>{words.columns.from}</Table.Header>
                <Table.Header numeric>{words.columns.versions}</Table.Header>
                <Table.Header>{words.columns.changed}</Table.Header>
                <Table.Header>{words.columns.actions}</Table.Header>
              </Table.Row>
            </Table.Head>
            <Table.Body>
              {shown.map((artifact) => {
                const last = artifact.versions[artifact.versions.length - 1]
                const conversation = conversationOf(state, artifact.conversationId)
                const first = conversation === undefined ? undefined : thread(conversation)[0]
                return (
                  <Table.Row key={artifact.id}>
                    <Table.Cell>
                      <Link href={paths.artifact(artifact.id)}>{artifact.title}</Link>
                    </Table.Cell>
                    <Table.Cell>
                      <Badge>{ARTIFACT.kinds[artifact.kind]}</Badge>
                    </Table.Cell>
                    <Table.Cell>
                      {conversation === undefined ? (
                        (projectOf(state, artifact.projectId)?.name ?? '')
                      ) : (
                        <HoverCard
                          content={
                            <Stack gap={2}>
                              <Text size="sm" tone="secondary">
                                {projectOf(state, artifact.projectId)?.name ?? ''}
                              </Text>
                              <Text size="sm">{clip(first?.text ?? conversation.title, 160)}</Text>
                              <Text size="sm" tone="secondary">
                                {words.fromMeta(
                                  thread(conversation).length,
                                  dayText(conversation.updatedAt),
                                )}
                              </Text>
                            </Stack>
                          }
                        >
                          <Link href={paths.chat(artifact.projectId, conversation.id, artifact.id)}>
                            {conversation.title}
                          </Link>
                        </HoverCard>
                      )}
                    </Table.Cell>
                    <Table.Cell numeric>{String(artifact.versions.length)}</Table.Cell>
                    <Table.Cell>{last === undefined ? '' : dayText(last.at)}</Table.Cell>
                    <Table.Cell>
                      <Menu
                        align="end"
                        trigger={
                          <Button
                            variant="ghost"
                            tone="neutral"
                            size="sm"
                            iconOnly
                            icon="overflow"
                            label={words.more(artifact.title)}
                          />
                        }
                        items={[
                          {
                            label: words.open,
                            icon: 'artifact',
                            onSelect: () => navigate(paths.artifact(artifact.id)),
                          },
                          {
                            label: ARTIFACT.actions.conversation,
                            icon: 'comment',
                            onSelect: () =>
                              navigate(
                                paths.chat(
                                  artifact.projectId,
                                  artifact.conversationId,
                                  artifact.id,
                                ),
                              ),
                          },
                          {
                            label: ARTIFACT.actions.export,
                            icon: 'download',
                            disabled: last === undefined,
                            onSelect: () => {
                              if (last === undefined) return
                              const name = fileName(artifact, last)
                              saveText(name, last.text)
                              toast.success(ARTIFACT.actions.exported(name), { durationMs: 4000 })
                            },
                          },
                          { kind: 'separator' },
                          {
                            label: ARTIFACT.actions.remove,
                            icon: 'delete',
                            tone: 'danger',
                            onSelect: () => setRemoving(artifact),
                          },
                        ]}
                      />
                    </Table.Cell>
                  </Table.Row>
                )
              })}
            </Table.Body>
          </Table>
        ) : (
          <Stack gap={4} p={4}>
            <Skeleton label={words.loading} />
            <Skeleton />
            <Skeleton width="threeQuarters" />
            <Skeleton />
            <Skeleton width="half" />
          </Stack>
        )}
      </ListPage>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null)
        }}
        tone="danger"
        title={ARTIFACT.confirmDelete.title(removing?.title ?? '')}
        description={ARTIFACT.confirmDelete.body}
        confirmLabel={ARTIFACT.confirmDelete.confirm}
        cancelLabel={ARTIFACT.confirmDelete.cancel}
        onConfirm={() => {
          if (removing !== null) acts.removeArtifact(removing)
          setRemoving(null)
        }}
      />
    </>
  )
}
