import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

describe('signing in', () => {
  it('says the assistant is scripted, and lets a stand-in in', async () => {
    const { container } = open('/', { initial: { me: null, loaded: false } })
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in to Understory' })).toBeTruthy()
    expect(screen.getByText(/No model is called and nothing leaves your browser/)).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByText('Rafael Bianchi'))
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeTruthy()
    expect(screen.getByText(/Good to see you, Rafael/)).toBeTruthy()
  })
})

describe('the projects page', () => {
  it('lists the projects and the conversations touched last', async () => {
    const { container } = open('/')
    for (const name of [
      'Night buses after midnight',
      'Cold-chain packaging trial',
      'Onboarding drop-off',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeTruthy()
    }
    expect(screen.getByRole('list', { name: 'Pick up where you left off' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('refuses a project with no name, then makes one and opens it', async () => {
    open('/')
    await userEvent.click(screen.getByRole('button', { name: 'New project' }))
    const dialog = await screen.findByRole('dialog', { name: 'New project' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create project' }))
    expect(await within(dialog).findByText('A project needs a name.')).toBeTruthy()
    await userEvent.fill(
      within(dialog).getByRole('textbox', { name: /Name/ }),
      'Market stalls at dusk',
    )
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create project' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Market stalls at dusk' }),
    ).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'No conversations yet' })).toBeTruthy()
  })

  it('deletes a project after asking, and puts it back on undo', async () => {
    open('/projects/onboarding')
    await userEvent.click(screen.getByRole('button', { name: 'Project actions' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete project' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Delete project' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 2, name: 'Onboarding drop-off' })).toBeNull()
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Onboarding drop-off' }),
    ).toBeTruthy()
  })

  it('draws placeholders while the workspace loads', () => {
    open('/', { initial: { loaded: false }, pace: { loadMs: 60_000, reply: 0, storeMs: 0 } })
    expect(screen.getByRole('status', { name: 'Loading your projects' })).toBeTruthy()
  })
})

describe('a project', () => {
  it('holds its conversations, sources and artifacts behind tabs', async () => {
    const { container } = open('/projects/night-buses')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Night buses after midnight' }),
    ).toBeTruthy()
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Brief for the council' }),
    ).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByRole('tab', { name: /Sources/ }))
    expect(await screen.findByRole('link', { name: 'Night stop safety audit' })).toBeTruthy()
    expect(window.location.search).toBe('?tab=sources')
    await userEvent.click(screen.getByRole('tab', { name: /Artifacts/ }))
    expect(
      await screen.findByRole('link', { name: 'Night buses: a brief for the council' }),
    ).toBeTruthy()
  })

  it('says so when the project is gone', () => {
    open('/projects/nothing-here')
    expect(screen.getByRole('heading', { level: 2, name: 'This project is gone' })).toBeTruthy()
  })
})

describe('the library', () => {
  it('lists the sources and asks for a pick', async () => {
    const { container } = open('/projects/night-buses/library')
    expect(screen.getByRole('heading', { level: 1, name: 'Library' })).toBeTruthy()
    expect(
      within(screen.getByRole('list', { name: 'Sources' })).getAllByRole('listitem'),
    ).toHaveLength(7)
    expect(await faults(container)).toEqual([])
    await userEvent.fill(screen.getByRole('searchbox', { name: 'Filter the sources' }), 'driver')
    await waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'Sources' })).getAllByRole('listitem').length,
      ).toBeLessThan(7),
    )
  })

  it('marks the passage a citation names', async () => {
    const { container } = open('/projects/night-buses/library/rider-survey?passage=2')
    expect(
      screen.getByRole('heading', { level: 2, name: 'Late-night rider survey: findings' }),
    ).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'The cited passage: paragraph 2' })).toBeTruthy()
    expect(container.querySelectorAll('mark').length).toBeGreaterThan(1)
    expect(await faults(container)).toEqual([])
  })

  it('shows a source that fails to load, and reads it on a retry', async () => {
    open('/projects/cold-chain/library/lifecycle-paper')
    expect(screen.getByText('This source could not be read')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Paragraph 1')).toBeTruthy()
  })

  it('removes a source after asking, and puts it back on undo', async () => {
    open('/projects/night-buses/library/driver-interview')
    await userEvent.click(screen.getByRole('button', { name: 'Source actions' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Remove from the library' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Remove source' }))
    await waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'Sources' })).getAllByRole('listitem'),
      ).toHaveLength(6),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    await waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'Sources' })).getAllByRole('listitem'),
      ).toHaveLength(7),
    )
  })
})

describe('adding to the library', () => {
  it('reads a text file in the browser and opens it as a source', async () => {
    open('/projects/night-buses/library')
    await userEvent.click(screen.getByRole('button', { name: 'Add sources' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add sources' })
    const input = dialog.querySelector('input[type="file"]')
    expect(input).not.toBeNull()
    const note = new File(
      ['Depot visit\n\nThe night controller said two drivers cover the whole N7 after one.'],
      'depot-visit.txt',
      { type: 'text/plain' },
    )
    await userEvent.upload(input as HTMLInputElement, note)
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Add 1 source' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'depot-visit' })).toBeTruthy()
    expect(screen.getByText(/two drivers cover the whole N7/)).toBeTruthy()
  })
})

describe('the artifacts', () => {
  it('lists every artifact and filters by kind', async () => {
    const { container } = open('/artifacts')
    const rows = () =>
      within(screen.getByRole('table', { name: 'Artifacts' })).getAllByRole('row').length
    const all = rows()
    expect(all).toBeGreaterThan(10)
    expect(await faults(container)).toEqual([])
    await userEvent.fill(screen.getByRole('searchbox', { name: 'Search titles and text' }), 'liner')
    await waitFor(() => expect(rows()).toBeLessThan(all))
    await userEvent.fill(screen.getByRole('searchbox', { name: 'Search titles and text' }), 'zzzz')
    expect(await screen.findByRole('heading', { name: 'No artifact matches' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Clear the filters' }))
    await waitFor(() => expect(rows()).toBe(all))
  })

  it('opens one as a page with its versions, and reads an earlier one', async () => {
    const { container } = open('/artifacts')
    await userEvent.click(
      screen.getByRole('link', { name: 'Night buses: a brief for the council' }),
    )
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Night buses: a brief for the council',
      }),
    ).toBeTruthy()
    const versions = screen.getByRole('list', { name: 'Versions' })
    expect(within(versions).getAllByRole('listitem').length).toBeGreaterThan(1)
    await userEvent.click(within(versions).getByRole('button', { name: 'Version 1' }))
    await waitFor(() => expect(window.location.search).toBe('?v=1'))
    expect(await screen.findByText(/Version 1 of/)).toBeTruthy()
    expect(await faults(container)).toEqual([])
    // An earlier version comes back as a new one.
    const before = within(versions).getAllByRole('listitem').length
    await userEvent.click(screen.getByRole('button', { name: 'More' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Restore version 1' }))
    await waitFor(() => expect(within(versions).getAllByRole('listitem').length).toBe(before + 1))
    expect((await screen.findAllByText(/Restored version 1/)).length).toBeGreaterThan(0)
  })
})

describe('the history', () => {
  it('searches everything said, and archives with an undo', async () => {
    const { container } = open('/history')
    const list = () =>
      within(screen.getByRole('list', { name: 'History' })).getAllByRole('listitem').length
    const all = list()
    expect(all).toBe(11)
    expect(await faults(container)).toEqual([])
    await userEvent.fill(
      screen.getByRole('searchbox', { name: 'Search conversations' }),
      'polystyrene',
    )
    await waitFor(() => expect(list()).toBeLessThan(all))
    expect(window.location.search).toBe('?q=polystyrene')
    await userEvent.click(screen.getByRole('button', { name: 'Clear the search' }))
    await waitFor(() => expect(list()).toBe(all))
    await userEvent.click(
      screen.getByRole('button', { name: 'Actions for Fare options side by side' }),
    )
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Archive' }))
    await waitFor(() => expect(list()).toBe(all - 1))
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(list()).toBe(all))
  })

  it('shows the archived ones on their own', async () => {
    open('/history')
    await userEvent.click(screen.getByRole('radio', { name: 'Archived' }))
    expect(await screen.findByRole('link', { name: 'Script for the logger export' })).toBeTruthy()
  })
})

describe('settings', () => {
  it('changes how Fern replies and keeps the instructions', async () => {
    const { container } = open('/settings')
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByRole('radio', { name: 'Formal' }))
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'Formal' }).getAttribute('aria-checked')).toBe(
        'true',
      ),
    )
    await userEvent.fill(
      screen.getByRole('textbox', { name: /What should Fern keep in mind/ }),
      'Give figures first.',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Save instructions' }))
    expect(await screen.findByText('Instructions saved')).toBeTruthy()
  })

  it('shows the failed load and recovers on a retry', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('button', { name: 'Fail the load' }))
    expect(await screen.findByRole('heading', { name: 'The workspace did not load' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeTruthy()
  })

  it('resets the demo data after asking', async () => {
    open('/projects/onboarding')
    await userEvent.click(screen.getByRole('button', { name: 'Project actions' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete project' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Delete project' }))
    await userEvent.click(await screen.findByRole('link', { name: 'Settings' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Reset' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Reset everything' }))
    expect(await screen.findByText('The demo data is back as it started')).toBeTruthy()
    expect(await screen.findByRole('link', { name: 'Onboarding drop-off' })).toBeTruthy()
  })
})

describe('an address that names nothing', () => {
  it('says so and offers two ways on', async () => {
    const { container } = open('/nowhere/at/all')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Nothing lives at this address' }),
    ).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Go to your projects' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })
})
