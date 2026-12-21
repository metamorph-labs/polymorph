import { accessibilityFaults } from '@polymorph/engine/testing'
import { placeOf, type Project, type Screen } from '@polymorph/project'
import { setMode } from '@polymorph/theme'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { installThemes } from '../../../themes'
import { loadStarter } from '../../starter/starter'
import { drawSection, inspect, type Drawn } from '../section.fixture'
import { INSPECTOR_SECTIONS } from '../sections'
import { ShowInSection } from './ShowInSection'
import { StatesSection } from './StatesSection'

/**
 * The states section and the show-in section in a real browser, each drawn by itself over the
 * starter project's inbox: picking the state on show, adding, renaming, duplicating, moving and
 * deleting a state, editing a state's data, choosing the states an element shows in, and
 * accessibility.
 */

const INBOX = 'scr_inbox000'
const DEFAULT = 'st_ic97vaku'
const EMPTY = 'st_f6xk1iqs'
const LOADING = 'st_jlwffxfz'
const SKIP = ['region', 'page-has-heading-one']

let starter: Project
let drawn: Drawn | null = null

beforeAll(async () => {
  await page.viewport(1200, 900)
  installThemes()
  setMode('light')
  starter = await loadStarter()
})

afterEach(() => {
  drawn?.unmount()
  drawn = null
})

const inbox = (project: Project): Screen => project.screens[INBOX] as Screen
const names = (project: Project) => (inbox(project).states ?? []).map((state) => state.name)

function states(project = starter): Drawn {
  drawn = drawSection(StatesSection, project, INBOX)
  return drawn
}

/** Opens a state's row menu and picks an action. */
async function act(state: string, action: string) {
  await userEvent.click(page.getByRole('button', { name: `Actions for the state ${state}` }))
  await userEvent.click(page.getByRole('menuitem', { name: action }))
}

describe('the states section', () => {
  it('shows while the screen is inspected, and not for an element', () => {
    const when = INSPECTOR_SECTIONS.find((section) => section.id === 'states')!.when
    expect(when(inspect(starter, INBOX), starter)).toBe(true)
    expect(when(inspect(starter, INBOX, ['n_tickettb']), starter)).toBe(false)
  })

  it('lists the states, marks the one on show and shows another when it is picked', async () => {
    const { view } = states()
    const list = page.getByRole('list', { name: 'States of Inbox' })
    await expect
      .element(list.getByRole('button', { name: 'Default', exact: true }))
      .toHaveAttribute('aria-current', 'true')
    await userEvent.click(list.getByRole('button', { name: 'Empty', exact: true }))
    expect(view()).toMatchObject({ screen: INBOX, state: EMPTY })
    await expect
      .element(list.getByRole('button', { name: 'Empty', exact: true }))
      .toHaveAttribute('aria-current', 'true')
  })

  it('adds a state with the data of the state on show, and refuses a name another state has', async () => {
    const { project, view, sent } = states()
    await userEvent.click(page.getByRole('button', { name: 'Add a state' }))
    const dialog = page.getByRole('dialog', { name: 'Add a state' })
    const name = dialog.getByRole('textbox', { name: 'Name' })
    await expect.element(name).toHaveValue('New state')
    await userEvent.fill(name, 'empty')
    await userEvent.click(dialog.getByRole('button', { name: 'Add' }))
    await expect
      .element(dialog.getByText('“empty” reads the same as “Empty” in code', { exact: false }))
      .toBeVisible()
    await userEvent.fill(name, 'Full')
    await userEvent.click(dialog.getByRole('button', { name: 'Add' }))
    await vi.waitFor(() =>
      expect(names(project())).toEqual(['Default', 'Empty', 'Loading', 'Full']),
    )
    expect(sent.at(-1)?.details.label).toBe('Add the state “Full”')
    const added = inbox(project()).states!.at(-1)!
    expect(added.data).toEqual(inbox(starter).states![0]!.data)
    expect(view().state).toBe(added.id)
  })

  it('renames, duplicates and moves a state from its row’s menu', async () => {
    const { project } = states()
    await act('Empty', 'Rename')
    const dialog = page.getByRole('dialog', { name: 'Rename the state' })
    await userEvent.fill(dialog.getByRole('textbox', { name: 'Name' }), 'No tickets')
    await userEvent.click(dialog.getByRole('button', { name: 'Rename' }))
    await vi.waitFor(() => expect(names(project())).toEqual(['Default', 'No tickets', 'Loading']))

    await act('Default', 'Duplicate')
    await vi.waitFor(() =>
      expect(names(project())).toEqual(['Default', 'Default copy', 'No tickets', 'Loading']),
    )

    await act('Loading', 'Move up')
    await vi.waitFor(() =>
      expect(names(project())).toEqual(['Default', 'Default copy', 'Loading', 'No tickets']),
    )
  })

  it('deletes a state nothing goes with at once, and asks first when an element goes with it', async () => {
    const table = placeOf(inbox(starter).root, 'n_tickettb')!.node
    const shownOnlyInEmpty: Project = structuredClone(starter)
    ;(placeOf(inbox(shownOnlyInEmpty).root, table.id)!.node as { states?: string[] }).states = [
      EMPTY,
    ]
    const { project, sent } = states(shownOnlyInEmpty)
    await act('Loading', 'Delete')
    await vi.waitFor(() => expect(names(project())).toEqual(['Default', 'Empty']))
    expect(sent.at(-1)?.details.label).toBe('Delete the state “Loading”')

    await act('Empty', 'Delete')
    const confirm = page.getByRole('alertdialog', { name: 'Delete the state “Empty”?' })
    await expect
      .element(
        confirm.getByText(
          'One element shows only in this state and is deleted with it: DataTable.',
        ),
      )
      .toBeVisible()
    await userEvent.click(confirm.getByRole('button', { name: 'Delete' }))
    await vi.waitFor(() => expect(names(project())).toEqual(['Default']))
    expect(placeOf(inbox(project()).root, table.id)).toBeUndefined()
  })

  it('edits the data of the state on show, or of every state', async () => {
    const { project, sent } = states()
    const empty = page.getByRole('switch', { name: 'Is empty' })
    await expect.element(empty).not.toBeChecked()
    await userEvent.click(empty)
    await vi.waitFor(() => expect(inbox(project()).states![0]!.data['isEmpty']).toBe(true))
    expect(sent.at(-1)?.details).toMatchObject({ label: 'Change “Is empty” in “Default”' })
    expect(inbox(project()).states![2]!.data['isEmpty']).toBe(false)

    await userEvent.click(page.getByRole('switch', { name: 'Change every state' }))
    await userEvent.click(page.getByRole('switch', { name: 'Is loading' }))
    await vi.waitFor(() =>
      expect(inbox(project()).states!.map((state) => state.data['isLoading'])).toEqual([
        true,
        true,
        true,
      ]),
    )
    expect(sent.at(-1)?.ops.map((op) => op.type)).toEqual(['state.set', 'state.set', 'state.set'])
  })

  it('starts a value the state leaves out from the sample the canvas shows', async () => {
    const left: Project = structuredClone(starter)
    delete inbox(left).states![0]!.data['tickets']
    const { project } = states(left)
    await expect.element(page.getByText('Not set: the canvas shows sample data.')).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: 'Start Tickets from a sample' }))
    await vi.waitFor(() => {
      const tickets = inbox(project()).states![0]!.data['tickets']
      expect(Array.isArray(tickets) && tickets.length).toBe(3)
    })
    await expect
      .element(page.getByRole('button', { name: 'Start Tickets from a sample' }))
      .not.toBeInTheDocument()
  })

  it('offers a screen with no states its first, named Default', async () => {
    const bare: Project = structuredClone(starter)
    bare.screens[INBOX] = { ...inbox(bare), states: [] }
    const { project } = states(bare)
    await expect.element(page.getByText('One look so far')).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: 'Add a state' }))
    const dialog = page.getByRole('dialog', { name: 'Add a state' })
    await expect.element(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue('Default')
    await userEvent.click(dialog.getByRole('button', { name: 'Add' }))
    await vi.waitFor(() => expect(names(project())).toEqual(['Default']))
  })

  it('has no accessibility faults, with its dialog open too', async () => {
    const { host } = states()
    expect(await accessibilityFaults(host, { skip: SKIP })).toEqual([])
    await userEvent.click(page.getByRole('button', { name: 'Add a state' }))
    await expect.element(page.getByRole('dialog', { name: 'Add a state' })).toBeVisible()
    expect(await accessibilityFaults(document.body, { skip: SKIP })).toEqual([])
  }, 60_000)
})

describe('the show-in section', () => {
  it('shows for an element of a screen with states, and not for its root', () => {
    const when = INSPECTOR_SECTIONS.find((section) => section.id === 'show-in')!.when
    expect(when(inspect(starter, INBOX, ['n_tickettb']), starter)).toBe(true)
    expect(when(inspect(starter, INBOX, [inbox(starter).root.id]), starter)).toBe(false)
    expect(when(inspect(starter, INBOX), starter)).toBe(false)
  })

  it('writes the states an element shows in, keeps the last one, and returns it to every state', async () => {
    drawn = drawSection(ShowInSection, starter, INBOX, ['n_tickettb'], { state: LOADING })
    const { project, sent } = drawn
    const element = () =>
      placeOf(inbox(project()).root, 'n_tickettb')!.node as { states?: string[] }
    await userEvent.click(page.getByRole('checkbox', { name: 'Default' }))
    await vi.waitFor(() => expect(element().states).toEqual([EMPTY, LOADING]))
    await expect.element(page.getByText('Shown in 2 of 3 states.')).toBeVisible()

    await userEvent.click(page.getByRole('button', { name: 'Only in “Loading”' }))
    await vi.waitFor(() => expect(element().states).toEqual([LOADING]))
    await expect.element(page.getByRole('checkbox', { name: 'Loading' })).toBeDisabled()
    expect(sent.at(-1)?.details.label).toBe('Show DataTable only in “Loading”')

    await userEvent.click(page.getByRole('button', { name: 'Show in every state' }))
    await vi.waitFor(() => expect(element().states).toBeUndefined())
    expect(inbox(project()).states?.map((state) => state.id)).toEqual([DEFAULT, EMPTY, LOADING])
    expect(await accessibilityFaults(drawn.host, { skip: SKIP })).toEqual([])
  }, 60_000)
})
