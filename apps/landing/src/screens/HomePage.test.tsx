import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'
import { ANNOUNCEMENT } from '../content/site'
import { HOME, SITE } from '../words/site'

describe('Home', () => {
  it('draws the hero, the sections and the footer, with no fault', async () => {
    const { container } = open('/')
    expect(screen.getByRole('heading', { level: 1, name: HOME.title })).toBeTruthy()
    for (const name of [HOME.how.title, HOME.numbers.title, HOME.quotes.title, HOME.close.title]) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeTruthy()
    }
    expect(screen.getByText(/made up/i, { selector: 'footer *' })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('closes the announcement for good', async () => {
    const first = open('/')
    expect(screen.getByText(ANNOUNCEMENT.text)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: SITE.announcement.dismiss }))
    await vi.waitFor(() => expect(screen.queryByText(ANNOUNCEMENT.text)).toBeNull())
    const kept = JSON.parse(window.localStorage.getItem('polymorph.landing.v1') ?? '{}')
    expect(kept.site.dismissed).toEqual([ANNOUNCEMENT.id])
    first.unmount()
  })

  it('goes to sign up from the hero', async () => {
    open('/')
    const hero = screen.getByRole('heading', { level: 1 }).closest('section') ?? document.body
    await userEvent.click(
      within(hero as HTMLElement).getAllByRole('link', { name: HOME.start })[0]!,
    )
    expect(await screen.findByRole('heading', { level: 1, name: 'Make your account' })).toBeTruthy()
  })
})
