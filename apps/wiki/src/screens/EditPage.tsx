import { useEffect, useRef, useState, type ReactNode } from 'react'

import { RICH_TEXT_FORMAT, type RichTextDocument } from '@polymorph/engine/rich-text'

import {
  Alert,
  Avatar,
  Button,
  Card,
  Code,
  Collapsible,
  ConfirmDialog,
  Dialog,
  Diff,
  FormField,
  FormPage,
  Inline,
  Input,
  Kbd,
  List,
  RichTextInput,
  Select,
  Stack,
  Table,
  Tabs,
  Text,
  Textarea,
  TreeSelect,
  toast,
  type RichTextEntitySource,
} from '@polymorph/react-ui'

import type { Draft, Page, Source } from '../data/types'
import { asLines, plain, readingMinutes, slug, wordCount } from '../logic/body'
import { isLive, treeItems } from '../logic/tree'
import { lineChanges } from '../logic/versions'
import { Missing } from '../parts/Missing'
import { PageBody } from '../parts/PageBody'
import { goBack, navigate, paths, useParam } from '../router'
import { accountOf, isOpen, pageOf, threadsOf, useWiki, type WikiState } from '../state/store'
import { EDIT, SHELL } from '../words'

const EMPTY: RichTextDocument = { format: RICH_TEXT_FORMAT, blocks: [] }

interface Writing {
  title: string
  body: RichTextDocument
  sources: Source[]
}

/** The people and the page's sources, as the editor's `@` and `^` lists. */
function entitySources(state: WikiState, sources: Source[]): RichTextEntitySource[] {
  return [
    {
      kind: 'person',
      trigger: '@',
      label: EDIT.people,
      options: state.people.map((person) => ({
        id: person.id,
        label: person.name,
        description: person.role,
        leading: <Avatar name={person.name} size="sm" />,
      })),
    },
    {
      kind: 'cite',
      trigger: '^',
      label: EDIT.cite,
      options: sources.map((source) => ({
        id: source.id,
        label: source.title,
        description: source.origin,
        icon: 'cite',
      })),
    },
  ]
}

function SourceDialog({
  onAdd,
  onClose,
}: {
  onAdd: (source: Omit<Source, 'id'>) => void
  onClose: () => void
}) {
  const words = EDIT.sources
  const [title, setTitle] = useState('')
  const [origin, setOrigin] = useState('')
  const [snippet, setSnippet] = useState('')
  const ready = title.trim() !== '' && origin.trim() !== ''
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={words.dialogTitle}
      description={words.dialogDescription}
      closeLabel={words.cancel}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={words.cancel} onClick={onClose} />
          <Button
            label={words.save}
            disabled={!ready}
            onClick={() =>
              onAdd({ title: title.trim(), origin: origin.trim(), snippet: snippet.trim() })
            }
          />
        </>
      }
    >
      <Stack gap={4}>
        <FormField label={words.name} required>
          <Input value={title} onChange={setTitle} autoFocus />
        </FormField>
        <FormField label={words.origin} description={words.originHelp} required>
          <Input value={origin} onChange={setOrigin} />
        </FormField>
        <FormField label={words.snippet}>
          <Textarea value={snippet} onChange={setSnippet} rows={3} />
        </FormField>
      </Stack>
    </Dialog>
  )
}

/** What the toolbar does not show: the typed forms and the keys. */
function FormattingHelp() {
  const words = EDIT.help
  return (
    <Collapsible label={words.label}>
      <Stack gap={4}>
        <Text size="sm" tone="secondary">
          {words.intro}
        </Text>
        <Table caption={words.caption}>
          <Table.Head>
            <Table.Row>
              <Table.Header>{words.want}</Table.Header>
              <Table.Header>{words.type}</Table.Header>
            </Table.Row>
          </Table.Head>
          <Table.Body>
            {words.rows.map(([want, type]) => (
              <Table.Row key={want}>
                <Table.Cell>{want}</Table.Cell>
                <Table.Cell>
                  <Code>{type}</Code>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
        <Table caption={words.keysCaption}>
          <Table.Head>
            <Table.Row>
              <Table.Header>{words.action}</Table.Header>
              <Table.Header>{words.key}</Table.Header>
            </Table.Row>
          </Table.Head>
          <Table.Body>
            {words.keys.map(([action, keys]) => (
              <Table.Row key={action}>
                <Table.Cell>{action}</Table.Cell>
                <Table.Cell>
                  <Kbd>{keys}</Kbd>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      </Stack>
    </Collapsible>
  )
}

interface EditorProps {
  /** The key the draft is kept under: the page's id, or `new`. */
  draftKey: string
  /** What the editor opens with. */
  start: Writing
  /** The page being edited. Absent for a page that does not exist yet. */
  published?: Page
  heading: string
  description: string
  /** Fields above the title: where a new page goes. */
  placing?: ReactNode
  /** What a draft of a new page also keeps. */
  place?: Pick<Draft, 'spaceId' | 'parentId'>
  backTo: string
  onPublish: (writing: Writing, note: string) => void
}

/**
 * The page being written: its title, its words in a formatted editor with a preview, and what it
 * cites. The draft is kept a moment after each change and belongs to the person writing.
 */
function Editor({
  draftKey,
  start,
  published,
  heading,
  description,
  placing,
  place,
  backTo,
  onPublish,
}: EditorProps) {
  const { state, dispatch, now, pace } = useWiki()
  const account = accountOf(state)
  const [title, setTitle] = useState(start.title)
  const [body, setBody] = useState(start.body)
  const [sources, setSources] = useState(start.sources)
  const [tab, setTab] = useState('write')
  const [saving, setSaving] = useState(false)
  const [tried, setTried] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [note, setNote] = useState('')
  const [noteTried, setNoteTried] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const [adding, setAdding] = useState(false)
  const timer = useRef(0)
  const latest = useRef<Draft | null>(null)
  const draft = account.drafts[draftKey]

  const keep = (next: Partial<Writing>) => {
    const writing = { title, body, sources, ...next }
    latest.current = { ...writing, ...place, savedAt: now() }
    setSaving(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      if (latest.current !== null)
        dispatch({ type: 'saveDraft', key: draftKey, draft: latest.current })
      latest.current = null
      setSaving(false)
    }, pace.draftMs)
  }

  // A draft that was still waiting when the person left is kept on the way out.
  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      if (latest.current !== null)
        dispatch({ type: 'saveDraft', key: draftKey, draft: latest.current })
    },
    [dispatch, draftKey],
  )

  const before = published === undefined ? '' : asLines(published.title, published.body)
  const after = asLines(title, body)
  const changes = lineChanges(before, after)
  const same =
    published !== undefined &&
    before === after &&
    JSON.stringify(published.sources) === JSON.stringify(sources)
  const titleMissing = title.trim() === ''
  const bodyMissing = plain(body) === ''
  const open = published === undefined ? [] : threadsOf(state, published.id).filter(isOpen)

  const forget = () => {
    window.clearTimeout(timer.current)
    latest.current = null
  }

  const submit = () => {
    setTried(true)
    if (titleMissing || bodyMissing) return
    if (published === undefined) {
      forget()
      onPublish({ title: title.trim(), body, sources }, '')
      return
    }
    setPublishing(true)
  }

  const publish = () => {
    setNoteTried(true)
    if (note.trim() === '') return
    forget()
    onPublish({ title: title.trim(), body, sources }, note.trim())
  }

  const status = saving
    ? EDIT.status.saving
    : draft === undefined
      ? EDIT.status.clean
      : EDIT.status.saved

  return (
    <>
      <FormPage
        title={heading}
        description={description}
        onBack={() => goBack(backTo)}
        backLabel={EDIT.back}
        onSubmit={submit}
        leadingAction={
          draft === undefined && !saving ? undefined : (
            <Button
              variant="ghost"
              tone="danger"
              label={EDIT.actions.discard}
              onClick={() => setDiscarding(true)}
            />
          )
        }
        actions={
          <>
            <Button
              variant="ghost"
              tone="neutral"
              label={EDIT.actions.cancel}
              onClick={() => goBack(backTo)}
            />
            <Button
              type="submit"
              label={published === undefined ? EDIT.actions.publishNew : EDIT.actions.publish}
              disabled={same}
            />
          </>
        }
      >
        <Stack gap={6}>
          {placing}
          <FormField
            label={EDIT.fields.title}
            required
            {...(tried && titleMissing ? { error: EDIT.fields.titleMissing } : {})}
          >
            <Input
              value={title}
              placeholder={EDIT.fields.titlePlaceholder}
              maxLength={120}
              onChange={(next) => {
                setTitle(next)
                keep({ title: next })
              }}
            />
          </FormField>
          <Stack gap={3}>
            <Tabs
              value={tab}
              onChange={setTab}
              keepMounted
              tabs={[
                { value: 'write', label: EDIT.tabs.write, icon: 'edit' },
                { value: 'preview', label: EDIT.tabs.preview, icon: 'visible' },
              ]}
            >
              <Tabs.Content value="write">
                <Stack gap={2}>
                  <RichTextInput
                    aria-label={EDIT.fields.body}
                    defaultValue={start.body}
                    placeholder={EDIT.fields.bodyPlaceholder}
                    entities={entitySources(state, sources)}
                    annotations={open.map((thread) => thread.id)}
                    toolbarPlacement={account.preferences.toolbar}
                    minRows={12}
                    maxRows={24}
                    invalid={tried && bodyMissing}
                    onChange={(next) => {
                      setBody(next)
                      keep({ body: next })
                    }}
                    onSubmit={submit}
                  />
                  {tried && bodyMissing ? (
                    <Alert tone="danger">{EDIT.fields.bodyMissing}</Alert>
                  ) : null}
                </Stack>
              </Tabs.Content>
              <Tabs.Content value="preview">
                {bodyMissing ? (
                  <Text tone="secondary">{EDIT.previewEmpty}</Text>
                ) : (
                  <PageBody body={body} sources={sources} size={account.preferences.textSize} />
                )}
              </Tabs.Content>
            </Tabs>
            <Inline gap={3} justify="between" wrap>
              <Text size="sm" tone="secondary">
                {EDIT.status.words(wordCount(body), readingMinutes(body))}
              </Text>
              <Text size="sm" tone="secondary">
                {status}
              </Text>
            </Inline>
          </Stack>
          <FormattingHelp />
          <Card title={EDIT.sources.title}>
            <Stack gap={3}>
              <Text size="sm" tone="secondary">
                {sources.length === 0 ? EDIT.sources.none : EDIT.sources.note}
              </Text>
              {sources.length === 0 ? null : (
                <List label={EDIT.sources.listLabel}>
                  {sources.map((source, index) => (
                    <List.Item
                      key={source.id}
                      title={`${index + 1}. ${source.title}`}
                      description={source.origin}
                      trailing={
                        <Button
                          variant="ghost"
                          tone="neutral"
                          size="sm"
                          iconOnly
                          icon="remove"
                          label={EDIT.sources.remove(source.title)}
                          onClick={() => {
                            const next = sources.filter((held) => held.id !== source.id)
                            setSources(next)
                            keep({ sources: next })
                          }}
                        />
                      }
                    />
                  ))}
                </List>
              )}
              <Inline>
                <Button
                  variant="outline"
                  tone="neutral"
                  icon="add"
                  label={EDIT.sources.add}
                  onClick={() => setAdding(true)}
                />
              </Inline>
            </Stack>
          </Card>
        </Stack>
      </FormPage>
      {adding ? (
        <SourceDialog
          onClose={() => setAdding(false)}
          onAdd={(source) => {
            const taken = new Set(sources.map((held) => held.id))
            let number = sources.length + 1
            while (taken.has(`s-${number}`)) number += 1
            const next = [...sources, { id: `s-${number}`, ...source }]
            setSources(next)
            keep({ sources: next })
            setAdding(false)
            toast.success(EDIT.toasts.sourceAdded, { durationMs: 4000 })
          }}
        />
      ) : null}
      <Dialog
        open={publishing}
        onOpenChange={setPublishing}
        title={EDIT.publish.title}
        description={EDIT.publish.description}
        closeLabel={EDIT.publish.cancel}
        size="lg"
        footer={
          <>
            <Button
              variant="ghost"
              tone="neutral"
              label={EDIT.publish.cancel}
              onClick={() => setPublishing(false)}
            />
            <Button label={EDIT.publish.confirm} onClick={publish} />
          </>
        }
      >
        <Stack gap={4}>
          <FormField
            label={EDIT.publish.note}
            required
            {...(noteTried && note.trim() === '' ? { error: EDIT.publish.noteMissing } : {})}
          >
            <Input
              value={note}
              onChange={setNote}
              placeholder={EDIT.publish.notePlaceholder}
              maxLength={140}
              autoFocus
            />
          </FormField>
          <Text size="sm" tone="secondary">
            {EDIT.publish.summary(changes.added, changes.removed)}
          </Text>
          {before === after ? null : (
            <Collapsible label={EDIT.publish.changes}>
              <Diff
                display="lines"
                before={before}
                after={after}
                context={1}
                label={EDIT.publish.changes}
              />
            </Collapsible>
          )}
        </Stack>
      </Dialog>
      <ConfirmDialog
        open={discarding}
        onOpenChange={setDiscarding}
        tone="danger"
        title={EDIT.discard.title}
        description={published === undefined ? EDIT.discard.bodyNew : EDIT.discard.body}
        confirmLabel={EDIT.discard.confirm}
        cancelLabel={EDIT.discard.cancel}
        onConfirm={() => {
          forget()
          dispatch({ type: 'discardDraft', key: draftKey })
          toast({ title: EDIT.toasts.discarded, durationMs: 3000 })
          navigate(backTo, { replace: true })
        }}
      />
    </>
  )
}

/** A new version of a page, written from the published one or from the person's draft of it. */
export function EditPage({ pageId }: { pageId: string }) {
  const { state, dispatch, now } = useWiki()
  const page = pageOf(state, pageId)
  // What the editor opens with is read once, so keeping the draft does not start the editor again.
  const [start] = useState<Writing | null>(() => {
    if (page === undefined) return null
    const draft = accountOf(state).drafts[page.id]
    return draft ?? { title: page.title, body: page.body, sources: page.sources }
  })

  if (page === undefined || start === null) {
    return (
      <Missing
        title={SHELL.missingPage.title}
        body={SHELL.missingPage.body}
        href={paths.home}
        action={SHELL.missingPage.action}
      />
    )
  }
  if (!isLive(page)) {
    return (
      <Missing
        title={EDIT.archived.title}
        body={EDIT.archived.body}
        href={paths.page(page.id)}
        action={EDIT.archived.action}
      />
    )
  }

  return (
    <Editor
      draftKey={page.id}
      start={start}
      published={page}
      heading={EDIT.editTitle(page.title)}
      description={EDIT.editDescription}
      backTo={paths.page(page.id)}
      onPublish={(writing, note) => {
        dispatch({ type: 'publish', pageId: page.id, ...writing, note, at: now() })
        toast.success(EDIT.toasts.published(writing.title), { durationMs: 4000 })
        navigate(paths.page(page.id), { replace: true })
      }}
    />
  )
}

/** A page that does not exist yet: where it goes, what it starts from, and its words. */
export function NewPage() {
  const { state, dispatch, now } = useWiki()
  const account = accountOf(state)
  const asked = {
    space: useParam('space'),
    parent: useParam('parent'),
    template: useParam('template'),
  }
  const [draft] = useState(() => account.drafts.new)
  const known = (id: string | null | undefined) =>
    id !== null && id !== undefined && state.spaces.some((space) => space.id === id)
      ? id
      : undefined
  const [spaceId, setSpaceId] = useState(
    () =>
      known(asked.space) ??
      known(draft?.spaceId) ??
      known(account.preferences.homeSpace) ??
      state.spaces[0]?.id ??
      '',
  )
  const [parentId, setParentId] = useState<string | null>(() => {
    const wanted = asked.parent ?? draft?.parentId ?? null
    const parent = wanted === null ? undefined : pageOf(state, wanted)
    return parent !== undefined && isLive(parent) && parent.spaceId === spaceId ? parent.id : null
  })
  const [templateId, setTemplateId] = useState<string | null>(() =>
    state.templates.some((template) => template.id === asked.template) ? asked.template : null,
  )
  const template = state.templates.find((held) => held.id === templateId)
  // A draft is what the person wrote. A template asked for by the address starts a page over it.
  const start: Writing =
    template !== undefined
      ? { title: template.title, body: template.body, sources: [] }
      : templateId === null && draft !== undefined && asked.template === null
        ? { title: draft.title, body: draft.body, sources: draft.sources }
        : { title: '', body: EMPTY, sources: [] }

  const placing = (
    <Stack gap={4}>
      <Inline gap={4} wrap align="start">
        <FormField label={EDIT.fields.space}>
          <Select
            options={state.spaces.map((space) => ({ value: space.id, label: space.name }))}
            value={spaceId}
            onChange={(next) => {
              if (next === null) return
              setSpaceId(next)
              setParentId(null)
            }}
          />
        </FormField>
        <FormField label={EDIT.fields.template}>
          <Select
            options={state.templates.map((held) => ({
              value: held.id,
              label: held.name,
              description: held.summary,
            }))}
            value={templateId}
            emptyOption={EDIT.fields.blank}
            placeholder={EDIT.fields.blank}
            onChange={setTemplateId}
          />
        </FormField>
      </Inline>
      <FormField label={EDIT.fields.parent} description={EDIT.fields.parentHelp}>
        <TreeSelect
          label={EDIT.fields.parent}
          items={treeItems(state.pages, spaceId)}
          value={parentId}
          emptyOption={EDIT.fields.top}
          placeholder={EDIT.fields.top}
          onChange={setParentId}
        />
      </FormField>
    </Stack>
  )

  return (
    <Editor
      key={templateId ?? 'blank'}
      draftKey="new"
      start={start}
      heading={EDIT.newTitle}
      description={EDIT.newDescription}
      placing={placing}
      place={{ spaceId, parentId }}
      backTo={paths.space(spaceId)}
      onPublish={(writing) => {
        const taken = new Set(state.pages.map((page) => page.id))
        const base = slug(writing.title)
        let id = base
        for (let number = 2; taken.has(id); number += 1) id = `${base}-${number}`
        dispatch({ type: 'create', id, spaceId, parentId, ...writing, at: now() })
        toast.success(EDIT.toasts.created(writing.title), { durationMs: 4000 })
        navigate(paths.page(id), { replace: true })
      }}
    />
  )
}
