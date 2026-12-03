import { useState } from 'react'

import {
  ArtifactPane,
  Alert,
  Button,
  ConfirmDialog,
  CopyButton,
  EmptyState,
  FormField,
  Inline,
  Menu,
  Popover,
  Stack,
  Text,
  Textarea,
  toast,
  type ArtifactView,
} from '@polymorph/react-ui'

import type { Artifact, ArtifactKind } from '../data/types'
import { fileName, saveText } from '../logic/export'
import { navigate, paths } from '../router'
import { artifactOf, useApp } from '../state/store'
import { ARTIFACT, CHAT } from '../words'
import { useActs } from './acts'
import {
  ChartView,
  CodeView,
  CompareView,
  DataView,
  DocumentEdit,
  DocumentView,
  LiveScreen,
  SpecView,
  TableView,
} from './ArtifactViews'
import { NameDialog } from './NameDialog'

const PANE_KIND: Record<ArtifactKind, 'code' | 'document' | 'data' | 'preview'> = {
  document: 'document',
  code: 'code',
  table: 'data',
  chart: 'data',
  screen: 'preview',
}

export interface ArtifactPanelProps {
  artifactId: string
  /** Given in the pane beside a conversation. On the artifact's own page there is nothing to close. */
  onClose?: () => void
  /** Sends a request to the assistant about this artifact. `change` asks for a new version. */
  onAsk: (text: string, change: boolean) => void
  /** Whether the pane offers the way to the artifact's own page. */
  linkToPage?: boolean
  /** The version being read, when the page holds it. Null follows the newest. */
  version?: number | null
  onVersion?: (number: number | null) => void
}

interface AskProps {
  artifact: Artifact
  disabled: boolean
  onAsk: (text: string) => void
}

/** The field that asks for a change, behind one control in the pane's header. */
function Ask({ artifact, disabled, onAsk }: AskProps) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const send = (words: string) => {
    if (words.trim() === '') return
    onAsk(words.trim())
    setText('')
    setOpen(false)
  }
  return (
    <Popover
      label={ARTIFACT.ask.title}
      align="end"
      presentation="sheet"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          iconOnly
          icon="edit"
          label={ARTIFACT.actions.ask}
          disabled={disabled}
        />
      }
    >
      <Stack gap={3}>
        <FormField label={ARTIFACT.ask.label} description={ARTIFACT.ask.help}>
          <Textarea value={text} onChange={setText} rows={2} autoFocus />
        </FormField>
        <Stack gap={1}>
          <Text size="sm" tone="secondary">
            {ARTIFACT.ask.suggestions}
          </Text>
          <Inline gap={2} wrap>
            {CHAT.followUps[artifact.kind].map((prompt) => (
              <Button
                key={prompt}
                variant="outline"
                tone="neutral"
                size="sm"
                label={prompt}
                onClick={() => send(prompt)}
              />
            ))}
          </Inline>
        </Stack>
        <Inline justify="end">
          <Button
            size="sm"
            icon="send"
            label={ARTIFACT.ask.send}
            disabled={text.trim() === ''}
            onClick={() => send(text)}
          />
        </Inline>
      </Stack>
    </Popover>
  )
}

/**
 * One artifact, as the pane beside a conversation and as its own page draw it: its versions, its
 * views, and the acts on it. The version being read follows the newest until the person picks one.
 */
export function ArtifactPanel({
  artifactId,
  onClose,
  onAsk,
  linkToPage = true,
  version: held,
  onVersion,
}: ArtifactPanelProps) {
  const { state, dispatch, now } = useApp()
  const acts = useActs()
  const artifact = artifactOf(state, artifactId)
  const [own, setOwn] = useState<number | null>(null)
  const picked = held === undefined ? own : held
  const setPicked = onVersion ?? setOwn
  const [view, setView] = useState<string | undefined>(undefined)
  const [renaming, setRenaming] = useState(false)
  const [removing, setRemoving] = useState(false)

  if (artifact === undefined) {
    return (
      <ArtifactPane title={ARTIFACT.gone.title} onClose={onClose} closeLabel={ARTIFACT.close}>
        <EmptyState
          icon="artifact"
          title={ARTIFACT.gone.title}
          description={ARTIFACT.gone.description}
        />
      </ArtifactPane>
    )
  }

  const last = artifact.versions[artifact.versions.length - 1]
  // A version that is arriving is the one drawn, whatever was picked before it began.
  const writing = last?.streaming === true
  const version =
    (writing ? last : artifact.versions.find(({ number }) => number === picked)) ?? last
  if (version === undefined || last === undefined) return null
  const index = artifact.versions.indexOf(version)
  const props = { artifact, version }
  const answers = (text: string) => onAsk(text, false)

  const compare: ArtifactView = {
    id: 'compare',
    label: ARTIFACT.views.compare,
    content: <CompareView artifact={artifact} current={version.number} />,
  }
  const partial = version.partial === true ? <Alert tone="warning">{ARTIFACT.partial}</Alert> : null
  const withNote = (content: React.ReactNode) =>
    partial === null ? (
      content
    ) : (
      <Stack gap={3}>
        {partial}
        {content}
      </Stack>
    )
  const views: ArtifactView[] =
    artifact.kind === 'document'
      ? [
          {
            id: 'read',
            label: ARTIFACT.views.read,
            content: withNote(<DocumentView {...props} />),
          },
          {
            id: 'edit',
            label: ARTIFACT.views.edit,
            content: (
              <DocumentEdit
                {...props}
                onSaved={() => {
                  setPicked(null)
                  setView('read')
                }}
              />
            ),
          },
          compare,
        ]
      : artifact.kind === 'code'
        ? [
            { id: 'code', label: ARTIFACT.views.code, content: withNote(<CodeView {...props} />) },
            compare,
          ]
        : artifact.kind === 'table'
          ? [
              {
                id: 'table',
                label: ARTIFACT.views.table,
                content: withNote(<TableView {...props} />),
              },
              { id: 'data', label: ARTIFACT.views.data, content: <DataView {...props} /> },
              compare,
            ]
          : artifact.kind === 'chart'
            ? [
                {
                  id: 'chart',
                  label: ARTIFACT.views.chart,
                  content: withNote(<ChartView {...props} />),
                },
                { id: 'table', label: ARTIFACT.views.table, content: <TableView {...props} /> },
                compare,
              ]
            : [
                {
                  id: 'screen',
                  label: ARTIFACT.views.screen,
                  content: withNote(<LiveScreen {...props} onAnswers={answers} />),
                },
                { id: 'spec', label: ARTIFACT.views.spec, content: <SpecView {...props} /> },
                compare,
              ]

  // While a version arrives, the first view is the one that shows it arriving.
  const shown = writing ? views[0]?.id : view

  return (
    <>
      <ArtifactPane
        title={artifact.title}
        kind={PANE_KIND[artifact.kind]}
        meta={ARTIFACT.meta(version.number, artifact.versions.length, version.note)}
        streaming={writing}
        streamingLabel={ARTIFACT.writing(artifact.title)}
        onClose={onClose}
        closeLabel={ARTIFACT.close}
        viewsLabel={ARTIFACT.views.label}
        views={views}
        view={shown}
        onViewChange={setView}
        actions={
          <>
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              iconOnly
              icon="previous"
              label={ARTIFACT.actions.previous}
              disabled={writing || index <= 0}
              onClick={() => setPicked(artifact.versions[index - 1]?.number ?? null)}
            />
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              iconOnly
              icon="next"
              label={ARTIFACT.actions.next}
              disabled={writing || index >= artifact.versions.length - 1}
              onClick={() => setPicked(artifact.versions[index + 1]?.number ?? null)}
            />
            <Ask artifact={artifact} disabled={writing} onAsk={(text) => onAsk(text, true)} />
            <CopyButton
              size="sm"
              value={version.text}
              label={ARTIFACT.actions.copy}
              copiedLabel={ARTIFACT.actions.copied}
              disabled={writing}
            />
            <Menu
              align="end"
              trigger={
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  icon="overflow"
                  label={ARTIFACT.actions.more}
                />
              }
              items={[
                {
                  label: ARTIFACT.actions.export,
                  icon: 'download',
                  disabled: writing,
                  onSelect: () => {
                    const name = fileName(artifact, version)
                    saveText(name, version.text)
                    toast.success(ARTIFACT.actions.exported(name), { durationMs: 4000 })
                  },
                },
                linkToPage
                  ? {
                      label: ARTIFACT.actions.page,
                      icon: 'open-external' as const,
                      onSelect: () => navigate(paths.artifact(artifact.id)),
                    }
                  : {
                      label: ARTIFACT.actions.conversation,
                      icon: 'comment' as const,
                      onSelect: () =>
                        navigate(
                          paths.chat(artifact.projectId, artifact.conversationId, artifact.id),
                        ),
                    },
                // An earlier version comes back as a new one, so nothing after it is lost.
                ...(version.number === last?.number || writing
                  ? []
                  : [
                      {
                        label: ARTIFACT.actions.restore(version.number),
                        icon: 'undo' as const,
                        onSelect: () => {
                          dispatch({
                            type: 'saveVersion',
                            artifactId: artifact.id,
                            text: version.text,
                            meta: version.meta,
                            note: ARTIFACT.actions.restoredNote(version.number),
                            at: now(),
                          })
                          setPicked(null)
                          toast.success(
                            ARTIFACT.actions.restored(version.number, (last?.number ?? 0) + 1),
                            { durationMs: 4000 },
                          )
                        },
                      },
                    ]),
                { label: ARTIFACT.actions.rename, icon: 'edit', onSelect: () => setRenaming(true) },
                { kind: 'separator' },
                {
                  label: ARTIFACT.actions.remove,
                  icon: 'delete',
                  tone: 'danger',
                  onSelect: () => setRemoving(true),
                },
              ]}
            />
          </>
        }
      />
      <NameDialog
        open={renaming}
        onClose={() => setRenaming(false)}
        value={artifact.title}
        words={ARTIFACT.rename}
        onSave={(title) => {
          dispatch({ type: 'renameArtifact', id: artifact.id, title })
          toast.success(ARTIFACT.toasts.renamed, { durationMs: 3000 })
        }}
      />
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        tone="danger"
        title={ARTIFACT.confirmDelete.title(artifact.title)}
        description={ARTIFACT.confirmDelete.body}
        confirmLabel={ARTIFACT.confirmDelete.confirm}
        cancelLabel={ARTIFACT.confirmDelete.cancel}
        onConfirm={() => {
          setRemoving(false)
          acts.removeArtifact(artifact)
          onClose?.()
        }}
      />
    </>
  )
}
