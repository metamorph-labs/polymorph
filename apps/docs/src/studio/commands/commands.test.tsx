import { accessibilityFaults } from '@polymorph/engine/testing'
import { toast, Tour } from '@polymorph/react-ui'
import { setMode } from '@polymorph/theme'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { page as browser, userEvent } from 'vitest/browser'

import GUIDE from '../../../../../docs/studio.md?raw'
import { installThemes } from '../../themes'
import { CANVAS_COMMANDS } from '../canvas/commands'
import { screenTitle } from '../screen/names'
import { PAGE_COMMANDS, VIEW_USES } from '../shell/commands'
import { chordsWords, chordText, pressed, type Chord } from '../shell/keys'
import type { StudioSlotProps } from '../shell/slots'
import type { Session } from '../state/session'
import { cleanUp, testSession, withProjectFile } from '../state/session.fixture'
import { StudioPage, type StudioPageProps } from '../StudioPage'
import { VIEW_COMMANDS } from '../views/commands'
import { everyUse, keyGroups, keysTable, SEARCH_USES } from './catalogue'
import { closeSearch } from './search-store'
import { forgetTour, TOUR_KEY, TOUR_TARGETS, tourSteps } from './tour'

/**
 * The command search, the Keys dialog and the first-time tour on Studio's page, in a real
 * browser; and the law that every key the page takes is one the Keys dialog lists and the guide
 * writes down. The canvas is a probe, as in `StudioPage.test.tsx`, so the canvas's own keys are
 * left to `canvas/CanvasArea.test.tsx`.
 */

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await browser.viewport(1440, 800)
  installThemes()
  setMode('light')
})

beforeEach(() => forgetTour())

afterEach(async () => {
  closeSearch()
  root?.unmount()
  host?.remove()
  root = null
  host = null
  toast.dismiss()
  forgetTour()
  await cleanUp()
})

/** A stand-in for the canvas, which names the tour's canvas step as the real one does. */
function CanvasProbe({ project, view }: StudioSlotProps) {
  return (
    <Tour.Target name={TOUR_TARGETS.canvas}>
      <p>{`The canvas of ${project.manifest.name}, ${String(view.canvasSelection.length)} selected`}</p>
    </Tour.Target>
  )
}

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

/** Takes the page away, as closing the tab does. */
function undraw() {
  root?.unmount()
  host?.remove()
  root = null
  host = null
}

/**
 * The page over a session with the small project open from a project file, on the canvas. A file
 * opens on every engine, and where the project is kept does not count here.
 */
async function drawOpen(props: StudioPageProps = {}) {
  const made = await withProjectFile()
  made.session.view.set({ area: 'canvas', canvasSelection: [] })
  const page = draw({ session: made.session, ...props })
  return { page, ...made }
}

const state = (session: Session) => session.store.getSnapshot()

/** What `find` finds, once it finds it: it throws until then, so `vi.waitFor` tries again. */
function found<T>(find: () => T | null | undefined, what: string): T {
  const thing = find()
  if (thing === null || thing === undefined) throw new Error(`There is no ${what} yet.`)
  return thing
}

/** A dialog, by the title that names it. */
function dialogNamed(name: string): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].find((dialog) => {
    const title = dialog.getAttribute('aria-labelledby')
    return title !== null && document.getElementById(title)?.textContent === name
  })
}

/** What each key in the Keys dialog does, in its order. */
const terms = (dialog: HTMLElement) =>
  [...dialog.querySelectorAll('tbody tr')].map((row) => row.firstElementChild?.textContent)

const search = () => dialogNamed('Find a command')
const keysDialog = () => dialogNamed('Keyboard keys')
const tour = () => document.querySelector<HTMLElement>('[role="dialog"][data-step]')

/** A button anywhere in the document, by its name. */
function button(name: string): HTMLButtonElement | undefined {
  return [...document.querySelectorAll('button')].find(
    (candidate) => candidate.textContent === name || candidate.getAttribute('aria-label') === name,
  )
}

/** A menu item, by its words, once its menu is open. */
const menuItem = (name: string) =>
  vi.waitFor(() =>
    found(
      () =>
        [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) =>
          item.textContent?.startsWith(name),
        ),
      `menu item “${name}”`,
    ),
  )

/** The search's options: each one's words, its key, and whether it can be chosen. */
function options() {
  return [...document.querySelectorAll<HTMLElement>('[role="option"]')].map((option) => {
    const key = option.querySelector('kbd')?.textContent ?? null
    const words = (option.textContent ?? '').slice(0, key === null ? undefined : -key.length)
    return {
      option,
      words,
      key,
      disabled: option.getAttribute('aria-disabled') === 'true',
    }
  })
}

/** The option with these words, once the search lists it. */
const option = (words: string) =>
  vi.waitFor(() => found(() => options().find((each) => each.words === words), `“${words}”`))

/** Opens the search with its key, and types `query` into it. */
async function find(query: string) {
  if (search() === undefined) {
    await userEvent.keyboard('{Control>}k{/Control}')
    await vi.waitFor(() => found(search, 'command search'))
  }
  const field = await vi.waitFor(() =>
    found(() => search()?.querySelector('input'), 'search field'),
  )
  await userEvent.clear(field)
  if (query !== '') await userEvent.type(field, query)
}

/** The key as a menu writes it here. */
const hint = (chord: Chord) => chordText(chord)

describe('the command search', () => {
  it('opens on Command or Control with K and from Help, and closes on Escape', async () => {
    const { page } = await drawOpen()
    await userEvent.keyboard('{Control>}k{/Control}')
    const dialog = await vi.waitFor(() => found(search, 'command search'))
    expect(document.activeElement).toBe(dialog.querySelector('input'))
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(search()).toBeUndefined())

    await userEvent.click(button('Help')!)
    const item = await menuItem('Find a command…')
    expect(item.textContent).toBe(`Find a command…${hint(SEARCH_USES.find.keys[0])}`)
    await userEvent.click(item)
    await vi.waitFor(() => found(search, 'command search'))
    // The key closes it again.
    await userEvent.keyboard('{Control>}k{/Control}')
    await vi.waitFor(() => expect(search()).toBeUndefined())
    expect(page.textContent).toContain('The canvas of Relay')
  })

  it('finds the bar’s commands, Play and the agent by everyday words, with their keys', async () => {
    await drawOpen()
    await find('tokens')
    expect((await option('Export the design system…')).key).toBeNull()
    await find('back')
    expect((await option('Undo')).key).toBe(hint({ key: 'z', mod: true }))
    await find('keep')
    expect((await option('Save')).key).toBe(hint({ key: 's', mod: true }))
    await find('prototype')
    await option('Play')
    await find('dev mode')
    expect((await option('Handoff')).key).toBe(hint({ key: 'd', shift: true }))
    await find('ai')
    await option('Connect an agent')
    await find('shortcuts')
    expect((await option('Keyboard keys')).key).toBe(hint({ key: '?', shift: 'either' }))
    await find('onboarding')
    await option('Show the tour')
  })

  it('finds the canvas’s commands and a selected frame’s, and runs one once it has closed', async () => {
    const { session, page } = await drawOpen()
    session.view.set({ canvasSelection: ['frm_welcome0'] })
    await find('dup')
    const duplicate = await option('Duplicate the selected frames')
    expect(duplicate.key).toBe(hint({ key: 'd', mod: true }))
    expect(duplicate.disabled).toBe(false)
    await find('flow next')
    expect((await option('List the arrows that leave the selected frame')).key).toBe(
      hint({ key: 'f' }),
    )
    await find('tablet')
    await option('Show beside it on a tablet')
    await find('picture')
    await option('Save as picture…')
    await find('play from')
    await option('Play from here')
    await find('align left')
    expect((await option('Line up their left edges')).disabled).toBe(true)

    await find('dup')
    await userEvent.click((await option('Duplicate the selected frames')).option)
    await vi.waitFor(() => expect(search()).toBeUndefined())
    await vi.waitFor(() => expect(state(session).project?.canvas.frames).toHaveLength(2))
    expect(state(session).history.past.at(-1)?.label).toMatch(/^Duplicate/)
    // The frame it added is selected.
    await vi.waitFor(() => expect(page.textContent).toContain('1 selected'))
    expect(session.view.getSnapshot().canvasSelection).not.toEqual(['frm_welcome0'])
  })

  it('finds a screen’s commands and the inspector’s on the Screen area', async () => {
    const errors = vi.spyOn(console, 'error')
    const { session, page } = await drawOpen()
    session.view.set({ area: 'screens', screen: 'scr_welcome0', selection: ['n_start000'] })
    await find('')
    // Nothing typed: only what can be run here, the screen's first.
    const listed = options()
    expect(listed.every((each) => !each.disabled)).toBe(true)
    expect(listed.map((each) => each.words)).toContain('Play from this screen')
    expect(listed.map((each) => each.words)).not.toContain('Duplicate the selected frames')

    await find('copy screen')
    await option('Duplicate this screen')
    await find('dup')
    expect((await option('Duplicate what is selected')).key).toBe(hint({ key: 'd', mod: true }))
    await find('ungroup')
    expect((await option('Ungroup it, keeping what it holds in its place')).key).toBe(
      hint({ key: 'g', mod: true, shift: true }),
    )
    await find('dark')
    await option('Show it in dark')
    await find('rtl')
    await option('Show it right to left')
    await find('dup frames')
    // The canvas's command is listed once a person looks for it, and cannot be chosen here.
    expect((await option('Duplicate the selected frames')).disabled).toBe(true)

    // Every command that can be run here at once, the selection's and the screen's: each has a
    // name of its own.
    await find('')
    expect(options().length).toBeGreaterThan(20)
    expect(errors.mock.calls.flat().join(' ')).not.toContain('same key')
    errors.mockRestore()

    await find('dark')
    await userEvent.click((await option('Show it in dark')).option)
    await vi.waitFor(() => expect(session.view.getSnapshot().mode).toBe('dark'))
    expect(page.textContent).toContain('Relay')
  })

  it('goes to a screen by its name', async () => {
    const { session } = await drawOpen()
    const name = screenTitle('WelcomeView')
    await find(name.split(' ')[0]!)
    await userEvent.click((await option(`Show “${name}”`)).option)
    await vi.waitFor(() => expect(session.view.getSnapshot().area).toBe('screens'))
    expect(session.view.getSnapshot().screen).toBe('scr_welcome0')
  })

  it('says when nothing matches, and is named and usable by keyboard alone', async () => {
    const { session } = await drawOpen()
    await find('zzzz')
    await vi.waitFor(() =>
      expect(search()?.textContent ?? '').toContain('No command matches those words.'),
    )
    await find('dark')
    expect(await accessibilityFaults(search()!)).toEqual([])
    // Down and Enter choose the first match, from the keyboard.
    session.view.set({ area: 'screens', screen: 'scr_welcome0' })
    await find('dark')
    await option('Show it in dark')
    await userEvent.keyboard('{ArrowDown}{Enter}')
    await vi.waitFor(() => expect(session.view.getSnapshot().mode).toBe('dark'))
  })
})

describe('the Keys dialog', () => {
  it('opens on ? and from Help, and lists every key under where it works', async () => {
    await drawOpen()
    await userEvent.keyboard('?')
    const dialog = await vi.waitFor(() => found(keysDialog, 'Keys dialog'))
    const headings = [...dialog.querySelectorAll('h3')].map((heading) => heading.textContent)
    expect(headings).toEqual(keyGroups().map((group) => group.title))
    expect(terms(dialog)).toEqual(
      keyGroups().flatMap((group) => group.uses.map((use) => use.label)),
    )
    // Each group is a table named by its place.
    expect([...dialog.querySelectorAll('caption')].map((caption) => caption.textContent)).toEqual(
      keyGroups().map((group) => group.title),
    )
    // Each key is drawn on its caps, alternatives with "or" between them.
    const redo = [...dialog.querySelectorAll('tbody tr')].find(
      (row) => row.firstElementChild?.textContent === 'Redo',
    )!
    expect(redo.querySelectorAll('kbd').length).toBeGreaterThanOrEqual(5)
    expect(redo.lastElementChild?.textContent).toContain(' or ')
    // A set of arrow keys is drawn one arrow to a cap.
    const move = [...dialog.querySelectorAll('tbody tr')].find(
      (row) => row.firstElementChild?.textContent === 'Move between frames, in reading order',
    )!
    expect([...move.querySelectorAll('kbd')].map((cap) => cap.textContent)).toEqual([
      '↑',
      '↓',
      '←',
      '→',
    ])
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(keysDialog()).toBeUndefined())

    await userEvent.click(button('Help')!)
    await userEvent.click(await menuItem('Keyboard keys'))
    await vi.waitFor(() => found(keysDialog, 'Keys dialog'))
  })

  it('narrows the keys to those that match what is typed', async () => {
    await drawOpen()
    await userEvent.keyboard('?')
    const dialog = await vi.waitFor(() => found(keysDialog, 'Keys dialog'))
    const field = dialog.querySelector('input')!
    await userEvent.type(field, 'zoom')
    await vi.waitFor(() => {
      expect(terms(dialog)).toEqual([
        'See every frame',
        'Zoom to what is selected',
        'Zoom in',
        'Zoom out',
        'Zoom to 100%',
      ])
    })
    await userEvent.clear(field)
    await userEvent.type(field, 'play')
    await vi.waitFor(() =>
      expect([...dialog.querySelectorAll('h3')].map((heading) => heading.textContent)).toEqual([
        'In Play',
      ]),
    )
    await userEvent.clear(field)
    await userEvent.type(field, 'xylophone')
    await vi.waitFor(() => expect(dialog.textContent).toContain('No key matches “xylophone”.'))
    expect(await accessibilityFaults(dialog)).toEqual([])
  })

  it('leaves ? to a field being typed in', async () => {
    await drawOpen()
    await userEvent.click(button('Rename the project')!)
    const field = await vi.waitFor(() =>
      found(() => document.querySelector<HTMLInputElement>('main input'), 'name field'),
    )
    await userEvent.type(field, '?')
    expect(field.value).toContain('?')
    expect(keysDialog()).toBeUndefined()
  })
})

describe('the first-time tour', () => {
  it('shows the first time a project is open, and not when Studio opens again once skipped', async () => {
    await drawOpen({ tour: true })
    const shown = await vi.waitFor(() => found(tour, 'tour'), { timeout: 3000 })
    expect(shown.getAttribute('data-step')).toBe('design')
    expect(localStorage.getItem(TOUR_KEY)).toBe('seen')
    await userEvent.click(button('Skip the tour')!)
    await vi.waitFor(() => expect(tour()).toBeNull())

    // Studio opens again, as in a new tab of the same browser.
    undraw()
    await drawOpen({ tour: true })
    await new Promise((done) => setTimeout(done, 800))
    expect(tour()).toBeNull()
  })

  it('is remembered once shown, even when the page closes on its first step', async () => {
    await drawOpen({ tour: true })
    await vi.waitFor(() => found(tour, 'tour'), { timeout: 3000 })
    undraw()
    await drawOpen({ tour: true })
    await new Promise((done) => setTimeout(done, 800))
    expect(tour()).toBeNull()
  })

  it('waits for no project, and shows nothing while none is open', async () => {
    const { session } = testSession()
    draw({ session, tour: true })
    await new Promise((done) => setTimeout(done, 800))
    expect(tour()).toBeNull()
    expect(localStorage.getItem(TOUR_KEY)).toBeNull()
  })

  it('goes through every step by keyboard, points at its part, and Escape closes it', async () => {
    await drawOpen({ tour: true })
    await vi.waitFor(() => found(tour, 'tour'), { timeout: 3000 })
    const steps = tourSteps()
    for (const [index, step] of steps.entries()) {
      const shown = await vi.waitFor(() => {
        const current = found(tour, 'tour')
        expect(current.getAttribute('data-step')).toBe(step.id)
        return current
      })
      expect(shown.textContent).toContain(step.title)
      expect(shown.textContent).toContain(`${String(index + 1)} of ${String(steps.length)}`)
      // The part the step points at is on the page.
      expect(document.querySelector(`[data-tour-target="${step.target!}"]`)).not.toBeNull()
      if (index === 1) expect(await accessibilityFaults(shown)).toEqual([])
      if (index < steps.length - 1) {
        const next = [...shown.querySelectorAll('button')].find(
          (each) => each.textContent === 'Next',
        )!
        next.focus()
        await userEvent.keyboard('{Enter}')
      }
    }
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() => expect(tour()).toBeNull())
  })

  it('shows again from its first step through Help, and Done ends it', async () => {
    await drawOpen()
    await new Promise((done) => setTimeout(done, 400))
    // A page handed a session shows no tour by itself unless it says so.
    expect(tour()).toBeNull()
    await userEvent.click(button('Help')!)
    await userEvent.click(await menuItem('Show the tour'))
    const shown = await vi.waitFor(() => found(tour, 'tour'))
    expect(shown.getAttribute('data-step')).toBe('design')
    for (let step = 1; step < tourSteps().length; step += 1) {
      await userEvent.click(button('Next')!)
    }
    await vi.waitFor(() => expect(button('Done')).toBeDefined())
    await userEvent.click(button('Done')!)
    await vi.waitFor(() => expect(tour()).toBeNull())
  })
})

describe('the keys law', () => {
  it('passes a list’s command only the keys its uses name', () => {
    for (const command of [...PAGE_COMMANDS, ...CANVAS_COMMANDS]) {
      expect(command.uses.length, command.id).toBeGreaterThan(0)
      for (const use of command.uses) expect(use.keys.length, use.id).toBeGreaterThan(0)
    }
  })

  it('names each use once in its place', () => {
    const uses = everyUse()
    const named = uses.map((use) => `${use.place} ${use.id}`)
    expect(new Set(named).size).toBe(named.length)
    const labels = keyGroups().flatMap((group) =>
      group.uses.map((use) => `${group.place} ${use.label}`),
    )
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('takes no key the browser or the operating system keeps', () => {
    const kept = ['w', 't', 'n', 'q', 'l', 'r', 'h', 'm', 'p', 'o', 'f', 'j', 'u', 'Tab', '`']
    for (const use of everyUse()) {
      for (const chord of use.keys) {
        if (chord.mod !== true) continue
        for (const key of kept) {
          for (const shift of [false, true]) {
            const keys = {
              key,
              metaKey: true,
              ctrlKey: false,
              shiftKey: shift,
              altKey: false,
            }
            expect(pressed(keys, chord), `${use.label}: ${chordText(chord, true)}`).toBe(false)
          }
        }
      }
    }
  })

  it('gives the views the keys their own list names', () => {
    for (const command of VIEW_COMMANDS) {
      const use = VIEW_USES.find((each) => each.id === command.id)
      expect(use === undefined ? undefined : chordsWords(use.keys), command.id).toBe(command.keys)
    }
  })

  it('writes every key in the guide as the Keys dialog lists it', () => {
    for (const group of keyGroups()) {
      expect(GUIDE, group.title).toContain(`### ${group.title}\n\n${keysTable(group)}\n`)
    }
  })
})
