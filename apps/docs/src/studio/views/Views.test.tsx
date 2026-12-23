import { parsePalette, parseSystem } from '@polymorph/engine'
import { accessibilityFaults, installTestTheme } from '@polymorph/engine/testing'
import { PROJECT_FORMAT, SCREEN_FORMAT, type Project } from '@polymorph/project'
import { toast } from '@polymorph/react-ui'
import { setMode } from '@polymorph/theme'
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
// (`scripts/affected/always-in-project.ts`).
import '../../screen/frame'
import { installThemes } from '../../themes'
import { PrototypePlayer } from '../flows/PrototypePlayer'
import { defaultPreviewView, ScreenPreview, type PreviewView } from '../preview/ScreenPreview'
import type { StudioSlotProps } from '../shell/slots'
import { cleanUp, testSession } from '../state/session.fixture'
import { loadStarter as starterFiles } from '../starter/starter'
import { loadStarter } from '../state/starter'
import { START } from '../state/view-store'
import { STUDIO_PAIRING, StudioPage } from '../StudioPage'
import { VIEW_KEYS } from './commands'
import { NO_VIEWS, type ScreenViews } from './views'

/**
 * The views in Studio, in a real browser: the switches with the preview's other ways to look, the
 * notice that says which views are on and turns them off, the list and the marks of the text that
 * does not fit, the keys, and the views reaching the canvas's live frames and Play. No view
 * changes the project.
 */

const SCREEN = {
  spec: SCREEN_FORMAT,
  id: 'scr_views000',
  name: 'Plan',
  purpose: 'Shows a plan.',
  inputs: [],
  root: {
    id: 'n_viewroot',
    component: 'Stack',
    props: { gap: 4, p: 6 },
    children: [
      { id: 'n_viewhead', component: 'Heading', children: ['Your plan'] },
      {
        id: 'n_viewline',
        component: 'Text',
        props: { lines: 1 },
        children: ['One line about the plan, which twice its size cannot hold on a phone'],
      },
      { id: 'n_viewgo00', component: 'Button', props: { label: 'Change plan' } },
    ],
  },
}

const PROJECT: Project = {
  manifest: {
    format: PROJECT_FORMAT,
    polymorph: '1.0.30',
    name: 'Plans',
    main: { system: 'plain', palette: 'neutral' },
    screens: ['scr_views000'],
    blocks: [],
  },
  systems: { plain: parseSystem(plain) },
  palettes: { neutral: parsePalette(neutral) },
  screens: { scr_views000: SCREEN as Project['screens'][string] },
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

afterEach(async () => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
  toast.dismiss()
  await cleanUp()
})

/** Draws the preview with its views, holding its view as Studio's view store would. */
function preview(views: ScreenViews = NO_VIEWS) {
  const drawn: FrameDrawn[] = []
  const selected: string[] = []
  const frame = createRef<ScreenFrameHandle>()
  host = document.createElement('div')
  host.style.width = `${String(WIDTH)}px`
  document.body.append(host)
  const made = createRoot(host)
  root = made
  let shown: PreviewView = { ...defaultPreviewView(PROJECT), views }
  function Holder() {
    const [view, setView] = useState(shown)
    return (
      <ScreenPreview
        project={PROJECT}
        view={view}
        onViewChange={(next) => {
          shown = next
          setView(next)
        }}
        frameRef={frame}
        onDrawn={(message) => drawn.push(message)}
        onSelectElement={(id) => selected.push(id)}
      />
    )
  }
  flushSync(() => made.render(<Holder />))
  const answered = async (count: number) => {
    await vi.waitFor(() => expect(drawn.length).toBeGreaterThanOrEqual(count), { timeout: 20_000 })
    return drawn[count - 1]!
  }
  const filter = async () => (await frame.current!.read(['filter']))['filter']
  return { drawn, answered, frame, filter, selected, view: () => shown }
}

const seeItAs = () => userEvent.click(browser.getByRole('button', { name: 'See it as' }))

describe('the views in the preview', () => {
  it('turns a colour vision on from its switch, says so, and turns it off again', async () => {
    const { answered, filter, view } = preview()
    await answered(1)
    await seeItAs()
    await userEvent.click(browser.getByRole('combobox', { name: 'Colour vision' }))
    await userEvent.click(browser.getByRole('option', { name: 'Green-blind (deuteranopia)' }))
    const seen = await answered(2)
    // A view is a patch: the screen is not drawn again.
    expect(seen.kind).toBe('patched')
    expect(await filter()).toContain('#pm-view-deuteranopia')
    expect(view().views).toEqual({ ...NO_VIEWS, vision: 'deuteranopia' })
    const notice = browser.getByRole('status').filter({ hasText: 'Seen as: Green-blind' })
    await expect.element(notice).toBeVisible()
    expect(notice.element().textContent).toContain('most colour-blind people see more colour')
    expect(await accessibilityFaults(host!)).toEqual([])

    // The switches may lie over the notice, and Escape puts them away.
    await userEvent.keyboard('{Escape}')
    await userEvent.click(browser.getByRole('button', { name: 'Turn the view off' }))
    await answered(3)
    expect(await filter()).toBe('none')
    expect(view().views).toEqual(NO_VIEWS)
    expect(host!.textContent).not.toContain('Seen as:')
  })

  it('lists the text that no longer fits at 200%, marks it, and selects its element', async () => {
    const { answered, selected } = preview()
    await answered(1)
    await seeItAs()
    await userEvent.click(browser.getByRole('radio', { name: '200%' }))
    const list = browser.getByRole('list', { name: 'Text that doesn’t fit' })
    await expect.element(list).toBeVisible({ timeout: 20_000 })
    const entry = list.getByRole('button', { name: /^Text “One line about the plan/ })
    await expect.element(entry).toBeVisible()
    // The mark over the screen carries the number the list gives the text.
    const mark = host!.querySelector('[aria-hidden="true"] span')
    expect(mark?.textContent).toBe('1')
    await userEvent.click(entry)
    expect(selected).toEqual(['n_viewline'])

    // The press on the list closed the switches.
    await vi.waitFor(() => expect(browser.getByRole('radio', { name: '100%' }).query()).toBeNull())
    await seeItAs()
    await userEvent.click(browser.getByRole('radio', { name: '100%' }))
    await vi.waitFor(() => expect(host!.textContent).not.toContain('doesn’t fit'))
  })

  it('says every text fits when nothing is cut, with longer words', async () => {
    const { answered } = preview({ ...NO_VIEWS, language: 'longer' })
    await answered(1)
    // The one line an ellipsis holds is shortened, which is not a fault.
    await expect
      .element(browser.getByText('Every text fits, and one is shortened'))
      .toBeVisible({ timeout: 20_000 })
  })
})

describe('the view keys', () => {
  /** What a key does to a view held as Studio holds it. */
  function press(key: string, target: EventTarget | null = document.body) {
    let views: ScreenViews = NO_VIEWS
    const slot = {
      get view() {
        return { ...START, views }
      },
      setView: (change: { views?: ScreenViews }) => {
        if (change.views !== undefined) views = change.views
      },
    } as unknown as StudioSlotProps
    const keys = { key, shiftKey: true, metaKey: false, ctrlKey: false, altKey: false }
    const took = VIEW_KEYS.run(keys, target, slot)
    return { took, views: () => views, slot, keys }
  }

  it('steps through colour vision with Shift and V, and the languages with Shift and L', () => {
    const vision = press('V')
    expect(vision.took).toBe(true)
    expect(vision.views().vision).toBe('protanopia')
    const language = press('L')
    expect(language.views().language).toBe('longer')
  })

  it('leaves the keys to a field being typed in, and to a key with Command or Control', () => {
    const field = document.createElement('input')
    document.body.append(field)
    try {
      expect(press('V', field).took).toBe(false)
    } finally {
      field.remove()
    }
    const { slot, keys } = press('V')
    expect(VIEW_KEYS.run({ ...keys, metaKey: true }, document.body, slot)).toBe(false)
    expect(VIEW_KEYS.run({ ...keys, shiftKey: false }, document.body, slot)).toBe(false)
  })
})

/**
 * What each frame on the page says to its parent, by the frame's window: the screen frames talk to
 * this document by messages, which the test hears beside Studio.
 */
function hearFrames() {
  const heard: { source: MessageEventSource | null; data: unknown }[] = []
  const listen = (event: MessageEvent) => heard.push({ source: event.source, data: event.data })
  window.addEventListener('message', listen)
  return {
    /** Whether `frame` has said which text does not fit, which it measures only through a view. */
    measured: (frame: HTMLIFrameElement) =>
      heard.some(
        ({ source, data }) =>
          source === frame.contentWindow &&
          typeof data === 'object' &&
          data !== null &&
          Array.isArray((data as { fit?: unknown }).fit),
      ),
    stop: () => window.removeEventListener('message', listen),
  }
}

/** The frame `find` finds, once there is one. */
const frameFound = (find: () => HTMLIFrameElement | null, what: string) =>
  vi.waitFor(
    () => {
      const frame = find()
      if (frame === null) throw new Error(`There is no ${what} yet.`)
      return frame
    },
    { timeout: 20_000 },
  )

describe('the views beyond the preview', () => {
  it(
    'reach the canvas’s live frames, and leave the project as it was',
    { timeout: 60_000 },
    async () => {
      installThemes()
      const frames = hearFrames()
      try {
        const { session } = testSession({ loadStarter })
        expect(await session.newProject({ kind: 'starter', name: 'Northbeam' })).toBe(true)
        const before = session.store.getSnapshot().project
        host = document.createElement('main')
        document.body.append(host)
        const made = createRoot(host)
        root = made
        flushSync(() => made.render(<StudioPage session={session} preview={() => null} />))
        const canvas = () => document.querySelector<HTMLElement>('[aria-roledescription="canvas"]')!
        await vi.waitFor(() => expect(canvas().getAttribute('data-zoom')).not.toBe('1'))
        session.view.set({
          views: { ...NO_VIEWS, language: 'longer' },
          canvasSelection: ['frm_signin00'],
        })
        canvas().focus()
        await userEvent.keyboard('{Shift>}[Digit2]{/Shift}')
        const live = await frameFound(
          () => document.querySelector<HTMLIFrameElement>('li[id$="frm_signin00"] iframe'),
          'live Sign in frame',
        )
        // A frame measures which text does not fit only while its words are longer.
        await vi.waitFor(() => expect(frames.measured(live)).toBe(true), { timeout: 20_000 })
        expect(session.store.getSnapshot().project).toBe(before)
        expect(session.store.getSnapshot().history.past).toEqual([])
      } finally {
        frames.stop()
      }
    },
  )

  it('reach Play', { timeout: 60_000 }, async () => {
    installThemes()
    setMode('light')
    const frames = hearFrames()
    try {
      const starter = await starterFiles()
      host = document.createElement('main')
      document.body.append(host)
      const made = createRoot(host)
      root = made
      flushSync(() =>
        made.render(
          <PrototypePlayer
            project={starter}
            start={{ screen: 'scr_signin00' }}
            look={{ width: 1280, mode: 'light', dir: 'ltr' }}
            pairing={STUDIO_PAIRING}
            onClose={() => {}}
            views={{ textSize: 200 }}
          />,
        ),
      )
      const shown = await frameFound(
        () => document.querySelector<HTMLIFrameElement>('[data-player] iframe'),
        'frame in Play',
      )
      await vi.waitFor(() => expect(frames.measured(shown)).toBe(true), { timeout: 20_000 })
    } finally {
      frames.stop()
    }
  })
})
