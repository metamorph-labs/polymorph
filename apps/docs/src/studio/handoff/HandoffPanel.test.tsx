import { NO_TEST_FOLDER } from '@polymorph/conformance/engines'
import { toFiles, type Project } from '@polymorph/project'
import { accessibilityFaults } from '@polymorph/engine/testing'
import { Button } from '@polymorph/react-ui'
import { DATA_ATTRS, setMode } from '@polymorph/theme'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import { clear, drawPart, partsProject, SETTINGS, WELCOME } from '../blocks/parts.fixture'
import { startStudioEngine, type StudioEngine } from '../engine/client'
import { commentsView, openComments, resetCommentsView } from '../comments/view'
import { selectOnCanvas } from '../flows/canvas-selection'
import type { StudioSlotProps } from '../shell/slots'
import { StudioProvider, useProject, useSetView, useView } from '../state/context'
import { cleanUp, scratch, testSession } from '../state/session.fixture'
import { loadStarter } from '../starter/starter'
import { STUDIO_PAIRING } from '../StudioPage'
import { HANDOFF_KEYS, useHandoffCommand } from './command'
import { HandoffPanel, type HandoffPanelProps } from './HandoffPanel'
import { LazyHandoffPanel } from './LazyHandoffPanel'
import { chooseTarget, handoffView, openHandoff, resetHandoffView, TARGET_KEY } from './view'

/**
 * The Handoff panel in a real browser, as a designer and a developer use it: a screen's code in
 * the framework picked, why a screen has none, the downloads, a handoff saved into a folder and
 * saved again over itself, the prompt for an agent, a health line that shows its place, the
 * system guide downloaded, and the bar's command and key. The code is written by a stand-in
 * engine, except in one test that runs the real one in its worker.
 */

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
})

afterEach(async () => {
  clear()
  root?.unmount()
  host?.remove()
  root = null
  host = null
  resetHandoffView()
  resetCommentsView()
  chooseTarget('react')
  localStorage.removeItem(TARGET_KEY)
  await cleanUp()
})

/** An engine that writes a line naming the framework, and records what it was asked. */
function standIn(): { engine: StudioEngine; asked: string[] } {
  const asked: string[] = []
  return {
    asked,
    engine: {
      emit: (_spec, target) => {
        asked.push(target)
        return Promise.resolve(`// Written for ${target}\nexport const written = true\n`)
      },
      audit: () => Promise.reject(new Error('The handoff audits no theme')),
      propose: () => Promise.reject(new Error('The handoff proposes no theme')),
      close: () => undefined,
    },
  }
}

interface Downloaded {
  name: string
  file: Blob
}

/** The parts project, with a one-off on its second screen for the health report to list. */
function withOneOff(): Project {
  const project = partsProject()
  const settings = project.screens[SETTINGS] as Project['screens'][string]
  project.screens[SETTINGS] = {
    ...settings,
    root: {
      id: 'n_stack000',
      component: 'Stack',
      children: [
        {
          id: 'n_dense000',
          component: 'DensityScope',
          props: { value: 'compact' },
          exception: { rung: 2, because: 'A long list of settings on a phone.' },
          children: [{ id: 'n_hello000', component: 'Text', children: ['Settings'] }],
        },
      ],
    },
  }
  return project
}

function draw(project: Project, more: Partial<HandoffPanelProps> = {}) {
  const downloads: Downloaded[] = []
  const { engine, asked } = standIn()
  const drawn = drawPart(
    (props: StudioSlotProps) => (
      <HandoffPanel
        {...props}
        engine={engine}
        download={(name, file) => downloads.push({ name, file })}
        {...more}
      />
    ),
    project,
    { screen: WELCOME },
  )
  return { drawn, downloads, asked }
}

describe('the Handoff panel’s code', () => {
  it('shows a screen’s code in the framework picked, and keeps the choice', async () => {
    const { drawn, asked } = draw(withOneOff())
    await expect.element(page.getByText('// Written for react')).toBeVisible()
    await expect.element(page.getByText('WelcomeView.tsx', { exact: true }).first()).toBeVisible()
    await expect
      .element(
        page.getByText('Wears the system “plain” with the palette “neutral”.', { exact: false }),
      )
      .toBeVisible()

    await userEvent.click(page.getByRole('combobox', { name: 'Framework' }))
    await userEvent.click(page.getByRole('option', { name: /^Vue/ }))
    await expect.element(page.getByText('// Written for vue')).toBeVisible()
    await expect.element(page.getByText('WelcomeView.vue', { exact: true }).first()).toBeVisible()
    expect(asked).toEqual(['react', 'vue'])
    expect(localStorage.getItem(TARGET_KEY)).toBe('vue')

    expect(await accessibilityFaults(drawn.host)).toEqual([])
  })

  it('says why a screen has no code for the phones or a page with no build', async () => {
    draw(withOneOff())
    await expect.element(page.getByText('// Written for react')).toBeVisible()
    await userEvent.click(page.getByRole('combobox', { name: 'Framework' }))
    await userEvent.click(page.getByRole('option', { name: /^SwiftUI/ }))
    await expect
      .element(page.getByText('This screen can’t be written in SwiftUI yet'))
      .toBeVisible()
    await expect.element(page.getByText('page archetype', { exact: false }).first()).toBeVisible()

    await userEvent.click(page.getByRole('combobox', { name: 'Framework' }))
    await userEvent.click(page.getByRole('option', { name: /^HTML/ }))
    await expect.element(page.getByText('A page is written from its design')).toBeVisible()
    await expect
      .element(page.getByText('data-system="plain"', { exact: false }).first())
      .toBeVisible()
  })

  it('downloads the file, the framework’s files and everything', async () => {
    const { downloads } = draw(withOneOff())
    await expect.element(page.getByText('// Written for react')).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: 'Download', exact: true }))
    expect(downloads.map((each) => each.name)).toEqual(['WelcomeView.tsx'])
    expect(await downloads[0]?.file.text()).toContain('// Written for react')

    await userEvent.click(page.getByRole('button', { name: 'More downloads' }))
    await userEvent.click(page.getByRole('menuitem', { name: 'React files (ZIP)' }))
    await userEvent.click(page.getByRole('button', { name: 'More downloads' }))
    await userEvent.click(page.getByRole('menuitem', { name: 'Everything, every framework (ZIP)' }))
    await expect.poll(() => downloads.length).toBe(3)
    expect(downloads.map((each) => each.name)).toEqual([
      'WelcomeView.tsx',
      'relay-handoff-react.zip',
      'relay-handoff.zip',
    ])
    const everything = new TextDecoder().decode(await downloads[2]!.file.arrayBuffer())
    for (const path of [
      'relay-handoff/README.md',
      'relay-handoff/PROMPT.md',
      'relay-handoff/react/WelcomeView.tsx',
      'relay-handoff/vue/WelcomeView.vue',
      'relay-handoff/design/project.json',
    ]) {
      expect(everything, path).toContain(path)
    }
  })

  it.skipIf(NO_TEST_FOLDER)(
    'saves into a folder, asks before replacing, and the prompt names the folder',
    async () => {
      const folder = await scratch()
      draw(withOneOff(), { pickFolder: () => Promise.resolve(folder) })
      const prompt = page.getByText('The design handoff is in `relay-handoff/`.', { exact: false })
      await expect.element(prompt).toBeVisible()
      expect(document.body.textContent).toContain(
        'npx -y @metamorph-labs/polymorph@1.0.30 validate',
      )

      await userEvent.click(page.getByRole('button', { name: 'Save into a folder…' }))
      await expect.element(page.getByText('files are in handoff/', { exact: false })).toBeVisible()
      const saved = await folder.getDirectoryHandle('handoff')
      const readme = await (await saved.getFileHandle('README.md')).getFile()
      expect(await readme.text()).toContain('WelcomeView')
      const react = await (await saved.getDirectoryHandle('react')).getFileHandle('WelcomeView.tsx')
      expect(await (await react.getFile()).text()).toContain('// Written for react')
      await expect
        .element(page.getByText('The design handoff is in `handoff/`.', { exact: false }))
        .toBeVisible()

      await userEvent.click(page.getByRole('button', { name: 'Save into a folder…' }))
      const confirm = page.getByRole('dialog', { name: /^Replace \d+ files\?$/ })
      await expect.element(confirm).toBeVisible()
      await userEvent.click(confirm.getByRole('button', { name: 'Replace them' }))
      await expect.poll(() => confirm.query()).toBeNull()
    },
  )
})

describe('the Handoff panel’s health report and guide', () => {
  it('lists a one-off, and its line shows the screen and the element', async () => {
    const { drawn } = draw(withOneOff())
    await userEvent.click(page.getByRole('tab', { name: /^Health/ }))
    const oneOffs = page.getByRole('list', { name: 'One-offs' })
    await expect.element(oneOffs).toBeVisible()
    await userEvent.click(oneOffs.getByRole('button'))
    expect(drawn.views.getSnapshot().screen).toBe(SETTINGS)
    expect(drawn.views.getSnapshot().selection).toEqual(['n_dense000'])
    expect(await accessibilityFaults(drawn.host)).toEqual([])
  })

  it('previews the system guide and downloads it as HTML and as Markdown', async () => {
    const { downloads } = draw(withOneOff())
    await userEvent.click(page.getByRole('tab', { name: 'Guide' }))
    await userEvent.click(page.getByRole('button', { name: 'Preview' }))
    const preview = page.getByRole('dialog', { name: 'Relay: system guide' })
    await expect.element(preview.getByRole('heading', { name: 'Palettes' })).toBeVisible()
    await userEvent.click(preview.getByRole('button', { name: 'Close' }))

    await userEvent.click(page.getByRole('button', { name: 'Download as HTML' }))
    await userEvent.click(page.getByRole('button', { name: 'Download as Markdown' }))
    expect(downloads.map((each) => each.name)).toEqual([
      'Relay system guide.html',
      'Relay system guide.md',
    ])
    const html = await downloads[0]!.file.text()
    expect(html).toContain('data-system="plain"')
    expect(html).toContain('--pm-bg-app')
    expect(await downloads[1]!.file.text()).toContain('A long list of settings on a phone.')
  })
})

/* -------------------------------------------------------------------------- */
/* Placed in Studio                                                           */
/* -------------------------------------------------------------------------- */

let root: Root | null = null
let host: HTMLElement | null = null

/** The bar's Handoff command, drawn as a button. */
function HandoffButton() {
  const command = useHandoffCommand()
  return (
    <Button
      label={command.label}
      disabled={command.disabled}
      pressed={command.pressed ?? false}
      onClick={command.onSelect}
    />
  )
}

const engine = startStudioEngine(REGISTRY)
afterAll(() => engine.close())

async function openStarter() {
  const starter = await loadStarter()
  const { session } = testSession({ loadStarter: () => Promise.resolve(toFiles(starter)) })
  expect(await session.newProject({ kind: 'starter', name: 'Northbeam' })).toBe(true)
  host = document.createElement('main')
  host.setAttribute(DATA_ATTRS.system, STUDIO_PAIRING.system)
  host.setAttribute(DATA_ATTRS.palette, STUDIO_PAIRING.palette)
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  function Placed() {
    const project = useProject()
    const view = useView()
    const setView = useSetView()
    return project === null ? null : (
      <LazyHandoffPanel
        project={project}
        writable
        dispatch={() => ({ ok: true })}
        view={view}
        setView={setView}
        registry={REGISTRY}
        engine={engine}
      />
    )
  }
  flushSync(() =>
    drawn.render(
      <StudioProvider session={session} registry={REGISTRY}>
        <HandoffButton />
        <Placed />
      </StudioProvider>,
    ),
  )
  return session
}

describe('the Handoff panel, placed in Studio', () => {
  it('opens and closes from the bar and on Shift with D, and folds the History', async () => {
    const session = await openStarter()
    session.view.set({ panels: { ...session.view.getSnapshot().panels, history: true } })
    openComments()
    await userEvent.click(page.getByRole('button', { name: 'Handoff' }))
    expect(handoffView().open).toBe(true)
    expect(session.view.getSnapshot().panels.history).toBe(false)
    expect(commentsView().open).toBe(false)
    await expect
      .element(page.getByRole('button', { name: 'Handoff' }))
      .toHaveAttribute('aria-pressed', 'true')

    const slot = {
      project: session.store.getSnapshot().project!,
      writable: true,
      dispatch: () => ({ ok: true }) as const,
      view: session.view.getSnapshot(),
      setView: session.view.set,
      registry: REGISTRY,
    }
    const keys = (key: string, more: Partial<Record<'metaKey' | 'ctrlKey', boolean>> = {}) => ({
      key,
      shiftKey: true,
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      ...more,
    })
    flushSync(() => expect(HANDOFF_KEYS.run(keys('D'), document.body, slot)).toBe(true))
    expect(handoffView().open).toBe(false)
    expect(HANDOFF_KEYS.run(keys('D', { metaKey: true }), document.body, slot)).toBe(false)
    const field = document.createElement('input')
    document.body.append(field)
    expect(HANDOFF_KEYS.run(keys('D'), field, slot)).toBe(false)
    field.remove()
  })

  it('writes the frames selected on the canvas in React with the real engine', async () => {
    const session = await openStarter()
    openHandoff()
    session.view.set(selectOnCanvas(['frm_signin00', 'frm_inbox000']))
    const screen = page.getByRole('combobox', { name: 'Screen' })
    await expect.element(screen).toBeVisible()
    await expect.element(page.getByText('2 screens are handed off.')).toBeVisible()
    await expect
      .element(page.getByText('Emitted from a screen spec', { exact: false }), { timeout: 90_000 })
      .toBeVisible()
    expect(document.body.textContent).toContain('@polymorph/react-ui')
  }, 120_000)
})
