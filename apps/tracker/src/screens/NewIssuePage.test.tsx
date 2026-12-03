import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { emptyDraft } from '../state/reduce'
import { expectAccessible } from '../test/axe'
import { open } from '../test/open'

describe('New issue', () => {
  it('draws the whole form and is accessible', async () => {
    open('/issues/new')
    expect(screen.getByRole('heading', { name: 'New issue', level: 1 })).toBeTruthy()
    expect(screen.getByRole('textbox', { name: /Title/ })).toBeTruthy()
    await expectAccessible()
  })

  it('refuses a draft with no title or project, and says what is missing', async () => {
    open('/issues/new')
    await userEvent.click(screen.getByRole('button', { name: 'Create issue' }))
    const summary = await vi.waitFor(() => {
      const found = document.querySelector<HTMLElement>('[data-member="error-summary"]')
      if (found === null) throw new Error('no summary yet')
      return found
    })
    expect(within(summary).getByText('The issue cannot be created yet')).toBeTruthy()
    expect(within(summary).getByRole('link', { name: 'Give the issue a title' })).toBeTruthy()
    expect(within(summary).getByRole('link', { name: 'Choose a project' })).toBeTruthy()
    expect(window.location.pathname).toBe('/issues/new')
  })

  it('creates the issue and opens it', async () => {
    open('/issues/new', { initial: { issueDraft: emptyDraft('web') } })
    await userEvent.click(screen.getByRole('textbox', { name: /Title/ }))
    await userEvent.keyboard('Legend overlaps the chart on a narrow window')
    await userEvent.click(screen.getByRole('button', { name: 'Create issue' }))
    expect(
      await screen.findByRole('heading', {
        name: 'Legend overlaps the chart on a narrow window',
        level: 1,
      }),
    ).toBeTruthy()
    expect(window.location.pathname).toMatch(/^\/issues\/WEB-\d+$/)
  })

  it('keeps what was written when the page is left and opened again', async () => {
    open('/issues/new', {
      initial: { issueDraft: { ...emptyDraft('mobile'), title: 'Half-written thought' } },
    })
    expect((screen.getByRole('textbox', { name: /Title/ }) as HTMLInputElement).value).toBe(
      'Half-written thought',
    )
    expect(screen.getByText('This is the draft you left earlier.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }))
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Discard' }))
    await vi.waitFor(() => expect(window.location.pathname).toBe('/issues'))
  })
})
