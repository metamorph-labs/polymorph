import { accessibilityFaults } from '@polymorph/engine/testing'
import { applyAll, type Operation, type Project, type StepDetails } from '@polymorph/project'
import { DATA_ATTRS, setMode } from '@polymorph/theme'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import type { Dispatch } from '../state/context'
import { START } from '../state/view-store'
import { PNG, smallProject } from '../storage/project.fixture'
import { STUDIO_PAIRING } from '../StudioPage'
import { AssetsPanel } from './AssetsPanel'

/**
 * The brand's files in a real browser, over a small store that applies each dispatch with the
 * core's `applyAll`: a font added with its licence answer and put in a slot, an icon drawn on a
 * tile and one refused with its reason, an image shown, a removal the project refuses, and the
 * panel's accessibility.
 */

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await page.viewport(1200, 900)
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

function Store({ sent, latest }: { sent: Sent[]; latest: { project: Project } }) {
  const [project, setProject] = useState(latest.project)
  const held = useRef(latest)
  const dispatch: Dispatch = (ops, details) => {
    sent.push({ ops: [...ops], details })
    const result = applyAll(held.current.project, ops, { registry: REGISTRY })
    if (!result.ok) return { ok: false, faults: result.faults }
    held.current.project = result.project
    setProject(result.project)
    return { ok: true }
  }
  return (
    <AssetsPanel
      project={project}
      writable
      dispatch={dispatch}
      view={START}
      setView={() => {}}
      registry={REGISTRY}
    />
  )
}

function draw() {
  const sent: Sent[] = []
  const latest = { project: smallProject() }
  host = document.createElement('main')
  host.setAttribute(DATA_ATTRS.system, STUDIO_PAIRING.system)
  host.setAttribute(DATA_ATTRS.palette, STUDIO_PAIRING.palette)
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(<Store sent={sent} latest={latest} />)
  })
  return { sent, latest }
}

const WOFF2 = new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0, 1, 0, 0, 0, 0, 0, 0])
const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 4h16"/></svg>'

/** The file field of the tab on show. */
const fileField = () => host!.querySelector<HTMLInputElement>('input[type="file"]')!

describe('AssetsPanel', () => {
  it('adds a font with its licence answer and puts it in a slot', async () => {
    const { sent, latest } = draw()
    await userEvent.click(page.getByRole('radio', { name: 'No, or I’m not sure' }))
    await expect
      .element(page.getByText('Keep this project to people the licence covers'))
      .toBeVisible()
    await userEvent.upload(fileField(), new File([WOFF2], 'BrandSans-Regular.woff2'))
    await expect.poll(() => sent.length).toBe(1)
    const font = Object.values(latest.project.assets).find((asset) => asset.kind === 'font')!
    expect(font).toMatchObject({ family: 'Brand Sans', shareable: false })
    await expect.element(page.getByText('Not for sharing')).toBeVisible()

    await userEvent.click(page.getByRole('combobox', { name: 'Body text' }))
    await userEvent.click(page.getByRole('option', { name: 'Brand Sans' }))
    expect(sent[1]!.ops[0]).toMatchObject({
      type: 'system.set',
      name: 'plain',
      path: ['fonts', 'body'],
      value: { family: 'Brand Sans' },
    })
  })

  it('draws an icon on a tile, and refuses one the compiler cannot draw', async () => {
    const { sent } = draw()
    await userEvent.click(page.getByRole('tab', { name: /^Icons/ }))
    await userEvent.upload(fileField(), [
      new File([ICON], 'delete.svg', { type: 'image/svg+xml' }),
      new File([ICON.replace('0 0 24 24', '0 0 48 48')], 'wide.svg', { type: 'image/svg+xml' }),
    ])
    await expect.poll(() => sent.length).toBe(1)
    await expect.element(page.getByRole('img', { name: 'delete' })).toBeVisible()
    await expect.element(page.getByText('Replaces ours', { exact: true })).toBeVisible()
    await expect.element(page.getByText(/wide\.svg cannot be an icon/).first()).toBeVisible()
  })

  it('shows an image, and says why one a screen shows cannot be removed', async () => {
    const { sent } = draw()
    await userEvent.click(page.getByRole('tab', { name: /^Images/ }))
    await userEvent.upload(fileField(), new File([PNG], 'Hero.png', { type: 'image/png' }))
    await expect.poll(() => sent.length).toBe(1)
    await expect.element(page.getByRole('img', { name: 'Hero' })).toBeInTheDocument()
    await userEvent.click(page.getByRole('button', { name: /^Remove logo/i }))
    await expect.element(page.getByText(/is on WelcomeView/)).toBeVisible()
    expect(sent).toHaveLength(1)
  })

  it('has no accessibility faults', async () => {
    draw()
    expect(await accessibilityFaults(host!)).toEqual([])
  })
})
