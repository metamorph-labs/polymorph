import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { issueTitled } from '../test/fixtures'
import { open, undoOf } from '../test/open'

const onboarding = issueTitled('Rework onboarding')
const flaky = issueTitled('Intermittent 502')

describe('An issue', () => {
  it('draws the issue in full and is accessible', async () => {
    open(`/issues/${onboarding.id}`)
    expect(screen.getByRole('heading', { name: onboarding.title, level: 1 })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Description' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Sub-issues' })).toBeTruthy()
    expect(screen.getByRole('list', { name: `Comments on ${onboarding.id}` })).toBeTruthy()
    expect(screen.getAllByRole('link', { name: '@Omar Haddadin' })[0]?.getAttribute('href')).toBe(
      '/team/omar',
    )
    await expectAccessible()
  })

  it('changes the status in place and offers undo', async () => {
    open(`/issues/${onboarding.id}`)
    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }))
    await userEvent.click(await screen.findByRole('option', { name: 'In review' }))
    expect(await screen.findByText(`${onboarding.id}: status changed`)).toBeTruthy()
    await userEvent.click(await screen.findByRole('tab', { name: /Activity/ }))
    expect(await screen.findByText('Ines Calloway changed the status')).toBeTruthy()
    expect(screen.getByText('In progress → In review')).toBeTruthy()
    await userEvent.click(undoOf(`${onboarding.id}: status changed`))
    await vi.waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Status' }).textContent).toContain('In progress'),
    )
  })

  it('posts a comment written in the field', async () => {
    open(`/issues/${onboarding.id}`)
    await userEvent.click(screen.getByRole('textbox', { name: 'Add a comment' }))
    await userEvent.keyboard('Checked on the oldest phone in the lab.')
    await userEvent.click(screen.getByRole('button', { name: 'Comment' }))
    expect(await screen.findByText('Comment posted')).toBeTruthy()
    const thread = screen.getByRole('list', { name: `Comments on ${onboarding.id}` })
    expect(within(thread).getByText('Checked on the oldest phone in the lab.')).toBeTruthy()
  })

  it('ticks a sub-issue done', async () => {
    open(`/issues/${onboarding.id}`)
    const box = screen
      .getAllByRole('checkbox', { name: /is done$/ })
      .find((entry) => entry.getAttribute('aria-checked') === 'false') as HTMLElement
    const name = box.getAttribute('aria-label') ?? ''
    await userEvent.click(box)
    await vi.waitFor(() =>
      expect(screen.getByRole('checkbox', { name }).getAttribute('aria-checked')).toBe('true'),
    )
    expect(await screen.findByText(/moved to Done$/)).toBeTruthy()
  })

  it('fails the first load of the flaky issue, and loads it on a retry', async () => {
    open(`/issues/${flaky.id}`)
    expect(await screen.findByText(`${flaky.id} could not be loaded`)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: flaky.title, level: 1 })).toBeTruthy()
  })

  it('says so for a key that names no issue', () => {
    open('/issues/MOB-99999')
    expect(screen.getByRole('heading', { name: 'No issue at this address' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'See all issues' }).getAttribute('href')).toBe(
      '/issues',
    )
  })

  it('goes to the next issue on J', async () => {
    open(`/issues/${onboarding.id}`)
    const next = screen.getByRole('button', { name: 'Next issue' })
    expect(next.hasAttribute('disabled')).toBe(false)
    await userEvent.keyboard('j')
    await vi.waitFor(() => expect(window.location.pathname).not.toBe(`/issues/${onboarding.id}`))
    expect(window.location.pathname).toMatch(/^\/issues\/[A-Z]+-\d+$/)
  })
})
