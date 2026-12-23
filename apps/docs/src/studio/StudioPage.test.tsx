import { encodeLink } from '@polymorph/project'
import { accessibilityFaults } from '@polymorph/engine/testing'
import { Button, Stack, Text, toast } from '@polymorph/react-ui'
import { DATA_ATTRS, setMode } from '@polymorph/theme'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { NO_TEST_FOLDER } from '@polymorph/conformance/engines'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { page as browser, userEvent } from 'vitest/browser'

import { findSystem, installThemes, SYSTEMS } from '../themes'
import { TOUR_KEY } from './commands/tour'
import type { StudioSlotProps } from './shell/slots'
import type { Session } from './state/session'
import {
  cleanUp,
  folderWithProject,
  scratch,
  testSession,
  withProjectFile,
} from './state/session.fixture'
import { smallProject } from './storage/project.fixture'
import { screenFrom, TEMPLATES } from './templates/templates'
import { showNotice, STUDIO_PAIRING, StudioPage, type StudioPageProps } from './StudioPage'

/**
 * Studio's page, in a real browser, under the site's own themes: its bar and the start view, New,
 * the project's name, the save mark, the slots the design panel and the preview fill, the keys,
 * the history panel, a tab that only reads the project, a link, a refused change, the pairing it
 * wears whatever pairing the document wears, and its accessibility. The document wears another
 * system than Studio's, so a page that took the document's look would fail here. Each page has a
 * session over the stand-ins of `state/session.fixture.ts`.
 */

let root: Root | null = null
let host: HTMLElement | null = null

/** A system other than the one Studio wears, with its own palette. */
const OTHER = SYSTEMS.find((system) => system.name !== STUDIO_PAIRING.system)!

beforeAll(async () => {
  await browser.viewport(1440, 800)
  installThemes()
  const html = document.documentElement
  html.setAttribute(DATA_ATTRS.system, OTHER.name)
  html.setAttribute(DATA_ATTRS.palette, OTHER.defaultPalette)
  setMode('light')
})

// The tour has tests of its own (`commands/commands.test.tsx`), and here it would take the focus.
beforeEach(() => localStorage.setItem(TOUR_KEY, 'seen'))

afterEach(async () => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
  toast.dismiss()
  await cleanUp()
})

/**
 * Draws the page in a `main` landmark, as the shell's content region holds it. No container is
 * around it, so the frame takes the window's height, as it takes the region's in the shell. The
 * Canvas area holds a probe unless the test hands in another, because the canvas's frames load
 * documents of their own, which its own tests draw (`canvas/CanvasArea.test.tsx`).
 */
function draw(props: StudioPageProps = {}): HTMLElement {
  host = document.createElement('main')
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(<StudioPage canvas={CanvasProbe} {...props} />)
  })
  return host
}

/** The page's theme scope: the element that names Studio's pairing. */
const scope = (page: HTMLElement) => page.querySelector<HTMLElement>(`[${DATA_ATTRS.system}]`)!

/** The toolbar's commands that fit in the row, by their words. */
function commands(page: HTMLElement): Map<string, HTMLButtonElement> {
  const toolbar = page.querySelector('[role="toolbar"][aria-label="Project"]')!
  const buttons = [...toolbar.querySelectorAll('button')].filter(
    (button) => button.closest('[data-overflowed]') === null,
  )
  return new Map(buttons.map((button) => [button.textContent ?? '', button]))
}

/** The switch between Studio's areas: each area's word and its button. */
function areas(page: HTMLElement): Map<string, HTMLElement> {
  const radios = page.querySelectorAll<HTMLElement>(
    '[role="radiogroup"][aria-label="What Studio shows"] [role="radio"]',
  )
  return new Map([...radios].map((radio) => [radio.textContent ?? '', radio]))
}

/** Opens the project menu and gives the item whose words start with `name`. */
async function projectItem(name: string): Promise<HTMLElement> {
  await userEvent.click(button('Project menu')!)
  return vi.waitFor(() =>
    found(
      () =>
        [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) =>
          item.textContent?.startsWith(name),
        ),
      `“${name}” in the project menu`,
    ),
  )
}

/** A button anywhere in the document, by its name. */
function button(name: string): HTMLButtonElement | undefined {
  return [...document.querySelectorAll('button')].find(
    (candidate) => candidate.textContent === name || candidate.getAttribute('aria-label') === name,
  )
}

/** The middle of an element's box, down the page. */
function middle(element: Element): number {
  const box = element.getBoundingClientRect()
  return box.top + box.height / 2
}

/** What `find` finds, once it finds it: it throws until then, so `vi.waitFor` tries again. */
function found<T>(find: () => T | null | undefined, what: string): T {
  const thing = find()
  if (thing === null || thing === undefined) throw new Error(`There is no ${what} yet.`)
  return thing
}

/** A menu item, by its words, once its menu is open. */
const menuItem = (name: string) =>
  vi.waitFor(() =>
    found(
      () =>
        [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
          (item) => item.textContent === name,
        ),
      `menu item “${name}”`,
    ),
  )

/** The design slot a test draws: it shows what it is handed, and changes the project and the view. */
function DesignProbe({ project, dispatch, view, setView, writable }: StudioSlotProps) {
  return (
    <Stack gap={3}>
      <Text>{`Designing ${project.manifest.name}${writable ? '' : ', read-only'}`}</Text>
      <Text>{`On a ${String(view.device)}`}</Text>
      <Button
        label="Call it Courier"
        onClick={() =>
          dispatch([{ type: 'project.rename', name: 'Courier' }], { label: 'Rename the project' })
        }
      />
      <Button
        variant="outline"
        tone="neutral"
        label="Remove a screen that is not there"
        onClick={() =>
          dispatch([{ type: 'screen.remove', id: 'scr_nothere0' }], { label: 'Delete the screen' })
        }
      />
      <Button
        variant="outline"
        tone="neutral"
        label="Show it on a phone"
        onClick={() => setView({ device: 'phone' })}
      />
    </Stack>
  )
}

function PreviewProbe({ project }: StudioSlotProps) {
  return <Text>{`Previewing ${project.manifest.name}`}</Text>
}

function CanvasProbe({ project, view }: StudioSlotProps) {
  return (
    <Text>{`The canvas of ${project.manifest.name}, ${String(view.canvasSelection.length)} selected`}</Text>
  )
}

/** A page with the probes in its slots, over a session with the small project open from a file. */
async function drawOpen(platform: Parameters<typeof testSession>[0] = {}) {
  const made = await withProjectFile(platform)
  showSystem(made.session)
  const page = draw({ session: made.session, design: DesignProbe, preview: PreviewProbe })
  return { page, ...made }
}

/** A page with the probes in its slots, over a session with a folder already open. */
async function drawWithFolder(platform: Parameters<typeof testSession>[0] = {}) {
  const handle = await folderWithProject()
  const made = testSession({ pickFolder: () => Promise.resolve(handle), ...platform })
  await made.session.openFolder()
  showSystem(made.session)
  const page = draw({ session: made.session, design: DesignProbe, preview: PreviewProbe })
  return { page, handle, ...made }
}

const state = (session: Session) => session.store.getSnapshot()

/**
 * Shows the system in the design panel, where the design slot is drawn. A project with a screen
 * opens on the Screen view.
 */
const showSystem = (session: Session) => session.view.set({ start: 'system' })

describe('the Studio page', () => {
  it('names itself Studio, in beta, and offers to start or open a project', async () => {
    const { session } = testSession()
    const page = draw({ session })
    expect(page.querySelector('h1')?.textContent).toBe('Studio')
    expect(page.textContent).toContain('Beta')
    // The bar holds no command that would do nothing yet.
    expect(page.querySelector('[role="toolbar"]')).toBeNull()
    expect(areas(page).size).toBe(0)
    expect(button('Project menu')).toBeUndefined()
    expect(button('Play')).toBeUndefined()
    expect(page.querySelector('h2')?.textContent).toBe('Design screens that follow your system')
    expect(button('New project')).toBeDefined()
    expect(button('Open')).toBeDefined()
    // No project is open, so there is nothing for a panel to hold.
    expect(page.querySelector('section[aria-labelledby]')).toBeNull()
  })

  it('starts a project through New, under the product’s own name', async () => {
    const { session } = testSession()
    const page = draw({ session, design: DesignProbe, preview: PreviewProbe })
    await userEvent.click(button('New project')!)
    const dialog = await vi.waitFor(() =>
      found(() => document.querySelector('[role="dialog"]'), 'dialog'),
    )
    expect(dialog.querySelector('h2')?.textContent).toBe('Start a new project')
    await userEvent.click(button('Start')!)
    await vi.waitFor(() => expect(dialog.textContent).toContain('Give your product a name.'))
    await userEvent.type(dialog.querySelector('input')!, 'Brew & Co')
    expect(dialog.textContent).toContain('In code it’s “brew-co”.')
    // Enter in the field does what Start does.
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())
    expect(state(session).project?.manifest.main).toEqual({ system: 'brew-co', palette: 'brew-co' })
    expect(page.textContent).toContain('Designing Brew & Co')
    // A project opens on its canvas.
    expect(page.textContent).toContain('The canvas of Brew & Co')
    await vi.waitFor(() => expect(page.textContent).toContain('Saved in this browser only'))
    // The start view that held the pressed control is gone, and focus is on the page that took its
    // place, not lost: on the canvas itself, where a canvas is drawn.
    await vi.waitFor(() => {
      expect(document.activeElement).not.toBe(document.body)
      expect(page.contains(document.activeElement)).toBe(true)
    })
  })

  it('hands the slots the project, the view and the means to change them', async () => {
    const { page, session } = await drawOpen()
    expect(page.textContent).toContain('Designing Relay')
    expect(page.textContent).toContain('On a desktop')
    await userEvent.click(button('Show it on a phone')!)
    await vi.waitFor(() => expect(page.textContent).toContain('On a phone'))
    await userEvent.click(button('Call it Courier')!)
    await vi.waitFor(() => expect(page.textContent).toContain('Designing Courier'))
    expect(state(session).history.past.map((entry) => entry.label)).toEqual(['Rename the project'])
  })

  it.skipIf(NO_TEST_FOLDER)(
    'edits the project’s name in place, and marks where it is saved',
    async () => {
      const { page, handle, session } = await drawWithFolder()
      expect(page.textContent).toContain(`Saved to ${handle.name}`)
      await userEvent.click(button('Rename the project')!)
      const field = await vi.waitFor(() =>
        found(() => page.querySelector<HTMLInputElement>('input'), 'name field'),
      )
      // A long folder name in the save mark leaves the field room to type in.
      expect(field.getBoundingClientRect().width).toBeGreaterThan(100)
      await userEvent.clear(field)
      await userEvent.type(field, 'Atlas{Enter}')
      await vi.waitFor(() => expect(state(session).project?.manifest.name).toBe('Atlas'))
      await vi.waitFor(() => expect(page.textContent).toContain(`Saved to ${handle.name}`))
    },
  )

  it('undoes, redoes and saves from the keyboard', async () => {
    const { page, session } = await drawOpen()
    await userEvent.click(button('Call it Courier')!)
    await vi.waitFor(() => expect(page.textContent).toContain('Designing Courier'))
    await userEvent.keyboard('{Control>}z{/Control}')
    await vi.waitFor(() => expect(page.textContent).toContain('Designing Relay'))
    await userEvent.keyboard('{Control>}{Shift>}z{/Shift}{/Control}')
    await vi.waitFor(() => expect(page.textContent).toContain('Designing Courier'))
    const save = vi.spyOn(session, 'save')
    await userEvent.keyboard('{Control>}s{/Control}')
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('opens the history, lists the steps, names a version and compares it with now', async () => {
    const { page, session } = await drawOpen()
    await userEvent.click(button('Call it Courier')!)
    await userEvent.click(commands(page).get('History')!)
    const panel = await vi.waitFor(() => {
      const history = found(
        () =>
          [...page.querySelectorAll('section')].find(
            (section) => section.querySelector('h2')?.textContent === 'History',
          ),
        'history panel',
      )
      expect(history.querySelector('[hidden]')).toBeNull()
      return history
    })
    expect(panel.textContent).toContain('Rename the project')
    await userEvent.type(panel.querySelector('input')!, 'First look')
    await userEvent.click(button('Name it')!)
    await vi.waitFor(() => expect(state(session).log?.versions).toHaveLength(1))
    session.store.dispatch([{ type: 'project.rename', name: 'Atlas' }], {
      label: 'Rename the project',
    })
    await userEvent.click(button('Actions for First look')!)
    await userEvent.click(await menuItem('Compare with now'))
    await vi.waitFor(() => expect(panel.textContent).toContain('Since “First look”'))
    expect(panel.textContent).toContain('Renamed the project')
    // The menu has closed before it is opened again.
    await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).toBeNull())
    await userEvent.click(button('Actions for First look')!)
    await userEvent.click(await menuItem('Restore'))
    await vi.waitFor(() => expect(state(session).project?.manifest.name).toBe('Courier'))
    expect(state(session).history.past.at(-1)?.label).toBe('Restore “First look”')
  })

  it('shows a refused change in a toast, with its reason', async () => {
    const { session } = await withProjectFile({}, { notify: showNotice })
    showSystem(session)
    const page = draw({ session, design: DesignProbe })
    await userEvent.click(button('Remove a screen that is not there')!)
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain('Studio could not make that change'),
    )
    expect(document.body.textContent).toContain('Delete the screen:')
    expect(page.textContent).toContain('Designing Relay')
  })

  it.skipIf(NO_TEST_FOLDER)(
    'says a tab only reads a project another tab writes, and takes over once it is let go',
    async () => {
      const handle = await folderWithProject()
      const writer = testSession({ pickFolder: () => Promise.resolve(handle) })
      await writer.session.openFolder()
      const reader = testSession(
        { pickFolder: () => Promise.resolve(handle) },
        { database: writer.database },
      )
      await reader.session.openFolder()
      showSystem(reader.session)
      const page = draw({ session: reader.session, design: DesignProbe })
      expect(page.textContent).toContain('this tab only reads it')
      expect(page.textContent).toContain('Read-only in this tab')
      expect(page.textContent).toContain('Designing Relay, read-only')
      expect(button('Take over')).toBeUndefined()
      await writer.session.close()
      const takeOver = await vi.waitFor(() => found(() => button('Take over'), 'Take over'))
      await userEvent.click(takeOver)
      await vi.waitFor(() => expect(page.textContent).not.toContain('Read-only in this tab'))
      expect(page.textContent).not.toContain('Take over')
      expect(page.textContent).toContain('Designing Relay')
      expect(page.textContent).not.toContain('read-only')
    },
  )

  it('asks before it adds the look a link brings', async () => {
    const project = smallProject()
    const encoded = await encodeLink({
      kind: 'theme',
      system: { ...project.systems['plain']!, name: 'brew' },
      palette: { ...project.palettes['neutral']!, name: 'crema' },
    })
    if ('fault' in encoded) throw new Error(encoded.fault)
    history.replaceState(history.state, '', `#open=${encoded.text}`)
    const { session } = testSession()
    draw({ session, design: DesignProbe })
    const dialog = await vi.waitFor(() =>
      found(() => document.querySelector('[role="alertdialog"], [role="dialog"]'), 'dialog'),
    )
    expect(dialog.textContent).toContain(
      'This link brings the system “brew” and the palette “crema”.',
    )
    expect(location.hash).toBe('')
    await userEvent.click(button('Add the look')!)
    await vi.waitFor(() =>
      expect(state(session).project?.manifest.main).toEqual({ system: 'brew', palette: 'crema' }),
    )
  })

  it.skipIf(NO_TEST_FOLDER)('saves a new project to a folder the person picks', async () => {
    const handle = await scratch()
    const { session } = testSession({ pickFolder: () => Promise.resolve(handle) })
    await session.newProject({ kind: 'look', name: 'Relay', system: 'plain', palette: 'neutral' })
    const page = draw({ session, design: DesignProbe })
    await userEvent.click(await projectItem('Save to your computer'))
    await vi.waitFor(() => expect(page.textContent).toContain(`Saved to ${handle.name}`))
  })

  it('fills the height it is given, with the canvas under the bar', async () => {
    const { page } = await drawOpen()
    const frame = scope(page).getBoundingClientRect()
    expect(frame.height).toBe(window.innerHeight)
    const bar = page.querySelector('h1')!.getBoundingClientRect()
    const preview = [...page.querySelectorAll('p')].find(
      (paragraph) => paragraph.textContent?.startsWith('The canvas of Relay') === true,
    )!
    expect(preview.getBoundingClientRect().top).toBeGreaterThan(bar.bottom)
  })

  it('wears the site’s default pairing whatever the document wears, in the document’s mode', async () => {
    const { session } = testSession()
    const page = draw({ session })
    const frame = scope(page)
    expect(STUDIO_PAIRING.palette).toBe(findSystem(STUDIO_PAIRING.system).defaultPalette)
    expect(frame.getAttribute(DATA_ATTRS.system)).toBe(STUDIO_PAIRING.system)
    expect(frame.getAttribute(DATA_ATTRS.palette)).toBe(STUDIO_PAIRING.palette)
    expect(frame.getAttribute(DATA_ATTRS.mode)).toBe('light')

    // The frame's page colour is the default pairing's, not the document's.
    const probe = document.createElement('div')
    probe.setAttribute(DATA_ATTRS.system, STUDIO_PAIRING.system)
    probe.setAttribute(DATA_ATTRS.palette, STUDIO_PAIRING.palette)
    probe.setAttribute(DATA_ATTRS.mode, 'light')
    document.body.append(probe)
    const own = getComputedStyle(probe).getPropertyValue('--pm-bg-app')
    probe.remove()
    expect(getComputedStyle(frame).getPropertyValue('--pm-bg-app')).toBe(own)

    setMode('dark')
    await vi.waitFor(() => expect(frame.getAttribute(DATA_ATTRS.mode)).toBe('dark'))
    setMode('light')
    await vi.waitFor(() => expect(frame.getAttribute(DATA_ATTRS.mode)).toBe('light'))
  })

  it('titles the document Studio', async () => {
    const { session } = testSession()
    draw({ session })
    await vi.waitFor(() => expect(document.title).toBe('Studio · Polymorph'))
  })

  it('draws the design panel in its slot, and a change made there is one step of the history', async () => {
    const made = await withProjectFile()
    showSystem(made.session)
    draw({ session: made.session, preview: PreviewProbe })
    const system = state(made.session).project!.manifest.main.system
    const before = state(made.session).project!.systems[system]!.axes.geometry
    await userEvent.click(browser.getByRole('combobox', { name: 'Corners' }))
    const other = browser
      .getByRole('option')
      .elements()
      .find((option) => option.getAttribute('aria-selected') !== 'true')!
    await userEvent.click(other)
    await vi.waitFor(() =>
      expect(state(made.session).project!.systems[system]!.axes.geometry).not.toBe(before),
    )
    expect(state(made.session).history.past.map((entry) => entry.label)).toEqual([
      expect.stringMatching(/^Corners: /),
    ])
  })

  it('draws the open project’s first screen in the preview, in a frame of its own', async () => {
    const made = await withProjectFile()
    made.session.view.set({ area: 'screens' })
    const page = draw({ session: made.session, design: DesignProbe })
    const frame = await vi.waitFor(() =>
      found(() => page.querySelector<HTMLIFrameElement>('iframe'), 'the screen’s frame'),
    )
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts')
    expect(browser.getByRole('combobox', { name: 'Screen' }).element()).toBeTruthy()
  })

  it('draws its bar as one row at a phone’s width, the commands that do not fit behind More', async () => {
    await browser.viewport(390, 844)
    try {
      const { page } = await drawOpen()
      const more = await vi.waitFor(() =>
        found(
          () =>
            page.querySelector<HTMLElement>(
              '[role="toolbar"][aria-label="Project"] [data-toolbar-part="more"] button',
            ),
          'more control',
        ),
      )
      expect(commands(page).has('History')).toBe(false)
      const title = page.querySelector('h1')!
      for (const part of [button('Rename the project')!, more, button('Help')!]) {
        expect(Math.abs(middle(part) - middle(title)), part.textContent ?? '').toBeLessThan(4)
      }
      // The project's name is not broken over two lines.
      const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT)
      let name: Node | null = walker.nextNode()
      while (name !== null && name.textContent !== 'Relay') name = walker.nextNode()
      const range = document.createRange()
      range.selectNodeContents(name!)
      expect(new Set([...range.getClientRects()].map((box) => Math.round(box.top))).size).toBe(1)
    } finally {
      await browser.viewport(1440, 800)
    }
  })

  it('shows one panel at a time at a phone’s width, and draws no history while it is closed', async () => {
    await browser.viewport(390, 844)
    try {
      const { page, session } = await drawOpen()
      const panel = (title: string) =>
        found(
          () =>
            [...page.querySelectorAll('section')].find(
              (section) => section.querySelector('h2')?.textContent === title,
            ),
          `${title} panel`,
        )
      await vi.waitFor(() => expect(panel('Design').hidden).toBe(false))
      expect(panel('History').hidden).toBe(true)
      expect(panel('History').getBoundingClientRect().height).toBe(0)

      const more = page.querySelector<HTMLElement>('[data-toolbar-part="more"] button')!
      await userEvent.click(more)
      const history = await vi.waitFor(() =>
        found(
          () =>
            [...document.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]')].find((item) =>
              item.textContent?.includes('History'),
            ),
          'History in the more menu',
        ),
      )
      await userEvent.click(history)
      await vi.waitFor(() => expect(panel('History').hidden).toBe(false))
      expect(panel('Design').hidden).toBe(true)
      expect(session.view.getSnapshot().panels).toEqual({
        design: false,
        history: true,
        inspector: true,
      })
      await userEvent.keyboard('{Escape}')
      await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).toBeNull())

      // Closing the history draws it no more, and focus goes to where History is offered.
      await userEvent.click(button('Hide the history')!)
      await vi.waitFor(() => expect(panel('History').hidden).toBe(true))
      expect(panel('Design').hidden).toBe(false)
      await vi.waitFor(() => expect(document.activeElement).toBe(more))
    } finally {
      await browser.viewport(1440, 800)
    }
  })

  it('shows both panels side by side where they fit, and closes the history to nothing', async () => {
    const { page, session } = await drawOpen()
    const history = () =>
      [...page.querySelectorAll('section')].find(
        (section) => section.querySelector('h2')?.textContent === 'History',
      )!
    expect(history().hidden).toBe(true)
    await userEvent.click(commands(page).get('History')!)
    await vi.waitFor(() => expect(history().hidden).toBe(false))
    expect(session.view.getSnapshot().panels).toEqual({
      design: true,
      history: true,
      inspector: true,
    })
    await userEvent.click(button('Hide the history')!)
    await vi.waitFor(() => expect(history().hidden).toBe(true))
    await vi.waitFor(() => expect(document.activeElement).toBe(commands(page).get('History')))
  })

  it('switches the space under the bar between the canvas, a screen and the components', async () => {
    const { page, session } = await drawOpen()
    expect(session.view.getSnapshot().area).toBe('canvas')
    expect(areas(page).get('Canvas')?.getAttribute('aria-checked')).toBe('true')
    expect(page.textContent).toContain('The canvas of Relay')
    await userEvent.click(areas(page).get('Components')!)
    await vi.waitFor(() => expect(session.view.getSnapshot().area).toBe('sheet'))
    expect(page.textContent).not.toContain('The canvas of Relay')
    await userEvent.click(areas(page).get('Screen')!)
    await vi.waitFor(() => expect(page.textContent).toContain('Previewing Relay'))
    await userEvent.click(areas(page).get('Canvas')!)
    await vi.waitFor(() => expect(page.textContent).toContain('The canvas of Relay'))
  })

  it('gives a screen added anywhere a frame on the canvas, in the same step', async () => {
    const { session } = await drawOpen()
    const added = screenFrom(TEMPLATES[0]!, 'Another')
    // The page's own dispatch is the one the slots are handed.
    const dispatched = await new Promise<StudioSlotProps['dispatch']>((resolve) => {
      root?.render(
        <StudioPage
          session={session}
          canvas={({ dispatch }) => {
            resolve(dispatch)
            return null
          }}
        />,
      )
    })
    const result = dispatched([{ type: 'screen.add', screen: added }], { label: 'Add a screen' })
    expect(result.ok).toBe(true)
    const after = state(session).project!
    const framed = after.canvas.frames.filter((frame) => frame.screen === added.id)
    expect(framed).toHaveLength(1)
    expect(session.view.getSnapshot().canvasSelection).toEqual([framed[0]!.id])
    expect(state(session).history.past.at(-1)?.label).toBe('Add a screen')
  })

  it('opens the export of the system from the project menu', async () => {
    await drawOpen()
    await userEvent.click(await projectItem('Export the design system'))
    await vi.waitFor(() =>
      expect(document.querySelector('[role="dialog"]')?.textContent ?? '').toContain('Download'),
    )
  })

  it('offers the project’s fonts, icons and images under the design panel’s Brand files tab', async () => {
    const made = await withProjectFile()
    showSystem(made.session)
    draw({ session: made.session, preview: PreviewProbe })
    await userEvent.click(browser.getByRole('tab', { name: 'Brand files' }))
    await vi.waitFor(() =>
      expect(browser.getByRole('tab', { name: 'Fonts' }).element()).toBeTruthy(),
    )
  })

  it('has no accessibility fault, with no project open and with one open', async () => {
    const { session } = testSession()
    const empty = draw({ session })
    expect(await accessibilityFaults(empty)).toEqual([])
    root?.unmount()
    host?.remove()
    const { page } = await drawOpen()
    await userEvent.click(commands(page).get('History')!)
    expect(await accessibilityFaults(page)).toEqual([])
  })
})
