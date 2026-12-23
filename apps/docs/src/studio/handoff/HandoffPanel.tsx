import type { Project, Screen } from '@polymorph/project'
import {
  Alert,
  Button,
  CodeBlock,
  Collapsible,
  ConfirmDialog,
  DescriptionList,
  Dialog,
  FormField,
  Heading,
  Inline,
  List,
  Markdown,
  Select,
  SplitButton,
  Stack,
  Tabs,
  Text,
} from '@polymorph/react-ui'
import { useDeferredValue, useEffect, useMemo, useState } from 'react'

import { REGISTRY } from '../../registry'
import { closeComments, openComments } from '../comments/view'
import type { StudioEngine } from '../engine/client'
import { fileName } from '../pictures/order'
import { screenTitle } from '../screen/names'
import type { StudioSlotProps } from '../shell/slots'
import { downloadFile } from '../storage/file'
import { zip } from '../export/zip'
import { emitFor, refusalTitle, type Emission } from './emit'
import { handoffEngine } from './engine'
import { handoffFiles, zipEntries, type HandoffFile } from './files'
import { filesThere, pickHandoffFolder, writeHandoff } from './folder'
import { guideName, guideStylesheet, systemGuide } from './guide'
import { guideHtml, guideMarkdown } from './guide-text'
import { healthCount, healthReport, viewFor, type HealthTarget } from './health'
import {
  androidThemeName,
  androidThemePath,
  cssPath,
  iosThemePath,
  palettePath,
  pairingsOf,
  SAVED_FOLDER,
  systemPath,
  zipFolder,
} from './paths'
import { promptFor } from './prompt'
import { handedOff } from './subject'
import { fileName as codeFile, isTarget, TARGETS, targetInfo, type HandoffTarget } from './targets'
import {
  chooseTarget,
  closeHandoff,
  showHandoffScreen,
  showHandoffTab,
  useHandoffView,
  type HandoffTab,
} from './view'

/**
 * The Handoff panel: what a developer needs from a design, at the end edge as Figma's Dev Mode
 * shows it. It has three tabs.
 *
 * - Code: each screen handed off in the framework the developer picks, with the system it wears
 *   and how each platform installs it, every state's data, and four ways out: copy, download (the
 *   file, the framework's files or everything, as a ZIP), save into a folder, and a prompt for
 *   the developer's coding agent.
 * - Health: what a developer would trip over, each line showing its place.
 * - Guide: the system guide, previewed and downloaded as HTML or Markdown.
 *
 * The screens are those of the frames selected on the canvas, or the screen on show. The code is
 * written by the project's emitters in a worker, which loads them the first time the panel shows
 * code.
 */

export interface HandoffPanelProps extends StudioSlotProps {
  /** The frames handed off, by id; the canvas's selection when absent. */
  frames?: readonly string[]
  /** Saves a file the person downloads; the browser's download when absent. */
  download?: (name: string, file: Blob) => void
  /** The engine the code is written in; one the page shares when absent. */
  engine?: StudioEngine
  /** Asks for the folder a handoff is saved into; the browser's folder picker when absent. */
  pickFolder?: () => Promise<FileSystemDirectoryHandle | null>
  /** The folder the picker starts in, such as the one the project is kept in. */
  startIn?: FileSystemDirectoryHandle | null
}

const TYPES = { zip: 'application/zip', md: 'text/markdown', html: 'text/html' } as const

/** What the first emission for a target loads, in a person's words. */
function loadWords(target: HandoffTarget): string {
  if (target === 'angular') return 'First time only: downloads up to 1.6 MB.'
  if (target === 'ios' || target === 'android') {
    return 'First time only: downloads up to 1.7 MB.'
  }
  return 'First time only: downloads about 630 kB.'
}

/** The framework choices, by where the code runs. */
const TARGET_OPTIONS = [
  {
    label: 'Web',
    options: TARGETS.filter((target) => target.group === 'web').map((target) => ({
      value: target.id,
      label: target.label,
      ...(target.description === undefined ? {} : { description: target.description }),
    })),
  },
  {
    label: 'Phones',
    options: TARGETS.filter((target) => target.group === 'phones').map((target) => ({
      value: target.id,
      label: target.label,
      ...(target.description === undefined ? {} : { description: target.description }),
    })),
  },
]

/** Each screen's emission for one target, kept with what it was asked for. */
interface Emitted {
  target: HandoffTarget
  emissions: ReadonlyMap<string, Emission>
}

/** Every screen's emission for every target, for the handoff with everything. */
async function emitAll(
  engine: StudioEngine,
  project: Project,
  screens: readonly Screen[],
): Promise<Partial<Record<HandoffTarget, ReadonlyMap<string, Emission>>>> {
  const pairs = await Promise.all(
    TARGETS.map(async (target) => {
      const done = await Promise.all(
        screens.map(
          async (screen) =>
            [screen.id, await emitFor(engine, project, screen, target.id, REGISTRY)] as const,
        ),
      )
      return [target.id, new Map(done)] as const
    }),
  )
  return Object.fromEntries(pairs)
}

export function HandoffPanel(props: HandoffPanelProps) {
  const { project, view, frames } = props
  const handoff = useHandoffView()
  // The view changes with each move of the pointer, so the screens are kept by their ids, and
  // their code is asked for again only when the screens or the project change.
  const ids = handedOff(project, view, frames)
    .map((screen) => screen.id)
    .join(' ')
  const screens = useMemo(
    () =>
      ids
        .split(' ')
        .flatMap((id) => (project.screens[id] === undefined ? [] : [project.screens[id]])),
    [project, ids],
  )
  const later = useDeferredValue(project)
  const health = useMemo(() => healthReport(later, REGISTRY), [later])
  const count = healthCount(health)

  const tabs = [
    { value: 'code', label: 'Code' },
    { value: 'health', label: 'Checks', ...(count === 0 ? {} : { count }) },
    { value: 'guide', label: 'Guide' },
  ]
  return (
    <Tabs tabs={tabs} value={handoff.tab} onChange={(value) => showHandoffTab(value as HandoffTab)}>
      <Tabs.Content value="code">
        <CodeView {...props} screens={screens} />
      </Tabs.Content>
      <Tabs.Content value="health">
        <HealthView {...props} sections={health} />
      </Tabs.Content>
      <Tabs.Content value="guide">
        <GuideView {...props} />
      </Tabs.Content>
    </Tabs>
  )
}

/* -------------------------------------------------------------------------- */
/* Code                                                                       */
/* -------------------------------------------------------------------------- */

function CodeView(props: HandoffPanelProps & { screens: Screen[] }) {
  const { project, screens } = props
  const handoff = useHandoffView()
  const target = handoff.target
  const engine = useMemo(() => props.engine ?? handoffEngine(), [props.engine])
  const download = props.download ?? downloadFile
  const screen = screens.find((each) => each.id === handoff.screen) ?? screens[0]

  const [emitted, setEmitted] = useState<Emitted | null>(null)
  useEffect(() => {
    let live = true
    void Promise.all(
      screens.map(
        async (each) => [each.id, await emitFor(engine, project, each, target, REGISTRY)] as const,
      ),
    ).then((done) => {
      if (live) setEmitted({ target, emissions: new Map(done) })
    })
    return () => {
      live = false
    }
  }, [engine, project, screens, target])

  const [busy, setBusy] = useState(false)
  const [savedTo, setSavedTo] = useState<string | null>(null)
  const [note, setNote] = useState<{
    tone: 'success' | 'danger'
    title: string
    text: string
  } | null>(null)
  const [replacing, setReplacing] = useState<{
    folder: FileSystemDirectoryHandle
    files: HandoffFile[]
    there: string[]
  } | null>(null)

  if (screen === undefined) {
    return (
      <Text size="sm" tone="secondary">
        Add a screen to see its code here.
      </Text>
    )
  }

  const current = emitted?.target === target ? emitted.emissions : null
  const emission = current?.get(screen.id)
  const folder = savedTo ?? zipFolder(project)
  const info = targetInfo(target)
  const prompt =
    current === null
      ? null
      : promptFor({
          project,
          screens,
          target,
          folder,
          version: REGISTRY.version,
          emissions: current,
        })

  /** The handoff of one target, under a folder of this name. */
  const bundle = (under: string) => {
    if (current === null) return null
    return handoffFiles({
      project,
      screens,
      code: { [target]: current },
      registry: REGISTRY,
      version: REGISTRY.version,
      folder: under,
    })
  }

  function downloadZip(files: HandoffFile[], under: string, name: string) {
    download(name, new Blob([zip(zipEntries(files, under))], { type: TYPES.zip }))
  }

  function downloadTarget() {
    const under = zipFolder(project)
    const made = bundle(under)
    if (made === null) return
    if (!made.ok) {
      setNote({ tone: 'danger', title: 'Couldn’t download', text: made.reason })
      return
    }
    downloadZip(made.files, under, `${under}-${info.folder}.zip`)
  }

  async function downloadEverything() {
    setBusy(true)
    try {
      const under = zipFolder(project)
      const made = handoffFiles({
        project,
        screens,
        code: await emitAll(engine, project, screens),
        registry: REGISTRY,
        version: REGISTRY.version,
        folder: under,
      })
      if (!made.ok) setNote({ tone: 'danger', title: 'Couldn’t download', text: made.reason })
      else downloadZip(made.files, under, `${under}.zip`)
    } finally {
      setBusy(false)
    }
  }

  function downloadShown() {
    if (screen === undefined || emission?.kind !== 'code') {
      downloadTarget()
      return
    }
    download(codeFile(target, screen.name), new Blob([emission.code], { type: 'text/plain' }))
  }

  async function write(chosen: FileSystemDirectoryHandle, files: HandoffFile[]) {
    try {
      await writeHandoff(chosen, files)
      setSavedTo(SAVED_FOLDER)
      setNote({
        tone: 'success',
        title: 'Saved',
        text: `${String(files.length)} files saved to ${SAVED_FOLDER}/ in “${chosen.name}”.`,
      })
    } catch (error) {
      setNote({
        tone: 'danger',
        title: 'Couldn’t save',
        text: `${error instanceof Error ? error.message : String(error)}`,
      })
    }
  }

  async function save() {
    setNote(null)
    const made = bundle(SAVED_FOLDER)
    if (made === null) return
    if (!made.ok) {
      setNote({ tone: 'danger', title: 'Couldn’t save', text: made.reason })
      return
    }
    const chosen = await (props.pickFolder ?? (() => pickHandoffFolder(props.startIn)))()
    if (chosen === null) return
    const there = await filesThere(chosen, made.files)
    if (there.length > 0) setReplacing({ folder: chosen, files: made.files, there })
    else await write(chosen, made.files)
  }

  const pickable =
    props.pickFolder !== undefined ||
    typeof (globalThis as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'

  return (
    <Stack gap={5}>
      {screens.length > 1 ? (
        <FormField label="Screen">
          <Select
            value={screen.id}
            options={screens.map((each) => ({ value: each.id, label: screenTitle(each.name) }))}
            onChange={(value) => showHandoffScreen(value)}
          />
        </FormField>
      ) : (
        <Heading level={3} size="md">
          {screenTitle(screen.name)}
        </Heading>
      )}

      <SystemSummary project={project} screen={screen} />

      <FormField label="Framework">
        <Select
          value={target}
          options={TARGET_OPTIONS}
          onChange={(value) => {
            if (isTarget(value)) chooseTarget(value)
          }}
        />
      </FormField>

      <CodeArea project={project} screen={screen} target={target} emission={emission} />

      <States screen={screen} />

      {note === null ? null : (
        <Alert
          tone={note.tone}
          title={note.title}
          onDismiss={() => setNote(null)}
          dismissLabel="Dismiss"
        >
          {note.text}
        </Alert>
      )}

      <Inline gap={2} wrap>
        <SplitButton
          variant="outline"
          tone="neutral"
          size="sm"
          icon="download"
          label="Download"
          menuLabel="More downloads"
          loading={busy}
          disabled={current === null}
          onClick={downloadShown}
          entries={[
            {
              label:
                emission?.kind === 'code'
                  ? `This file (${codeFile(target, screen.name)})`
                  : `${info.label} files (ZIP)`,
              onSelect: downloadShown,
            },
            ...(emission?.kind === 'code'
              ? [{ label: `${info.label} files (ZIP)`, onSelect: downloadTarget }]
              : []),
            {
              label: 'All frameworks (ZIP)',
              onSelect: () => void downloadEverything(),
            },
          ]}
        />
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          icon="folder"
          label="Save to folder…"
          disabled={current === null || !pickable}
          onClick={() => void save()}
        />
      </Inline>
      {pickable ? null : (
        <Text size="sm" tone="secondary">
          Your browser can’t save to a folder. Download instead.
        </Text>
      )}

      {prompt === null ? null : (
        <Stack gap={2}>
          <CodeBlock
            title="Agent prompt"
            copyable
            copyLabel="Copy prompt"
            copiedLabel="Prompt copied"
            wrap
            maxLines={10}
            language="markdown"
          >
            {prompt}
          </CodeBlock>
          <Text size="sm" tone="secondary">
            {'Give this to the developer’s coding agent, with the files.'}
          </Text>
        </Stack>
      )}

      <ConfirmDialog
        open={replacing !== null}
        onOpenChange={(open) => {
          if (!open) setReplacing(null)
        }}
        tone="accent"
        title={`Replace ${String(replacing?.there.length ?? 0)} files?`}
        description={`“${replacing?.folder.name ?? ''}” already has a handoff. Files with the same name will be replaced.`}
        confirmLabel="Replace"
        cancelLabel="Cancel"
        onConfirm={async () => {
          if (replacing !== null) await write(replacing.folder, replacing.files)
          setReplacing(null)
        }}
      />
    </Stack>
  )
}

/** The system a screen wears, and how each platform installs it. */
function SystemSummary({ project, screen }: { project: Project; screen: Screen }) {
  const [{ pairing }] = pairingsOf(project, [screen]) as [ReturnType<typeof pairingsOf>[number]]
  return (
    <Collapsible label="Setup for developers">
      <DescriptionList
        items={[
          {
            term: 'Web',
            detail: `Compile ${systemPath(pairing)} and ${palettePath(pairing)} with the Vite plugin. Without a build, link ${cssPath(pairing)}.`,
          },
          {
            term: 'iOS',
            detail: `Load ${iosThemePath(pairing)} with PMTheme(tokenDocument:), then apply .pmTheme(theme).`,
          },
          {
            term: 'Android',
            detail: `Compile ${androidThemePath(pairing)}, then wrap your content in ProvidePMTheme(${androidThemeName(pairing)}.theme).`,
          },
        ]}
      />
    </Collapsible>
  )
}

/** A screen's code for a target, why it has none, or that it is being written. */
function CodeArea({
  project,
  screen,
  target,
  emission,
}: {
  project: Project
  screen: Screen
  target: HandoffTarget
  emission: Emission | undefined
}) {
  if (emission === undefined) {
    return (
      <Stack gap={1}>
        <Text size="sm">Writing the code…</Text>
        <Text size="sm" tone="secondary">
          {loadWords(target)}
        </Text>
      </Stack>
    )
  }
  if (emission.kind === 'elements') {
    const [{ pairing }] = pairingsOf(project, [screen]) as [ReturnType<typeof pairingsOf>[number]]
    return (
      <Stack gap={3}>
        <Alert tone="info" title="No code for this one">
          Plain HTML pages are built from the design. Give the prompt below to the developer’s
          agent.
        </Alert>
        <CodeBlock title="Page head" language="markup" copyable copyLabel="Copy">
          {[
            `<html lang="en" data-system="${pairing.system}" data-palette="${pairing.palette}">`,
            '  <head>',
            '    <link rel="stylesheet" href="polymorph/polymorph-base.css" />',
            `    <link rel="stylesheet" href="${cssPath(pairing)}" />`,
            '    <script type="module" src="polymorph/polymorph.js"></script>',
            '  </head>',
          ].join('\n')}
        </CodeBlock>
      </Stack>
    )
  }
  if (emission.kind === 'refused') {
    return (
      <Alert tone="warning" title={refusalTitle(target)}>
        {`${emission.reasons.slice(0, 3).join(' ').replaceAll('`', '')} The prompt below asks an agent to build it instead.`}
      </Alert>
    )
  }
  return (
    <CodeBlock
      title={codeFile(target, screen.name)}
      language={targetInfo(target).language}
      copyable
      copyLabel="Copy code"
      copiedLabel="Code copied"
      maxLines={28}
    >
      {emission.code}
    </CodeBlock>
  )
}

/** Each state's data, which the web files also carry and the phones' models are filled from. */
function States({ screen }: { screen: Screen }) {
  const states = screen.states ?? []
  if (states.length === 0) return null
  return (
    <Collapsible label={`Data for each state (${String(states.length)})`}>
      <Stack gap={3}>
        {states.map((state) => (
          <CodeBlock
            key={state.id}
            title={state.name}
            language="json"
            copyable
            copyLabel={`Copy data for ${state.name}`}
            maxLines={12}
          >
            {JSON.stringify(state.data, null, 2)}
          </CodeBlock>
        ))}
      </Stack>
    </Collapsible>
  )
}

/* -------------------------------------------------------------------------- */
/* Health                                                                     */
/* -------------------------------------------------------------------------- */

function HealthView({
  project,
  view,
  setView,
  sections,
}: HandoffPanelProps & { sections: ReturnType<typeof healthReport> }) {
  function show(target: HealthTarget) {
    if (target.kind === 'thread') {
      // The Comments panel is drawn at the same edge, so the handoff makes way for it.
      closeHandoff()
      openComments({ thread: target.thread })
      return
    }
    closeComments()
    const change = viewFor(project, view, target)
    if (change !== null) setView(change)
  }

  return (
    <Stack gap={6}>
      {sections.map((section) => (
        <Stack key={section.id} gap={2}>
          <Heading level={3} size="md">
            {section.title}
          </Heading>
          <Text size="sm" tone="secondary">
            {section.lines.length === 0 ? section.empty : section.about}
          </Text>
          {section.lines.length === 0 ? null : (
            <List label={section.title}>
              {section.lines.map((line) => (
                <List.Item
                  key={line.key}
                  title={line.title}
                  {...(line.detail === undefined ? {} : { description: line.detail })}
                  {...(line.target.kind === 'none' ? {} : { onSelect: () => show(line.target) })}
                />
              ))}
            </List>
          )}
        </Stack>
      ))}
    </Stack>
  )
}

/* -------------------------------------------------------------------------- */
/* Guide                                                                      */
/* -------------------------------------------------------------------------- */

function GuideView({ project, download }: HandoffPanelProps) {
  const guide = useMemo(() => systemGuide(project, REGISTRY, REGISTRY.version), [project])
  const markdown = useMemo(() => guideMarkdown(guide), [guide])
  const [previewing, setPreviewing] = useState(false)
  const save = download ?? downloadFile
  const tokens = guide.tokens.reduce(
    (total, each) => total + each.families.reduce((sum, family) => sum + family.rows.length, 0),
    0,
  )
  const name = guideName(guide)
  const asHtml = () =>
    save(
      fileName(name, 'html'),
      new Blob([guideHtml(guide, guideStylesheet(project))], { type: TYPES.html }),
    )
  const asMarkdown = () => save(fileName(name, 'md'), new Blob([markdown], { type: TYPES.md }))

  return (
    <Stack gap={5}>
      <Text size="sm">
        One page with everything in your design system: colours, fonts, components and tokens.
      </Text>
      <DescriptionList
        orientation="horizontal"
        items={[
          { term: 'Systems', detail: String(guide.systems.length) },
          { term: 'Palettes', detail: String(guide.palettes.length) },
          {
            term: 'Tokens',
            detail: `${String(tokens)}`,
          },
          { term: 'Components used', detail: String(guide.members.length) },
          { term: 'One-offs', detail: String(guide.oneOffs.length) },
          { term: 'Screens', detail: String(guide.screens.length) },
        ]}
      />
      <Inline gap={2} wrap>
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          label="Preview"
          onClick={() => setPreviewing(true)}
        />
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          icon="download"
          label="Download HTML"
          onClick={asHtml}
        />
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          icon="download"
          label="Download Markdown"
          onClick={asMarkdown}
        />
      </Inline>
      <Dialog
        open={previewing}
        onOpenChange={setPreviewing}
        size="lg"
        title={`${guide.project}: system guide`}
        closeLabel="Close"
        // The body's first tab stop is the first table wide enough to scroll, often far down the
        // guide. Focus starts on the first download instead, so the guide opens at its top.
        initialFocus="dismiss"
        footer={
          <>
            <Button
              variant="outline"
              tone="neutral"
              icon="download"
              label="Download Markdown"
              onClick={asMarkdown}
            />
            <Button variant="solid" icon="download" label="Download HTML" onClick={asHtml} />
          </>
        }
      >
        {previewing ? (
          // The dialog's title names the guide, so the guide's own first heading is left out.
          <Markdown size="sm">{markdown.replace(/^# [^\n]*\n+/, '')}</Markdown>
        ) : null}
      </Dialog>
    </Stack>
  )
}
