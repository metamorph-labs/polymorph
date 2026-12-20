import { installTestTheme } from '@polymorph/engine/testing'
import type { Project } from '@polymorph/project'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { page as browser } from 'vitest/browser'

import type { FrameDrawn } from '../../harness/studio/ScreenFrame'
// The screen page's code runs in the frame, outside this document's imports. It is imported here
// too, so a change to it runs this file when a plan runs only the tests a change reaches
// (`scripts/affected/always-in-project.ts`). The module only defines what the page calls.
import '../../screen/frame'
import type { FrameFault } from '../../screen/protocol'
import { ScreenPreview, type PreviewView } from '../preview/ScreenPreview'
import { loadStarter } from './starter'

/**
 * The starter project in Studio's frame, in a real browser: every screen draws in every state on
 * a desktop with nothing the frame could not draw, and its root fills the frame's width.
 */

/** How wide the space the preview is drawn in is, in CSS pixels. */
const WIDTH = 1280

let project: Project
let root: Root | null = null
let host: HTMLElement | null = null
const drawn: FrameDrawn[] = []
const faults: FrameFault[][] = []

beforeAll(async () => {
  await browser.viewport(1360, 900)
  installTestTheme()
  project = await loadStarter()
  host = document.createElement('div')
  host.style.width = `${String(WIDTH)}px`
  document.body.append(host)
  root = createRoot(host)
})

afterAll(() => {
  root?.unmount()
  host?.remove()
})

/** Shows one screen in one state, as Studio's view store would, and waits for the frame. */
async function show(view: PreviewView) {
  const before = { drawn: drawn.length, faults: faults.length }
  flushSync(() => {
    root!.render(
      <ScreenPreview
        project={project}
        view={view}
        onViewChange={() => {}}
        onDrawn={(message) => drawn.push(message)}
        onFaults={(next) => faults.push(next)}
      />,
    )
  })
  await vi.waitFor(
    () => {
      expect(drawn.length).toBeGreaterThan(before.drawn)
      expect(faults.length).toBeGreaterThan(before.faults)
    },
    { timeout: 20_000 },
  )
  return { drawn: drawn.at(-1)!, faults: faults.at(-1)! }
}

describe('the starter project in the frame', () => {
  it(
    'draws every screen in every state with nothing left undrawn',
    { timeout: 300_000 },
    async () => {
      const shown: string[] = []
      for (const id of project.manifest.screens) {
        const screen = project.screens[id]!
        for (const state of screen.states ?? []) {
          const named = `${screen.name}, ${state.name}`
          const { drawn: message, faults: undrawn } = await show({
            screen: id,
            state: state.id,
            device: 'desktop',
            mode: 'light',
            dir: 'ltr',
          })
          expect(message.kind, named).toBe('drawn')
          expect(undrawn, named).toEqual([])
          const box = message.layout[(screen.root as { id?: string }).id ?? '']
          expect(box, named).toBeDefined()
          expect(box!.width, named).toBeGreaterThan(1000)
          shown.push(named)
        }
      }
      expect(shown.length).toBeGreaterThanOrEqual(project.manifest.screens.length)
    },
  )
})
