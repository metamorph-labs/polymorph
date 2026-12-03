import { useEffect, useState } from 'react'

import {
  Alert,
  Badge,
  Button,
  Card,
  Collapsible,
  ConfirmDialog,
  DescriptionList,
  Dialog,
  EmptyState,
  FileUpload,
  Heading,
  Highlight,
  Inline,
  Link,
  List,
  MasterDetailPage,
  Menu,
  SearchInput,
  Skeleton,
  Spinner,
  Stack,
  Text,
  toast,
  type FileUploadItem,
} from '@polymorph/react-ui'

import type { Source } from '../data/types'
import { LOCALE, dayText, plural } from '../format'
import { wordCount } from '../logic/text'
import { useActs } from '../parts/acts'
import { Missing } from '../parts/Missing'
import { navigate, paths, useParam } from '../router'
import { personOf, projectOf, useApp, type AppState } from '../state/store'
import { LIBRARY, PROJECT } from '../words'

const MAX_BYTES = 500_000
const ACCEPT = '.txt,.md,.csv,.json,.log,text/plain,text/markdown,text/csv,application/json'

interface Picked extends FileUploadItem {
  paragraphs?: string[]
}

function paragraphsOf(text: string): string[] {
  const blocks = text
    .split(/\n\s*\n/)
    .map((block) => block.replace(/\s+/g, ' ').trim())
    .filter((block) => block !== '')
  if (blocks.length > 1) return blocks
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
}

interface AddDialogProps {
  projectId: string
  open: boolean
  onClose: () => void
}

/** Adds text files to the library. Each is read here, in the browser, and nothing is uploaded. */
function AddDialog({ projectId, open, onClose }: AddDialogProps) {
  const { state, dispatch, now, newId } = useApp()
  const words = LIBRARY.add
  const [files, setFiles] = useState<Picked[]>([])
  const ready = files.filter((file) => file.status === 'done')
  const me = personOf(state, state.me)
  const close = () => {
    setFiles([])
    onClose()
  }
  const settle = (id: string, patch: Partial<Picked>) =>
    setFiles((held) => held.map((file) => (file.id === id ? { ...file, ...patch } : file)))

  return (
    <Dialog
      open={open}
      title={words.title}
      description={words.help}
      onOpenChange={(next) => {
        if (!next) close()
      }}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={words.cancel} onClick={close} />
          <Button
            label={ready.length === 0 ? words.confirmNone : words.confirm(ready.length)}
            disabled={ready.length === 0}
            onClick={() => {
              const at = now()
              const month = new Intl.DateTimeFormat(LOCALE, {
                month: 'long',
                year: 'numeric',
              }).format(new Date(at))
              const sources: Source[] = ready.map((file) => ({
                id: newId('s'),
                projectId,
                title: file.name.replace(/\.[a-z0-9]+$/i, ''),
                kind: 'upload',
                author: me.name,
                published: month,
                origin: file.name,
                addedAt: at,
                paragraphs: file.paragraphs ?? [],
              }))
              dispatch({ type: 'addSources', sources })
              toast.success(words.added(sources.length), { durationMs: 4000 })
              const first = sources[0]
              close()
              if (first !== undefined) navigate(paths.library(projectId, first.id))
            }}
          />
        </>
      }
    >
      <FileUpload
        aria-label={words.title}
        title={words.drop}
        hint={words.hint}
        accept={ACCEPT}
        maxSize={MAX_BYTES}
        multiple
        files={files.map(({ paragraphs: _paragraphs, ...file }) => file)}
        onFilesAdd={(added) => {
          for (const file of added) {
            const id = newId('f')
            setFiles((held) => [
              ...held,
              { id, name: file.name, size: file.size, status: 'uploading', progress: 50 },
            ])
            file.text().then(
              (read) => {
                const paragraphs = read.includes('\u0000') ? [] : paragraphsOf(read)
                if (paragraphs.length === 0)
                  settle(id, { status: 'error', message: words.unreadable })
                else settle(id, { status: 'done', paragraphs })
              },
              () => settle(id, { status: 'error', message: words.unreadable }),
            )
          }
        }}
        onReject={(rejections) => {
          for (const { file, reason } of rejections) {
            toast.danger(file.name, {
              description: reason === 'size' ? words.tooBig : words.wrongType,
              durationMs: 6000,
            })
          }
        }}
        onRemove={(id) => setFiles((held) => held.filter((file) => file.id !== id))}
      />
    </Dialog>
  )
}

/** Where a source is cited: each reply that rests on it, with the paragraphs it names. */
function citationsOf(state: AppState, source: Source) {
  const out: { conversationId: string; title: string; paragraphs: number[] }[] = []
  for (const conversation of state.conversations) {
    const paragraphs = new Set<number>()
    for (const message of conversation.messages) {
      for (const cite of message.cites)
        if (cite.sourceId === source.id) paragraphs.add(cite.paragraph)
    }
    if (paragraphs.size > 0) {
      out.push({
        conversationId: conversation.id,
        title: conversation.title,
        paragraphs: [...paragraphs].sort((first, second) => first - second),
      })
    }
  }
  return out
}

interface ReaderProps {
  source: Source
  /** The words the list is filtered by, marked in the text. */
  query: string
}

/** One source, read in full. The passage the address names is marked where it stands. */
function Reader({ source, query }: ReaderProps) {
  const { state, dispatch, pace } = useApp()
  const acts = useActs()
  const words = LIBRARY.reader
  const passage = Number(useParam('passage') ?? '0')
  const [removing, setRemoving] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const failing = source.fails === true && !state.retried.includes(source.id)

  // A retry takes a moment and then succeeds: the failure is seeded, and happens once a sitting.
  useEffect(() => {
    if (!retrying) return undefined
    const timer = window.setTimeout(
      () => dispatch({ type: 'retried', sourceId: source.id }),
      pace.loadMs,
    )
    return () => window.clearTimeout(timer)
  }, [retrying, dispatch, pace.loadMs, source.id])

  const cited = citationsOf(state, source)
  const citedParagraphs = new Set(cited.flatMap(({ paragraphs }) => paragraphs))
  const marked = source.paragraphs[passage - 1]

  return (
    <Stack gap={5} p={5}>
      <Stack gap={3}>
        <Inline gap={3} align="start" justify="between">
          <Heading level={2}>{source.title}</Heading>
          <Menu
            align="end"
            trigger={
              <Button variant="ghost" tone="neutral" iconOnly icon="overflow" label={words.more} />
            }
            items={[
              {
                label: words.ask,
                icon: 'comment',
                onSelect: () => navigate(paths.chat(source.projectId)),
              },
              { kind: 'separator' },
              {
                label: words.remove,
                icon: 'delete',
                tone: 'danger',
                onSelect: () => setRemoving(true),
              },
            ]}
          />
        </Inline>
        <DescriptionList
          orientation="horizontal"
          items={[
            { term: words.facts.kind, detail: LIBRARY.kinds[source.kind] },
            { term: words.facts.author, detail: source.author },
            { term: words.facts.published, detail: source.published },
            { term: words.facts.origin, detail: source.origin },
            { term: words.facts.added, detail: dayText(source.addedAt) },
            {
              term: words.facts.length,
              detail: plural(wordCount(source.paragraphs.join(' ')), 'word'),
            },
          ]}
        />
      </Stack>
      {failing ? (
        retrying ? (
          <Inline gap={3} align="center">
            <Spinner label={words.retrying} />
            <Text tone="secondary">{words.retrying}</Text>
          </Inline>
        ) : (
          <Alert
            tone="danger"
            title={words.failed.title}
            action={
              <Button
                variant="outline"
                tone="danger"
                size="sm"
                icon="refresh"
                label={words.failed.retry}
                onClick={() => setRetrying(true)}
              />
            }
          >
            {words.failed.body}
          </Alert>
        )
      ) : (
        <>
          {marked === undefined ? null : (
            <Card title={words.cited(passage)} headingLevel={3}>
              <Stack gap={3}>
                <Text>
                  <Highlight text={marked} ranges={[[0, marked.length]]} />
                </Text>
                <Link href={paths.library(source.projectId, source.id)} variant="standalone">
                  {words.clear}
                </Link>
              </Stack>
            </Card>
          )}
          {cited.length === 0 ? null : (
            <Collapsible label={words.citedIn(cited.length)}>
              <List label={words.citedIn(cited.length)}>
                {cited.map((entry) => (
                  <List.Item
                    key={entry.conversationId}
                    title={entry.title}
                    description={words.paragraphs(entry.paragraphs.map((index) => index + 1))}
                    href={paths.chat(source.projectId, entry.conversationId)}
                  />
                ))}
              </List>
            </Collapsible>
          )}
          <Stack gap={4}>
            {source.paragraphs.map((paragraph, index) => (
              <Stack gap={1} key={`${index}:${paragraph.slice(0, 24)}`}>
                <Inline gap={2} align="center">
                  <Text size="sm" tone="secondary">
                    {words.paragraph(index + 1)}
                  </Text>
                  {citedParagraphs.has(index) ? (
                    <Badge icon="cite">{words.citedBadge}</Badge>
                  ) : null}
                </Inline>
                <Text>
                  {index === passage - 1 ? (
                    <Highlight text={paragraph} ranges={[[0, paragraph.length]]} />
                  ) : (
                    <Highlight text={paragraph} query={query} />
                  )}
                </Text>
              </Stack>
            ))}
          </Stack>
        </>
      )}
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        tone="danger"
        title={words.confirmDelete.title(source.title)}
        description={
          cited.length === 0
            ? words.confirmDelete.body
            : words.confirmDelete.bodyCited(cited.length)
        }
        confirmLabel={words.confirmDelete.confirm}
        cancelLabel={words.confirmDelete.cancel}
        onConfirm={() => {
          setRemoving(false)
          acts.removeSource(source)
          navigate(paths.library(source.projectId), { replace: true })
        }}
      />
    </Stack>
  )
}

/**
 * A project's library: its sources in a list beside the one being read. The list filters by any
 * word of a title, an author or the text itself.
 */
export function LibraryPage({
  projectId,
  sourceId,
}: {
  projectId: string
  sourceId: string | null
}) {
  const { state } = useApp()
  const words = LIBRARY
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const project = projectOf(state, projectId)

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

  const sources = state.sources.filter((source) => source.projectId === projectId)
  const asked = query.trim().toLowerCase()
  const shown =
    asked === ''
      ? sources
      : sources.filter((source) =>
          [source.title, source.author, source.kind, ...source.paragraphs]
            .join('\n')
            .toLowerCase()
            .includes(asked),
        )
  const source = sources.find(({ id }) => id === sourceId)
  const add = <Button icon="add" label={words.addButton} onClick={() => setAdding(true)} />

  return (
    <>
      <MasterDetailPage
        title={words.title}
        description={words.description(project.name, sources.length)}
        pageBackLabel={project.name}
        onPageBack={() => navigate(paths.project(projectId))}
        actions={add}
        listLabel={words.listLabel}
        list={
          !state.loaded ? (
            <Stack gap={4} p={4}>
              <Skeleton label={words.loading} />
              <Skeleton width="threeQuarters" />
              <Skeleton />
              <Skeleton width="half" />
            </Stack>
          ) : sources.length === 0 ? (
            <EmptyState
              icon="document"
              title={words.empty.title}
              description={words.empty.body}
              action={add}
            />
          ) : (
            <Stack gap={3} p={3}>
              <SearchInput
                size="sm"
                aria-label={words.search}
                placeholder={words.search}
                value={query}
                onChange={setQuery}
                clearLabel={words.clearSearch}
              />
              {shown.length === 0 ? (
                <Text size="sm" tone="secondary">
                  {words.noMatch(query.trim())}
                </Text>
              ) : (
                <List label={words.listLabel}>
                  {shown.map((each) => (
                    <List.Item
                      key={each.id}
                      title={each.title}
                      description={`${each.author} · ${each.published}`}
                      meta={words.kinds[each.kind]}
                      href={paths.library(projectId, each.id)}
                      current={each.id === sourceId}
                    />
                  ))}
                </List>
              )}
            </Stack>
          )
        }
        detail={
          sourceId === null || !state.loaded ? undefined : source === undefined ? (
            <EmptyState icon="search" title={words.gone.title} description={words.gone.body} />
          ) : (
            <Reader key={source.id} source={source} query={query.trim()} />
          )
        }
        emptyState={{ icon: 'document', title: words.pick.title, description: words.pick.body }}
        backLabel={words.back}
        onBack={() => navigate(paths.library(projectId))}
      />
      <AddDialog projectId={projectId} open={adding} onClose={() => setAdding(false)} />
    </>
  )
}
