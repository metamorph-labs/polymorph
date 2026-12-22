import { accessibilityFaults } from '@polymorph/engine/testing'
import { placeOf, type Project, type Screen } from '@polymorph/project'
import { setMode } from '@polymorph/theme'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { installThemes } from '../../../themes'
import { loadStarter } from '../../starter/starter'
import { drawSection, inspect, type Drawn } from '../section.fixture'
import { INSPECTOR_SECTIONS } from '../sections'
import { DataSection } from './DataSection'

/**
 * The data section in a real browser, drawn by itself over the starter project's inbox: a table's
 * rows edited in a grid, each cell by its column's type, a value bound to a path inside the
 * screen's data, options a select holds itself, a switch for a value that is true or false, and
 * accessibility with the grid open.
 */

const INBOX = 'scr_inbox000'
const DEFAULT = 'st_ic97vaku'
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
const stateData = (project: Project, id = DEFAULT) =>
  inbox(project).states!.find((state) => state.id === id)!.data

function data(element: string, project = starter, state = DEFAULT): Drawn {
  drawn = drawSection(DataSection, project, INBOX, [element], { state })
  return drawn
}

describe('the data section', () => {
  it('shows for an element that takes data, and not for one whose props are words or actions', () => {
    const when = INSPECTOR_SECTIONS.find((section) => section.id === 'data')!.when
    const of = (ids: string[]) => when(inspect(starter, INBOX, ids), starter)
    expect(of(['n_tickettb'])).toBe(true)
    expect(of(['n_41ealv92'])).toBe(true)
    expect(of(['n_ixrv0si7'])).toBe(false)
    expect(of([])).toBe(false)
  })

  it('edits a table’s rows in a grid, each cell by its column’s type', async () => {
    const { project, sent } = data('n_tickettb')
    const rows = () => stateData(project())['tickets'] as Record<string, unknown>[]
    const count = rows().length
    await expect.element(page.getByText(`${count} rows`, { exact: false }).first()).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: 'Edit the rows of data' }))
    const dialog = page.getByRole('dialog', { name: 'Rows of data' })
    const subject = dialog.getByRole('textbox', { name: 'subject, row 1' })
    await userEvent.fill(subject, 'Refund for order 1042')
    await vi.waitFor(() => expect(rows()[0]!['subject']).toBe('Refund for order 1042'))
    // One typed edit is one step of undo: each keystroke's change carries the same tag.
    const tags = new Set(sent.map((each) => each.details.tag))
    expect(tags.size).toBe(1)
    expect(sent.at(-1)?.details.label).toBe('Change “Data” in “Default”')

    await userEvent.click(dialog.getByRole('button', { name: 'Add a row' }))
    await vi.waitFor(() => expect(rows()).toHaveLength(count + 1))
    await userEvent.click(dialog.getByRole('button', { name: 'Actions for row 1' }))
    await userEvent.click(page.getByRole('menuitem', { name: 'Move down' }))
    await vi.waitFor(() => expect(rows()[1]!['subject']).toBe('Refund for order 1042'))
    await userEvent.click(dialog.getByRole('button', { name: 'Actions for row 2' }))
    await userEvent.click(page.getByRole('menuitem', { name: 'Remove' }))
    await vi.waitFor(() => expect(rows()).toHaveLength(count))
    expect(rows().some((row) => row['subject'] === 'Refund for order 1042')).toBe(false)
    // The other states keep their own rows.
    expect(stateData(project(), LOADING)['tickets']).toEqual(stateData(starter, LOADING)['tickets'])
  })

  it('writes a value bound to a path inside the screen’s data, and a switch’s true or false', async () => {
    const { project } = data('n_41ealv92')
    const value = page.getByRole('textbox', { name: 'value' })
    await userEvent.fill(value, '21')
    await vi.waitFor(() =>
      expect((stateData(project())['summary'] as { open: { value: string } }).open.value).toBe(
        '21',
      ),
    )
    drawn?.unmount()
    const table = data('n_tickettb')
    await userEvent.click(page.getByRole('switch', { name: 'loading' }))
    await vi.waitFor(() => expect(stateData(table.project())['isLoading']).toBe(true))
  })

  it('writes options a select holds itself into the select, the same in every state', async () => {
    const own: Project = structuredClone(starter)
    const select = placeOf(inbox(own).root, 'n_7nxp475r')!.node as {
      props: Record<string, unknown>
    }
    select.props['options'] = [
      { $object: { label: 'Open', value: 'open' } },
      { $object: { label: 'Closed', value: 'closed' } },
    ]
    const { project, sent } = data('n_7nxp475r', own)
    await expect.element(page.getByText('The same in every state.')).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: 'Edit the rows of options' }))
    const dialog = page.getByRole('dialog', { name: 'Rows of options' })
    await expect.element(dialog.getByRole('columnheader', { name: 'label' })).toBeVisible()
    await expect
      .element(dialog.getByRole('columnheader', { name: 'options' }))
      .not.toBeInTheDocument()
    await userEvent.fill(dialog.getByRole('textbox', { name: 'label, row 2' }), 'Done')
    await vi.waitFor(() =>
      expect(
        (placeOf(inbox(project()).root, 'n_7nxp475r')!.node as { props: Record<string, unknown> })
          .props['options'],
      ).toEqual([
        { $object: { label: 'Open', value: 'open' } },
        { $object: { label: 'Done', value: 'closed' } },
      ]),
    )
    expect(sent.at(-1)?.ops[0]?.type).toBe('element.setProp')
  })

  it('has no accessibility faults, with the grid open too', async () => {
    const { host } = data('n_tickettb')
    expect(await accessibilityFaults(host, { skip: SKIP })).toEqual([])
    await userEvent.click(page.getByRole('button', { name: 'Edit the rows of data' }))
    await expect.element(page.getByRole('dialog', { name: 'Rows of data' })).toBeVisible()
    expect(await accessibilityFaults(document.body, { skip: SKIP })).toEqual([])
  }, 60_000)
})
