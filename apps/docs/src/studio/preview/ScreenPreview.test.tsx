import { GEOMETRIES, parsePalette, parseSystem } from '@polymorph/engine'
import { accessibilityFaults, installTestTheme } from '@polymorph/engine/testing'
import {
  applyAll,
  PROJECT_FORMAT,
  SCREEN_FORMAT,
  type Operation,
  type Project,
  type Screen,
} from '@polymorph/project'
import { VOCABULARY } from '@polymorph/screen/vocabulary'
import { createRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page as browser, userEvent } from 'vitest/browser'

import neutral from '../../../../../design/palettes/neutral.json'
import plain from '../../../../../design/systems/plain.json'
import type { FrameDrawn, ScreenFrameHandle } from '../../harness/studio/ScreenFrame'
// The screen page's code runs in the frame, outside this document's imports. It is imported here
// too, so a change to it runs this file when a plan runs only the tests a change reaches
// (`scripts/affected/always-in-project.ts`). The module only defines what the page calls.
import '../../screen/frame'
import { defaultPreviewView, ScreenPreview, type PreviewView } from './ScreenPreview'

/**
 * The preview of one screen, in a real browser: its switches, the frame they steer, and the
 * speed law, which holds a change to the system to reaching the frame within 150 milliseconds.
 */

const greeting = (id: string, name: string, words: string): Screen => ({
  spec: SCREEN_FORMAT,
  id,
  name,
  purpose: 'Greets a person.',
  inputs: [],
  states: [
    { id: `st_${id.slice(4, 8)}full`, name: 'Full', data: {} },
    { id: `st_${id.slice(4, 8)}none`, name: 'Empty', data: {} },
  ],
  root: {
    id: `n_${id.slice(4, 8)}root`,
    component: 'Stack',
    props: { gap: 4, p: 6 },
    children: [
      { id: `n_${id.slice(4, 8)}head`, component: 'Heading', children: [words] },
      {
        id: `n_${id.slice(4, 8)}more`,
        component: 'Text',
        children: ['More'],
        states: [`st_${id.slice(4, 8)}full`],
      },
      { id: `n_${id.slice(4, 8)}go00`, component: 'Button', props: { label: 'Start' } },
    ],
  },
})

const PROJECT: Project = {
  manifest: {
    format: PROJECT_FORMAT,
    polymorph: '1.0.30',
    name: 'Greetings',
    main: { system: 'plain', palette: 'neutral' },
    screens: ['scr_hello000', 'scr_bye00000'],
    blocks: [],
  },
  systems: { plain: parseSystem(plain) },
  palettes: { neutral: parsePalette(neutral) },
  screens: {
    scr_hello000: greeting('scr_hello000', 'Hello', 'Hello there'),
    scr_bye00000: greeting('scr_bye00000', 'Goodbye', 'See you soon'),
  },
  blocks: {},
  assets: {},
  files: {},
  canvas: { frames: [], groups: [], arrows: [], notes: [] },
  comments: [],
}

/** How wide the space the preview is drawn in is, in CSS pixels. */
const WIDTH = 1200

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await browser.viewport(1280, 900)
  installTestTheme()
})

afterEach(() => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
})

/** Draws the preview of `project`, holding its view as Studio's view store would. */
function draw(project: Project = PROJECT) {
  const drawn: { at: number; message: FrameDrawn }[] = []
  const views: PreviewView[] = []
  const frame = createRef<ScreenFrameHandle>()
  host = document.createElement('div')
  host.style.width = `${String(WIDTH)}px`
  document.body.append(host)
  const made = createRoot(host)
  root = made

  function Holder({ project: shown }: { project: Project }) {
    const [view, setView] = useState(() => defaultPreviewView(shown))
    return (
      <ScreenPreview
        project={shown}
        view={view}
        onViewChange={(next) => {
          views.push(next)
          setView(next)
        }}
        frameRef={frame}
        onDrawn={(message) => drawn.push({ at: performance.now(), message })}
      />
    )
  }
  const render = (shown: Project) => {
    flushSync(() => {
      made.render(<Holder project={shown} />)
    })
  }
  render(project)
  const answered = async (count: number) => {
    await vi.waitFor(() => expect(drawn.length).toBeGreaterThanOrEqual(count), { timeout: 20_000 })
    return drawn[count - 1]!
  }
  const iframe = () => host!.querySelector('iframe')!
  return { drawn, views, frame, render, answered, iframe }
}

describe('the screen preview', () => {
  it('draws the project’s first screen in its first state, on a phone, in light', async () => {
    const { answered, iframe, frame } = draw()
    const first = await answered(1)
    expect(first.message.kind).toBe('drawn')
    expect(Object.keys(first.message.layout)).toContain('n_hellmore')
    expect(iframe().title).toBe('Hello, Full, on a phone')
    expect(host!.textContent).toContain('Phone, 390 pixels wide')
    const look = await frame.current!.read(['color-scheme'])
    expect(look['color-scheme']).toContain('light')
  })

  it('shows another state, another screen and another device when a person picks them', async () => {
    const { answered, iframe, views } = draw()
    await answered(1)

    await userEvent.click(browser.getByRole('combobox', { name: 'State' }))
    await userEvent.click(browser.getByRole('option', { name: 'Empty' }))
    const empty = await answered(2)
    expect(Object.keys(empty.message.layout)).not.toContain('n_hellmore')
    expect(iframe().title).toBe('Hello, Empty, on a phone')

    await userEvent.click(browser.getByRole('combobox', { name: 'Screen' }))
    await userEvent.click(browser.getByRole('option', { name: 'Goodbye' }))
    const other = await answered(3)
    expect(Object.keys(other.message.layout)).toContain('n_bye0head')
    // Another screen opens in its own first state.
    expect(iframe().title).toBe('Goodbye, Full, on a phone')

    await userEvent.click(browser.getByRole('combobox', { name: 'Device' }))
    await userEvent.click(browser.getByRole('option', { name: 'Tablet' }))
    await vi.waitFor(() => expect(parseFloat(iframe().style.width)).toBe(834))
    expect(host!.textContent).toContain('Tablet, 834 pixels wide')
    expect(views.at(-1)).toMatchObject({ screen: 'scr_bye00000', state: null, device: 'tablet' })
  })

  it('switches to dark and to right to left', async () => {
    const { answered, frame } = draw()
    await answered(1)
    await userEvent.click(browser.getByRole('button', { name: 'See it as' }))
    await userEvent.click(browser.getByRole('radio', { name: 'Dark' }))
    const dark = await answered(2)
    expect(dark.message.kind).toBe('patched')
    expect((await frame.current!.read(['color-scheme']))['color-scheme']).toContain('dark')

    await userEvent.click(browser.getByRole('radio', { name: 'Right to left' }))
    const turned = await answered(3)
    expect(turned.message.kind).toBe('drawn')
    expect((await frame.current!.read(['direction']))['direction']).toBe('rtl')
  })

  it('shows a change to the system in the frame within 150 milliseconds', async () => {
    const { answered, frame, render } = draw()
    await answered(1)
    let project = PROJECT
    const took: number[] = []
    const values = new Set<string>()
    // Each geometry but the system's own, then the system's own again: five changes of the radius.
    const steps = [...GEOMETRIES.filter((geometry) => geometry !== 'soft'), 'soft', 'sharp']
    for (const [index, geometry] of steps.entries()) {
      const op: Operation = {
        type: 'system.set',
        name: 'plain',
        path: ['axes', 'geometry'],
        value: geometry,
      }
      const changed = applyAll(project, [op], { registry: VOCABULARY })
      if (!changed.ok) throw new Error(JSON.stringify(changed.faults))
      project = changed.project
      const start = performance.now()
      render(project)
      const answer = await answered(index + 2)
      expect(answer.message.kind).toBe('patched')
      took.push(answer.at - start)
      values.add((await frame.current!.read(['--pm-radius-control']))['--pm-radius-control']!)
    }
    // Each change of geometry is a new radius in the frame.
    expect(values.size).toBe(4)
    // The median of the changes, so one change slowed by another process on the machine does
    // not decide the law.
    const median = [...took].sort((a, b) => a - b)[Math.floor(took.length / 2)]!
    expect(
      median,
      `each change took ${took.map((ms) => ms.toFixed(1)).join(', ')} ms`,
    ).toBeLessThan(150)
  })

  it('says so when the project has no screens', () => {
    draw({ ...PROJECT, manifest: { ...PROJECT.manifest, screens: [] }, screens: {} })
    expect(host!.textContent).toContain('No screens yet')
    expect(host!.querySelector('iframe')).toBeNull()
  })

  it('has no accessibility faults', async () => {
    const { answered } = draw()
    await answered(1)
    expect(await accessibilityFaults(host!)).toEqual([])
  })
})
