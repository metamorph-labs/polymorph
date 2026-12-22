import { accessibilityFaults } from '@polymorph/engine/testing'
import {
  formAround,
  placeOf,
  type Project,
  type Screen,
  type ScreenElement,
} from '@polymorph/project'
import { setMode } from '@polymorph/theme'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { installThemes } from '../../../themes'
import { loadStarter } from '../../starter/starter'
import { Inspector } from '../Inspector'
import { drawSection, type Drawn } from '../section.fixture'
import { DataListSection } from './DataListSection'
import { RepeatSection } from './RepeatSection'

/**
 * A screen's data as a designer changes it in the inspector, in a real browser: added, renamed and
 * taken out for the screen; shown in a field and let go of; an element drawn for each item of a
 * list made from its words; and one shown by a value of the data. The rebuild law
 * (`../../rebuild/`) makes whole screens with the same controls.
 */

const INBOX = 'scr_inbox000'
const BUTTON = 'n_7ugzikga'
const SKIP = ['region', 'page-has-heading-one']

let starter: Project
let drawn: Drawn | null = null

beforeAll(async () => {
  await page.viewport(1200, 1000)
  installThemes()
  setMode('light')
  starter = await loadStarter()
})

afterEach(() => {
  drawn?.unmount()
  drawn = null
})

const inbox = (project: Project): Screen => project.screens[INBOX] as Screen
const names = (project: Project) => inbox(project).inputs.map((input) => input.name)
const element = (project: Project, id: string) =>
  placeOf(inbox(project).root, id)!.node as ScreenElement

const list = () => (drawn = drawSection(DataListSection, starter, INBOX))
const repeat = (id: string, project = starter) =>
  (drawn = drawSection(RepeatSection, project, INBOX, [id]))
const inspector = (id: string, project = starter) =>
  (drawn = drawSection(Inspector, project, INBOX, [id], { selection: [id] }))

const press = (name: string) => userEvent.click(page.getByRole('button', { name, exact: true }))
const pick = (name: string) => userEvent.click(page.getByRole('menuitem', { name, exact: true }))

describe('the screen’s data and actions', () => {
  it('adds a list with its fields, and refuses a name the screen has', async () => {
    const { project } = list()
    await press('Add data')
    const dialog = page.getByRole('dialog', { name: 'Add data' })
    const name = dialog.getByRole('textbox', { name: 'Name', exact: true })
    await userEvent.fill(name, 'Tickets')
    await userEvent.click(dialog.getByRole('button', { name: 'Add', exact: true }))
    await expect
      .element(dialog.getByText('This screen has something by this name already.'))
      .toBeVisible()
    await userEvent.fill(name, 'Saved views')
    await userEvent.click(dialog.getByRole('combobox', { name: 'Kind' }))
    await userEvent.click(page.getByRole('option', { name: 'List with fields' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Add a field' }))
    await userEvent.fill(dialog.getByRole('textbox', { name: 'Name of field 2' }), 'Is shared')
    await userEvent.click(dialog.getByRole('combobox', { name: 'Kind of field 2' }))
    await userEvent.click(page.getByRole('option', { name: 'Yes or no' }))
    expect(await accessibilityFaults(document.body, { skip: SKIP })).toEqual([])
    await userEvent.click(dialog.getByRole('button', { name: 'Add', exact: true }))
    await vi.waitFor(() =>
      expect(inbox(project()).inputs.at(-1)).toEqual({
        name: 'savedViews',
        type: '{ title: string; isShared: boolean }[]',
      }),
    )
  }, 60_000)

  it('renames data where the screen reads it, and takes out only what nothing uses', async () => {
    const { project, host } = list()
    await userEvent.click(page.getByRole('button', { name: /^Data \(/ }))
    expect(await accessibilityFaults(host, { skip: SKIP })).toEqual([])
    await press('Actions for Is loading')
    await expect
      .element(page.getByRole('menuitem', { name: 'Take out (in use)' }))
      .toHaveAttribute('aria-disabled', 'true')
    await pick('Change')
    const dialog = page.getByRole('dialog', { name: 'Change “Is loading”' })
    await userEvent.fill(dialog.getByRole('textbox', { name: 'Name', exact: true }), 'Is busy')
    await userEvent.click(dialog.getByRole('button', { name: 'Save' }))
    await vi.waitFor(() => expect(names(project())).toContain('isBusy'))
    expect(element(project(), 'n_tickettb').props?.['loading']).toEqual({ $: 'isBusy' })
  }, 60_000)
})

describe('a field that shows data', () => {
  it('makes new data from what it shows, and keeps the words when it lets go', async () => {
    const { project } = inspector(BUTTON)
    const words = element(starter, BUTTON).props?.['label'] as string
    await press('Show data in Label')
    await pick('New data…')
    const dialog = page.getByRole('dialog', { name: 'Add data' })
    await userEvent.fill(dialog.getByRole('textbox', { name: 'Name' }), 'Main action')
    await userEvent.click(dialog.getByRole('button', { name: 'Add', exact: true }))
    await vi.waitFor(() =>
      expect(element(project(), BUTTON).props?.['label']).toEqual({ $: 'mainAction' }),
    )
    // Every state starts with the words the button had, so the screen looks as it did.
    expect(inbox(project()).states?.every((state) => state.data['mainAction'] === words)).toBe(true)
    await userEvent.click(page.getByRole('combobox', { name: 'Label' }))
    await userEvent.click(page.getByRole('option', { name: 'A value of its own' }))
    await vi.waitFor(() => expect(element(project(), BUTTON).props?.['label']).toBe(words))
  }, 60_000)

  it('runs another action, or none', async () => {
    const { project } = inspector(BUTTON)
    const event = page.getByRole('combobox', { name: 'Runs when pressed' })
    await userEvent.click(event)
    await userEvent.click(page.getByRole('option', { name: 'Clear filters' }))
    await vi.waitFor(() =>
      expect(element(project(), BUTTON).props?.['onClick']).toEqual({ $: 'onClearFilters' }),
    )
    await userEvent.click(event)
    await userEvent.click(page.getByRole('option', { name: 'Nothing' }))
    await vi.waitFor(() => expect(element(project(), BUTTON).props).not.toHaveProperty('onClick'))
  })
})

describe('how often an element is drawn', () => {
  const STAT = 'n_41ealv92'

  it('is once for each item of a list made from its words, and once again', async () => {
    const { project } = repeat(BUTTON)
    await userEvent.click(page.getByRole('combobox', { name: 'Repeat for each' }))
    await userEvent.click(page.getByRole('option', { name: 'Item of Status options' }))
    await vi.waitFor(() =>
      expect(formAround(inbox(project()).root, BUTTON)).toMatchObject({
        form: { $each: 'statusOptions', as: 'statusOption' },
      }),
    )
    const name = page.getByRole('textbox', { name: 'Each item is called' })
    await userEvent.fill(name, 'Choice')
    await userEvent.tab()
    await vi.waitFor(() =>
      expect(formAround(inbox(project()).root, BUTTON)).toMatchObject({ form: { as: 'choice' } }),
    )
    await press('Stop repeating')
    await vi.waitFor(() => expect(formAround(inbox(project()).root, BUTTON)).toBeUndefined())
  })

  it('follows a value, with a copy for the other value and nothing again', async () => {
    const { project, view, host } = repeat(STAT)
    await userEvent.click(page.getByRole('combobox', { name: 'Show when' }))
    await userEvent.click(page.getByRole('option', { name: 'Is empty is no' }))
    const form = () => formAround(inbox(project()).root, STAT)
    await vi.waitFor(() => expect(form()).toMatchObject({ kind: 'choose', value: 'false' }))
    await press('Actions for Yes')
    await pick('Show a copy of this Stat')
    await vi.waitFor(() =>
      expect(Object.keys((form() as { form: { cases: object } }).form.cases)).toEqual([
        'false',
        'true',
      ]),
    )
    expect(view().selection).toHaveLength(1)
    expect(await accessibilityFaults(host, { skip: SKIP })).toEqual([])
    await press('Actions for Yes')
    await pick('Show nothing then')
    await vi.waitFor(() =>
      expect(Object.keys((form() as { form: { cases: object } }).form.cases)).toEqual(['false']),
    )
    await press('Always show this Stat')
    await vi.waitFor(() => expect(form()).toBeUndefined())
  }, 60_000)
})
