import { accessibilityFaults } from '@polymorph/engine/testing'
import { applyAll, type Operation, type Project, type StepDetails } from '@polymorph/project'
import { GALLERIES } from '@polymorph/react-ui/galleries'
import { DATA_ATTRS, setMode } from '@polymorph/theme'
import { useRef, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import type { Dispatch } from '../state/context'
import { createViewStore, type SheetView, type ViewStore } from '../state/view-store'
import { smallProject } from '../storage/project.fixture'
import { STUDIO_PAIRING } from '../StudioPage'
import { SHEET_NAMES } from './look'
import { sheetMembers } from './members'
import { SystemSheet } from './SystemSheet'

/**
 * The system sheet in a real browser, wired to a small store over the core's `applyAll` and a
 * view store of its own, as Studio's page wires it: every member it lists has a gallery whose
 * entries are the ones the registry names, a member is found by its words, its frames wear the
 * project's pairing, a member's panel lists the tokens it reads, a change for one member is an
 * exception with its reason, and the sheet has no accessibility faults.
 */

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await page.viewport(1280, 900)
  installThemes()
  setMode('light')
})

afterEach(() => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
})

interface Sent {
  ops: Operation[]
  details: StepDetails
}

/** A store of one project and a view: each dispatch is applied with `applyAll` and recorded. */
function Store({ initial, sent, views }: { initial: Project; sent: Sent[]; views: ViewStore }) {
  const [project, setProject] = useState(initial)
  const latest = useRef(initial)
  const view = useSyncExternalStore(views.subscribe, views.getSnapshot)
  const dispatch: Dispatch = (ops, details) => {
    sent.push({ ops: [...ops], details })
    const result = applyAll(latest.current, ops, { registry: REGISTRY })
    if (!result.ok) return { ok: false, faults: result.faults }
    latest.current = result.project
    setProject(result.project)
    return { ok: true }
  }
  return (
    <SystemSheet
      project={project}
      writable
      dispatch={dispatch}
      view={view}
      setView={views.set}
      registry={REGISTRY}
    />
  )
}

/** Draws the sheet in Studio's pairing, in a space of the workspace's size. */
function draw(sheet: Partial<SheetView> = {}) {
  const sent: Sent[] = []
  const views = createViewStore()
  views.set({ sheet: { ...views.getSnapshot().sheet, ...sheet } })
  host = document.createElement('main')
  host.setAttribute(DATA_ATTRS.system, STUDIO_PAIRING.system)
  host.setAttribute(DATA_ATTRS.palette, STUDIO_PAIRING.palette)
  // The sheet fills a positioned space, as the workspace under Studio's bar is one.
  host.style.position = 'relative'
  host.style.height = `${String(window.innerHeight)}px`
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(<Store initial={smallProject()} sent={sent} views={views} />)
  })
  return { sent, views }
}

/** The frames the sheet holds, by their names. */
const frames = () =>
  new Map(
    [...host!.querySelectorAll('iframe')].map((frame) => [frame.title, frame as HTMLIFrameElement]),
  )

describe('the galleries the sheet draws', () => {
  it('are there for every member it lists, with every entry the registry names', () => {
    // The sheet decides from the registry whether a member has a disabled or an error state, and
    // the frame finds the entries in the gallery, which may hold entries the registry does not.
    const galleries = new Map(GALLERIES.map((gallery) => [gallery.component, gallery]))
    const missing = sheetMembers(REGISTRY).flatMap((member) => {
      const names = new Set(galleries.get(member.name)?.entries.map((entry) => entry.name))
      return member.entries
        .filter((name) => !names.has(name))
        .map((name) => `${member.name}: ${name}`)
    })
    expect(missing).toEqual([])
  })
})

describe('SystemSheet', () => {
  it('finds a member by its words and draws it in the project’s pairing, light and dark', async () => {
    const { views } = draw({ query: 'Button', category: 'controls' })
    expect(host!.textContent).toContain('Your system')
    expect(host!.querySelector('h3')?.textContent).toBe('Button')
    await expect.poll(() => frames().has('Button, dark')).toBe(true)
    const light = frames().get('Button, light')!
    await expect
      .poll(() => light.contentDocument?.documentElement.getAttribute('data-system'), {
        timeout: 30000,
      })
      .toBe(SHEET_NAMES.system)
    await expect
      .poll(() => frames().get('Button, dark')!.contentDocument?.documentElement.dataset.mode, {
        timeout: 30000,
      })
      .toBe('dark')

    flushSync(() => views.set({ sheet: { ...views.getSnapshot().sheet, modes: 'light' } }))
    expect(frames().has('Button, dark')).toBe(false)
  }, 60000)

  it('says when a member has no state of the kind asked for', () => {
    draw({ query: 'Button', category: 'controls', state: 'error' })
    expect(host!.textContent).toContain('Button has no error state of its own.')
  })

  it('opens a member’s tokens and adds a change for it alone, with its reason', async () => {
    const { sent, views } = draw({ query: 'Card', category: 'structure' })
    await userEvent.click(page.getByRole('button', { name: 'What it’s made of' }).first())
    const panel = page.getByRole('dialog', { name: 'Card' })
    await expect.element(panel).toBeVisible()
    await expect.element(panel.getByRole('table', { name: 'Tokens Card reads' })).toBeVisible()
    expect(panel.getByText('--pm-radius-surface', { exact: true }).elements()).toHaveLength(1)

    await userEvent.click(panel.getByRole('combobox', { name: 'How it looks' }))
    await userEvent.click(page.getByRole('option', { name: 'Fully round' }))
    await userEvent.click(panel.getByRole('button', { name: 'Make this change' }))
    await expect
      .element(panel.getByText('Say why this part differs', { exact: false }))
      .toBeVisible()
    expect(sent).toHaveLength(0)

    await userEvent.fill(panel.getByRole('textbox', { name: 'Why it differs' }), 'Cards are soft.')
    await userEvent.click(panel.getByRole('button', { name: 'Make this change' }))
    expect(sent).toHaveLength(1)
    expect(sent[0]!.ops).toEqual([
      {
        type: 'system.set',
        name: 'plain',
        path: ['overrides', 'exceptions'],
        value: [
          {
            component: 'card',
            family: 'radius',
            class: 'surface',
            step: 'pill',
            because: 'Cards are soft.',
          },
        ],
      },
    ])
    await expect.element(panel.getByText('Corners of cards and panels: Fully round')).toBeVisible()
    expect(views.getSnapshot().sheet.member).toBe('Card')

    await userEvent.click(panel.getByRole('button', { name: /^Actions for Corners/ }))
    await userEvent.click(page.getByRole('menuitem', { name: 'Remove' }))
    expect(sent).toHaveLength(2)
    expect(sent[1]!.ops[0]).toMatchObject({ type: 'system.set', path: ['overrides'] })
  }, 60000)

  it('has no accessibility faults', async () => {
    draw({ query: 'Badge', category: 'structure' })
    await expect.poll(() => frames().size).toBeGreaterThan(0)
    expect(await accessibilityFaults(host!)).toEqual([])
  }, 60000)
})
