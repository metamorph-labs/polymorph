import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { setMode } from '@polymorph/engine/runtime'
import { installTestTheme } from '@polymorph/engine/testing'

import { marta, withAccount } from './test/fixtures'
import { open } from './test/open'
import { choosePalette, chooseTheme } from './theme'

const worn = (half: 'system' | 'palette' | 'mode') =>
  document.documentElement.getAttribute(`data-${half}`)

// A test here leaves the document wearing another pairing and mode, which the next must not
// start from. The runtime holds the mode, so it is told before the attributes are written.
afterEach(() => {
  setMode('light')
  installTestTheme()
})

describe('the look switch', () => {
  it('changes the mode and the design system, and the account shows both', async () => {
    open('/app/account/appearance', {
      initial: withAccount({ ...marta(), tour: 'finished' }),
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Appearance' }))
    const panel = await screen.findByRole('dialog', { name: 'Appearance' })

    await userEvent.click(within(panel).getByRole('radio', { name: 'Dark' }))
    expect(worn('mode')).toBe('dark')
    const page = within(screen.getByRole('main'))
    await vi.waitFor(() =>
      expect(page.getByRole('radio', { name: 'Dark' }).getAttribute('aria-checked')).toBe('true'),
    )

    // The palette follows the system while nobody has chosen one. The stylesheet of the pairing
    // chosen here is not installed, so what follows reads the document and the page's text, not
    // its layout.
    await userEvent.click(within(panel).getByRole('combobox', { name: 'Design system' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Journal' }))
    await vi.waitFor(() => expect(worn('system')).toBe('journal'))
    expect(worn('palette')).toBe('umber')
    await vi.waitFor(() =>
      expect(
        page.getByRole('combobox', { name: 'Design system', hidden: true }).textContent,
      ).toContain('Journal'),
    )
  })

  it('works on the public site, where nobody is signed in', async () => {
    open('/')
    await userEvent.click(await screen.findByRole('button', { name: 'Appearance' }))
    const panel = await screen.findByRole('dialog', { name: 'Appearance' })
    await userEvent.click(within(panel).getByRole('radio', { name: 'Dark' }))
    expect(worn('mode')).toBe('dark')
    await userEvent.click(within(panel).getByRole('combobox', { name: 'Design system' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Dew' }))
    await vi.waitFor(() => expect(worn('system')).toBe('dew'))
    expect(worn('palette')).toBe('verdigris')
  })

  it('keeps a palette a person chose when the system changes', async () => {
    await chooseTheme('journal')
    await choosePalette('azure')
    expect(worn('palette')).toBe('azure')
    await chooseTheme('dew')
    expect(worn('system')).toBe('dew')
    expect(worn('palette')).toBe('azure')
  })
})
