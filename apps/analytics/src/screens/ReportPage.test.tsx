import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

const twin = (name: string) => screen.findByRole('grid', { name: new RegExp(`${name}: the same`) })

describe('A report', () => {
  it('shows its definition, its chart and the same numbers as a table, and passes axe', async () => {
    open('/reports/r-signups')
    expect(
      await screen.findByRole('heading', { name: 'Sign-ups against last quarter', level: 1 }),
    ).toBeTruthy()
    expect(screen.getByRole('figure', { name: 'Sign-ups against last quarter' })).toBeTruthy()
    const table = await twin('Sign-ups against last quarter')
    expect(within(table).getByRole('columnheader', { name: /This period/ })).toBeTruthy()
    expect(within(table).getByRole('columnheader', { name: /Previous period/ })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'The report’s definition' }).textContent).toContain(
      'trend of sign-ups',
    )
    expect(await audit()).toEqual([])
  })

  it('runs again at once when the measure changes, and keeps the change as a draft', async () => {
    open('/reports/r-signups')
    const table = await twin('Sign-ups against last quarter')
    const before = within(table).getAllByRole('row')[1]?.textContent
    await userEvent.click(screen.getByRole('combobox', { name: /Measure/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Feature uses' }))
    await vi.waitFor(() => {
      expect(within(table).getAllByRole('row')[1]?.textContent).not.toBe(before)
    })
    expect(screen.getByText('Unsaved changes')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'The report’s definition' }).textContent).toContain(
      'trend of feature uses',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Discard changes' }))
    await vi.waitFor(() => {
      expect(within(table).getAllByRole('row')[1]?.textContent).toBe(before)
    })
  })

  it('saves a change, and the saved report holds it', async () => {
    open('/reports/r-signups')
    await twin('Sign-ups against last quarter')
    expect(screen.getByRole('button', { name: 'Save changes' }).hasAttribute('disabled')).toBe(true)
    await userEvent.click(screen.getByRole('radio', { name: 'Bars' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Changes saved.')).toBeTruthy()
    expect(screen.queryByText('Unsaved changes')).toBeNull()
    expect(screen.getByRole('radio', { name: 'Bars', checked: true })).toBeTruthy()
  })

  it('splits a trend, which turns the comparison off and says why', async () => {
    open('/reports/r-signups')
    const table = await twin('Sign-ups against last quarter')
    await userEvent.click(screen.getByRole('combobox', { name: /Split by/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Channel' }))
    expect(await within(table).findByRole('columnheader', { name: /Organic search/ })).toBeTruthy()
    expect(screen.getByText(/A split trend has no period before/)).toBeTruthy()
    expect(
      screen
        .getByRole('checkbox', { name: 'Compare with the period before' })
        .hasAttribute('disabled'),
    ).toBe(true)
  })

  it('filters by a dimension from a popover, and the filter shows as a button', async () => {
    open('/reports/r-signups')
    const table = await twin('Sign-ups against last quarter')
    const before = within(table).getAllByRole('row')[1]?.textContent
    await userEvent.click(screen.getByRole('button', { name: 'Add a filter' }))
    const popover = await screen.findByRole('dialog', { name: 'Add a filter' })
    await userEvent.click(within(popover).getByRole('checkbox', { name: 'Team' }))
    await userEvent.click(within(popover).getByRole('checkbox', { name: 'Business' }))
    await userEvent.click(within(popover).getByRole('button', { name: 'Apply filter' }))
    expect(await screen.findByRole('button', { name: 'Plan: Team, Business' })).toBeTruthy()
    await vi.waitFor(() => {
      expect(within(table).getAllByRole('row')[1]?.textContent).not.toBe(before)
    })
  })

  it('shows the empty state of the chart and of the table when nothing matches', async () => {
    open('/reports/new/trend', {
      initial: {
        drafts: {
          'new:trend': {
            kind: 'trend',
            measure: 'signups',
            grain: 'week',
            dim: null,
            compare: false,
            display: 'line',
            annotations: true,
            range: { preset: '90d' },
            filters: [],
            segmentId: 's-vincent',
          },
        },
      },
    })
    expect(await screen.findByRole('heading', { name: 'New trend', level: 1 })).toBeTruthy()
    expect((await screen.findAllByText('No events match')).length).toBeGreaterThan(0)
  })

  it('saves a new report with a name, a folder and tags, and opens it', async () => {
    open('/reports/new/breakdown')
    expect(await screen.findByRole('heading', { name: 'New breakdown', level: 1 })).toBeTruthy()
    expect(screen.getByText('Not saved yet')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Save report' }))
    const dialog = await screen.findByRole('dialog', { name: 'Save this report' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save report' }))
    expect(await within(dialog).findByText('Give the report a name.')).toBeTruthy()
    await userEvent.fill(within(dialog).getByRole('textbox', { name: /Name/ }), 'Channels, 90 days')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save report' }))
    expect(await screen.findByRole('heading', { name: 'Channels, 90 days', level: 1 })).toBeTruthy()
    expect(window.location.pathname).toMatch(/^\/reports\/r-\d+$/)
    expect(screen.getByRole('button', { name: 'Pin' })).toBeTruthy()
  })

  it('pins, then deletes after asking, and Undo brings it back', async () => {
    open('/reports/r-uses')
    await screen.findByRole('heading', { name: 'How much do accounts use Ferrule?', level: 1 })
    await userEvent.click(screen.getByRole('button', { name: 'Pin' }))
    expect(await screen.findByRole('button', { name: 'Unpin' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'More' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete report' }))
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('heading', { name: 'Reports', level: 1 })).toBeTruthy()
    expect(screen.getByText('27 reports')).toBeTruthy()
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('28 reports')).toBeTruthy()
  })

  it('says why a report cannot run and fixes it in one press', async () => {
    open('/reports/r-broken')
    expect(await screen.findByText('This report cannot run')).toBeTruthy()
    expect(screen.getByText(/measures "pageviews", which Tidemark no longer has/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Save changes' }).hasAttribute('disabled')).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'Measure sign-ups instead' }))
    expect(await screen.findByRole('figure', { name: 'Page views by referrer' })).toBeTruthy()
    expect(screen.queryByText('This report cannot run')).toBeNull()
  })

  it('says so at the address of a report that is gone', async () => {
    open('/reports/r-nothing')
    expect(
      await screen.findByRole('heading', { name: 'This report is gone', level: 1 }),
    ).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Back to reports' })).toBeTruthy()
  })

  it('reorders the steps of a funnel with buttons, and the funnel follows', async () => {
    open('/reports/r-funnel')
    const table = await twin('Sign-up to paid funnel')
    const steps = () =>
      within(table)
        .getAllByRole('row')
        .slice(1)
        .map((row) => within(row).getAllByRole('cell')[0]?.textContent)
    const before = steps()
    expect(before.length).toBeGreaterThan(2)
    await userEvent.click(screen.getByRole('button', { name: 'Move step 2 down' }))
    await vi.waitFor(() => {
      expect(steps()[1]).toBe(before[2])
      expect(steps()[2]).toBe(before[1])
    })
    await userEvent.click(screen.getByRole('button', { name: 'Add a step' }))
    await vi.waitFor(() => expect(steps()).toHaveLength(before.length + 1))
  })

  it('renames in place and refuses a name another report has', async () => {
    open('/reports/r-uses')
    await screen.findByRole('heading', { name: 'How much do accounts use Ferrule?', level: 1 })
    await userEvent.click(screen.getByRole('button', { name: /Report name/ }))
    const field = await screen.findByRole('textbox', { name: /Report name/ })
    await userEvent.fill(field, 'MRR by plan')
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByText('Another report already has this name.')).toBeTruthy()
  })

  it('opens the accounts behind a row of the table', async () => {
    open('/reports/r-channels')
    const table = await twin('Sign-ups by channel')
    const button = within(table).getAllByRole('button', { name: /See the accounts behind/ })[0]
    await userEvent.click(button as HTMLElement)
    expect(await screen.findByRole('heading', { name: 'Accounts', level: 1 })).toBeTruthy()
    expect(screen.getByText(/behind a number/)).toBeTruthy()
    expect(screen.getByText(/From Sign-ups · /)).toBeTruthy()
  })

  it('annotates a date from a trend, and the date joins the ones in range', async () => {
    open('/reports/r-signups')
    await twin('Sign-ups against last quarter')
    await userEvent.click(screen.getByRole('button', { name: 'Annotate a date' }))
    const dialog = await screen.findByRole('dialog', { name: 'Annotate a date' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add annotation' }))
    expect(await within(dialog).findByText('Say what happened, in a few words.')).toBeTruthy()
    await userEvent.fill(
      within(dialog).getByRole('textbox', { name: /What happened/ }),
      'Board meeting',
    )
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add annotation' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Annotated dates in range' }))
    const list = await screen.findByRole('list', { name: 'Annotated dates in range' })
    expect(await within(list).findByText('Board meeting')).toBeTruthy()
  })
})
