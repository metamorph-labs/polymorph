import { NO_TEST_FOLDER } from '@polymorph/conformance/engines'
import { accessibilityFaults } from '@polymorph/engine/testing'
import { textOf, toFiles, type Project, type ScreenElement } from '@polymorph/project'
import { Text, toast, Toaster } from '@polymorph/react-ui'
import { setMode } from '@polymorph/theme'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page as browser, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import type { StudioSlotProps } from '../shell/slots'
import { StudioProvider, useProject, useView } from '../state/context'
import type { Session } from '../state/session'
import { cleanUp, folderWithProject, scratch, testSession } from '../state/session.fixture'
import type { StudioView } from '../state/view-store'
import { readBeside, smallProject, writeBeside } from '../storage/project.fixture'
import { StudioPage } from '../StudioPage'
import { OutsideChangesNotice } from './OutsideChangesNotice'
import { OutsideConflictDialog } from './OutsideConflictDialog'

/**
 * A change made to an open project's folder outside Studio, by an agent, git or another app, in a
 * real browser over the stand-in folder: the notice that tells it in words, drawn with Studio's
 * page, and the question it asks where it meets a change Studio has not saved yet.
 */

const SCREEN = 'scr_welcome0'
const FILE = 'screens/welcome-view.json'

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await browser.viewport(1440, 800)
  installThemes()
  setMode('light')
})

afterEach(async () => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
  toast.dismiss()
  await cleanUp()
})

function draw(content: ReactNode): HTMLElement {
  host = document.createElement('main')
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => drawn.render(content))
  return host
}

const state = (session: Session) => session.store.getSnapshot()

/** The element of the welcome screen with `id`. */
function element(project: Project, id: string): ScreenElement {
  const children = project.screens[SCREEN]!.root.children as ScreenElement[]
  return children.find((child) => child.id === id)!
}

/** The welcome screen's file as Studio writes it, for the small project changed by `change`. */
function screenFile(change: (project: Project) => void = () => undefined): string {
  const project = smallProject()
  change(project)
  return textOf(toFiles(project).get(FILE)!)!
}

const label = (text: string) => (project: Project) => {
  element(project, 'n_start000').props = { ...element(project, 'n_start000').props, label: text }
}

/** What the screen on show reads, so a test sees it drawn again. */
function shown(project: Project, view: StudioView): string {
  const screen = view.screen === null ? undefined : project.screens[view.screen]
  if (screen === undefined) return 'No screen on show'
  const start = element(project, 'n_start000')
  const hello = element(project, 'n_hello000')
  return `The button reads “${String(start.props?.['label'])}”, the text “${String(hello.children?.[0])}”, ${String(view.selection.length)} selected`
}

function ScreenSlot({ project, view }: StudioSlotProps) {
  return <Text>{shown(project, view)}</Text>
}

function ScreenProbe() {
  const project = useProject()
  const view = useView()
  return project === null ? null : <Text>{shown(project, view)}</Text>
}

/** A button anywhere in the document, by its words, once it is there. */
const button = (name: string) =>
  vi.waitFor(() => {
    const found = [...document.querySelectorAll<HTMLElement>('button')].find(
      (candidate) =>
        candidate.textContent?.trim() === name || candidate.getAttribute('aria-label') === name,
    )
    if (found === undefined) throw new Error(`There is no button “${name}” yet.`)
    return found
  })

/** A choice in the question, by the words it starts with: the whole card is its label. */
const choice = (name: string) =>
  vi.waitFor(() => {
    const found = [...document.querySelectorAll<HTMLElement>('[role="dialog"] label')].find(
      (candidate) => candidate.textContent?.startsWith(name) === true,
    )
    if (found === undefined) throw new Error(`There is no choice “${name}” yet.`)
    return found
  })

describe('a change made outside Studio, on the page', () => {
  it.skipIf(NO_TEST_FOLDER)(
    'is told in words as one step, the screen on show draws it, and a line shows what it names',
    async () => {
      const handle = await folderWithProject()
      const { session } = testSession({ pickFolder: () => Promise.resolve(handle) })
      await session.openFolder()
      session.view.set({ area: 'screens', screen: SCREEN })
      const page = draw(
        <>
          <StudioPage session={session} preview={ScreenSlot} />
          <StudioProvider session={session} registry={REGISTRY}>
            <OutsideChangesNotice />
          </StudioProvider>
        </>,
      )
      expect(page.textContent).toContain('The button reads “Start”')
      const steps = state(session).history.past.length

      await writeBeside(handle, FILE, screenFile(label('Go ahead')))
      await vi.waitFor(() =>
        expect(document.body.textContent).toContain('Button “Start” now reads “Go ahead”'),
      )
      expect(document.body.textContent).toContain('Changed outside Studio')
      expect(document.body.textContent).toContain('On “Welcome view”')
      expect(page.textContent).toContain(
        'The button reads “Go ahead”, the text “Welcome”, 0 selected',
      )
      expect(state(session).history.past).toHaveLength(steps + 1)
      expect(state(session).history.past.at(-1)?.label).toBe('Changes made outside Studio')
      expect(await accessibilityFaults(document.body)).toEqual([])

      await userEvent.click(await button('Button “Start” now reads “Go ahead”'))
      expect(session.view.getSnapshot().selection).toEqual(['n_start000'])
      expect(page.textContent).toContain('1 selected')

      // Undo takes the change back and writes Studio's version to the folder again.
      await userEvent.click(await button('Undo'))
      await vi.waitFor(() => expect(page.textContent).toContain('The button reads “Start”'))
      await vi.waitFor(async () => expect(await readBeside(handle, FILE)).toBe(screenFile()))
    },
  )

  it.skipIf(NO_TEST_FOLDER)(
    'asks for each thing both changed, writes nothing until the designer chooses, and takes the choice in as one step',
    async () => {
      const handle = await folderWithProject()
      const { session } = testSession(
        { pickFolder: () => Promise.resolve(handle) },
        { saveDelay: 60_000 },
      )
      await session.openFolder()
      session.view.set({ area: 'screens', screen: SCREEN })
      draw(
        <>
          <StudioProvider session={session} registry={REGISTRY}>
            <ScreenProbe />
            <OutsideConflictDialog />
            <OutsideChangesNotice />
          </StudioProvider>
          <Toaster />
        </>,
      )
      // The designer's changes, not saved yet: the button's label and the text.
      const dispatch = (op: Parameters<Session['store']['dispatch']>[0][number]) =>
        session.store.dispatch([op], { label: 'Change' })
      dispatch({
        type: 'element.setProp',
        screen: SCREEN,
        id: 'n_start000',
        name: 'label',
        value: 'Begin',
      })
      dispatch({
        type: 'element.setText',
        screen: SCREEN,
        id: 'n_hello000',
        index: 0,
        text: 'Hi there',
      })
      const steps = state(session).history.past.length

      // Theirs: the button's label too, and the image's description.
      const theirs = screenFile((project) => {
        label('Go')(project)
        element(project, 'n_logo0000').props = {
          ...element(project, 'n_logo0000').props,
          alt: 'Relay logo',
        }
      })
      await writeBeside(handle, FILE, theirs)
      const dialog = await vi.waitFor(() => {
        const found = document.querySelector<HTMLElement>('[role="dialog"]')
        if (found === null) throw new Error('There is no question yet.')
        return found
      })
      expect(dialog.textContent).toContain('Choose what to keep')
      expect(dialog.textContent).toContain('Button “Begin” on “Welcome view”')
      expect(dialog.textContent).toContain('Before: “Start”')
      expect(dialog.textContent).toContain('Label: “Begin”')
      expect(dialog.textContent).toContain('Label: “Go”')
      expect(dialog.textContent).not.toContain('Image')
      expect(await accessibilityFaults(dialog)).toEqual([])

      // Nothing is taken in or written while the question waits.
      expect(document.body.textContent).toContain('The button reads “Begin”, the text “Hi there”')
      expect(state(session).history.past).toHaveLength(steps)
      expect(await readBeside(handle, FILE)).toBe(theirs)

      await userEvent.click(await button('Apply'))
      expect(dialog.textContent).toContain('Choose which version to keep.')
      expect(state(session).outside).not.toBeNull()

      await userEvent.click(await choice('Take theirs'))
      await userEvent.click(await button('Apply'))
      await vi.waitFor(() => expect(state(session).outside).toBeNull())
      expect(document.body.textContent).toContain('The button reads “Go”, the text “Hi there”')
      expect(element(state(session).project!, 'n_logo0000').props?.['alt']).toBe('Relay logo')
      expect(state(session).history.past).toHaveLength(steps + 1)
      expect(state(session).history.past.at(-1)?.label).toBe(
        'Changes made outside Studio, with your choices',
      )
      await vi.waitFor(() =>
        expect(document.body.textContent).toContain('Changed outside Studio, with your choices'),
      )

      expect(await session.save()).toBe(true)
      expect(await readBeside(handle, FILE)).toBe(
        screenFile((project) => {
          label('Go')(project)
          element(project, 'n_logo0000').props = {
            ...element(project, 'n_logo0000').props,
            alt: 'Relay logo',
          }
          element(project, 'n_hello000').children = ['Hi there']
        }),
      )
    },
  )
})

describe('a change that does not make a project yet', () => {
  it.skipIf(NO_TEST_FOLDER)(
    'waits, writes nothing over it, and is taken in once the folder makes a project again',
    async () => {
      const handle = await folderWithProject()
      const { session, notes } = testSession({ pickFolder: () => Promise.resolve(handle) })
      await session.openFolder()
      const steps = state(session).history.past.length
      // An agent half way through writing the screen.
      const half = screenFile(label('Go ahead')).slice(0, 80)
      await writeBeside(handle, FILE, half)
      await vi.waitFor(() => expect(state(session).waiting).not.toBeNull())
      expect(notes.at(-1)?.title).toBe(`The files in ${handle.name} don’t make a project yet`)
      session.store.dispatch([{ type: 'project.rename', name: 'Courier' }], { label: 'Rename' })
      await new Promise((settled) => setTimeout(settled, 200))
      expect(await readBeside(handle, FILE)).toBe(half)

      await writeBeside(handle, FILE, screenFile(label('Go ahead')))
      await vi.waitFor(() => expect(state(session).waiting).toBeNull())
      expect(element(state(session).project!, 'n_start000').props?.['label']).toBe('Go ahead')
      expect(state(session).project?.manifest.name).toBe('Courier')
      expect(state(session).history.past).toHaveLength(steps + 2)
    },
  )

  it.skipIf(NO_TEST_FOLDER)(
    'is written over with the designer’s version when they save',
    async () => {
      const handle = await folderWithProject()
      const { session } = testSession({ pickFolder: () => Promise.resolve(handle) })
      await session.openFolder()
      await writeBeside(handle, FILE, '{"half": ')
      await vi.waitFor(() => expect(state(session).waiting).not.toBeNull())
      expect(await session.save()).toBe(true)
      expect(state(session).waiting).toBeNull()
      expect(await readBeside(handle, FILE)).toBe(screenFile())
    },
  )
})

describe('a project kept in a repository', () => {
  it.skipIf(NO_TEST_FOLDER)(
    'is saved in a folder of its own where the picked folder holds files with a project’s names',
    async () => {
      let picked = await folderWithProject()
      const { session, notes } = testSession({ pickFolder: () => Promise.resolve(picked) })
      await session.openFolder()
      const repository = await scratch()
      await writeBeside(repository, 'assets/images/hero.png', 'The product’s own picture')
      await writeBeside(repository, 'README.md', 'The product')
      picked = repository
      expect(await session.saveToFolder()).toBe(true)
      expect(await readBeside(repository, 'assets/images/hero.png')).toBe(
        'The product’s own picture',
      )
      expect(await readBeside(repository, 'README.md')).toBe('The product')
      expect(await readBeside(repository, 'relay/project.json')).not.toBeNull()
      expect(await readBeside(repository, 'relay/history/.gitignore')).toBe('*\n')
      expect(state(session).place).toEqual({ kind: 'folder', name: 'relay' })
      expect(notes.at(-1)?.title).toBe('Saved in a new folder, relay, inside ' + repository.name)
    },
  )

  it.skipIf(NO_TEST_FOLDER)(
    'never reads, takes in or removes the handoff and the export written beside it',
    async () => {
      const handle = await folderWithProject()
      const { session } = testSession({ pickFolder: () => Promise.resolve(handle) })
      await session.openFolder()
      const steps = state(session).history.past.length
      await writeBeside(handle, 'handoff/README.md', 'For the engineers')
      await writeBeside(handle, 'handoff/screens/welcome-view.json', '{"not":"a screen"}')
      await writeBeside(handle, 'export/tokens.css', ':root {}')
      await new Promise((settled) => setTimeout(settled, 400))
      expect(state(session).history.past).toHaveLength(steps)
      expect(state(session).outside).toBeNull()
      expect(state(session).waiting).toBeNull()
      session.store.dispatch([{ type: 'project.rename', name: 'Courier' }], { label: 'Rename' })
      expect(await session.save()).toBe(true)
      expect(await readBeside(handle, 'handoff/README.md')).toBe('For the engineers')
      expect(await readBeside(handle, 'handoff/screens/welcome-view.json')).toBe(
        '{"not":"a screen"}',
      )
      expect(await readBeside(handle, 'export/tokens.css')).toBe(':root {}')
    },
  )
})
