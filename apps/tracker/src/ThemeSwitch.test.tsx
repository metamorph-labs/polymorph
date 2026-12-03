import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { installTestTheme } from '@polymorph/engine/testing'

import { open } from './test/open'
import { choosePalette, chooseTheme } from './theme'

const worn = (half: 'system' | 'palette' | 'mode') =>
  document.documentElement.getAttribute(`data-${half}`)

// A test here leaves the document wearing another pairing, which the next must not start from.
afterEach(() => {
  installTestTheme()
})

describe('the look switch', () => {
  it('changes the mode and the design system, and Settings shows both', async () => {
    open('/settings')
    await userEvent.click(screen.getByRole('button', { name: 'Appearance' }))
    const panel = await screen.findByRole('dialog', { name: 'Appearance' })

    await userEvent.click(within(panel).getByRole('radio', { name: 'Dark' }))
    expect(worn('mode')).toBe('dark')
    const settings = within(screen.getByRole('main'))
    await vi.waitFor(() =>
      expect(settings.getByRole('radio', { name: 'Dark' }).getAttribute('aria-checked')).toBe(
        'true',
      ),
    )

    // The test theme wears a system with its own palette, so the palette follows the system.
    // The stylesheet of the pairing chosen here is not installed, so what follows reads the
    // document and the page's text, not its layout.
    await userEvent.click(within(panel).getByRole('combobox', { name: 'Design system' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Press' }))
    await vi.waitFor(() => expect(worn('system')).toBe('press'))
    expect(worn('palette')).toBe('carmine')
    await vi.waitFor(() =>
      expect(settings.getByRole('combobox', { name: 'Theme', hidden: true }).textContent).toContain(
        'Press',
      ),
    )
  })

  it('keeps a palette a person chose when the system changes', async () => {
    await choosePalette('azure')
    expect(worn('palette')).toBe('azure')
    await chooseTheme('plain')
    expect(worn('system')).toBe('plain')
    expect(worn('palette')).toBe('azure')
  })
})
