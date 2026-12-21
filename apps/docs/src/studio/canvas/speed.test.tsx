import type { Operation } from '@polymorph/project'
import { Text, toast } from '@polymorph/react-ui'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page as browser } from 'vitest/browser'

import { NO_LONG_TASKS } from '../../../../../packages/conformance/src/engines'
import { installThemes } from '../../themes'
import type { StudioSlotProps } from '../shell/slots'
import { cleanUp, testSession } from '../state/session.fixture'
import { StudioPage } from '../StudioPage'
import { screenFrom, TEMPLATES } from '../templates/templates'

/**
 * The canvas's speed law: a project of fifty screens pans and zooms with no long task over 50 ms
 * once it has first loaded. Zoomed out, no frame is live: the still pictures are made one at a
 * time by one hidden frame while the view rests, and a pan or a zoom only moves bitmaps. The
 * browser reports each task over 50 ms as a long task, and the law reads them while a person
 * zooms in and pans across the canvas without stopping. Only Chromium reports long tasks
 * (`NO_LONG_TASKS`).
 */

const SCREENS = 50
const ACROSS = 10

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await browser.viewport(1440, 900)
  installThemes()
})

afterEach(async () => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
  toast.dismiss()
  await cleanUp()
})

function Probe({ project }: StudioSlotProps) {
  return <Text>{project.manifest.name}</Text>
}

/** The tasks over 50 ms the browser reports while `during` runs, longest first. */
async function longTasks(during: () => Promise<void>): Promise<number[]> {
  const seen: number[] = []
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) seen.push(entry.duration)
  })
  observer.observe({ type: 'longtask' })
  await during()
  // The last entries are reported after the task that ends them.
  await new Promise((resolve) => setTimeout(resolve, 100))
  observer.disconnect()
  return seen.sort((a, b) => b - a)
}

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))

describe('a canvas of fifty screens', () => {
  it.skipIf(NO_LONG_TASKS)(
    'pans and zooms with no long task over 50 ms once it has loaded',
    async () => {
      const { session } = testSession()
      await session.newProject({ kind: 'look', name: 'Fifty', system: 'plain', palette: 'neutral' })
      const ops: Operation[] = Array.from({ length: SCREENS }, (_, n): Operation[] => {
        const template = TEMPLATES[n % TEMPLATES.length]!
        const screen = screenFrom(template, `Screen${String(n + 1)}`)
        return [
          { type: 'screen.add', screen },
          {
            type: 'frame.add',
            frame: {
              id: `frm_speed${String(n).padStart(3, '0')}`,
              screen: screen.id,
              x: (n % ACROSS) * 486,
              y: Math.floor(n / ACROSS) * 940,
              width: 390,
              height: 844,
            },
          },
        ]
      }).flat()
      expect(session.store.dispatch(ops, { label: 'Add fifty screens' }).ok).toBe(true)

      host = document.createElement('main')
      document.body.append(host)
      const drawn = createRoot(host)
      root = drawn
      flushSync(() => {
        drawn.render(<StudioPage session={session} design={Probe} preview={Probe} />)
      })
      const area = await vi.waitFor(() => {
        const found = host?.querySelector('[data-canvas-area]')
        if (found === null || found === undefined) throw new Error('no canvas yet')
        return found
      })
      const viewport = area.querySelector<HTMLElement>('[aria-roledescription="canvas"]')!

      // The first load: every frame in view gets its picture.
      await vi.waitFor(() => expect(area.hasAttribute('data-busy')).toBe(false), {
        timeout: 150_000,
        interval: 250,
      })
      expect(area.querySelectorAll('li canvas').length).toBeGreaterThanOrEqual(SCREENS / 2)
      expect(area.querySelectorAll('li iframe')).toHaveLength(0)

      // The browser reports long tasks here, so a law that hears none is not deaf.
      const calibration = await longTasks(async () => {
        const until = performance.now() + 80
        while (performance.now() < until) {
          /* a task the browser reports as long */
        }
        await nextFrame()
      })
      expect(calibration[0]).toBeGreaterThan(50)

      const box = viewport.getBoundingClientRect()
      const centre = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 }
      const wheel = (init: WheelEventInit) =>
        viewport.dispatchEvent(
          new WheelEvent('wheel', { bubbles: true, cancelable: true, ...centre, ...init }),
        )
      const zoom = () => Number(viewport.getAttribute('data-zoom'))
      const startZoom = zoom()
      let mostZoom = startZoom
      let fewestDrawn = SCREENS
      const watch = async () => {
        await nextFrame()
        mostZoom = Math.max(mostZoom, zoom())
        fewestDrawn = Math.min(fewestDrawn, area.querySelectorAll('li canvas').length)
      }

      const tasks = await longTasks(async () => {
        // Zoom in towards the middle, staying below the zoom where frames are drawn live.
        for (let step = 0; step < 30 && zoom() < 0.35; step += 1) {
          wheel({ deltaY: -10, ctrlKey: true })
          await watch()
        }
        // Pan across, so frames leave the view and others come into it, and back.
        for (let step = 0; step < 40; step += 1) {
          wheel({ deltaX: step < 20 ? 80 : -80, deltaY: step % 2 === 0 ? 30 : -30 })
          await watch()
        }
        // Zoom back out.
        for (let step = 0; step < 30 && zoom() > startZoom; step += 1) {
          wheel({ deltaY: 10, ctrlKey: true })
          await watch()
        }
      })

      // The view did move: it zoomed in, and frames far from view were not drawn.
      expect(mostZoom).toBeGreaterThan(startZoom * 2)
      expect(mostZoom).toBeLessThan(0.5)
      expect(fewestDrawn).toBeLessThan(SCREENS)
      expect(area.querySelectorAll('li iframe')).toHaveLength(0)
      expect(tasks.filter((duration) => duration > 50)).toEqual([])
    },
    240_000,
  )
})
