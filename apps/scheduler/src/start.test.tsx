import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { App } from './App'
import { clock, FAST } from './test/fixtures'

/**
 * The app as a browser opens it: no state is given, so it reads the stored session, and the
 * first state is the one the build asks for.
 */
function visit(path: string) {
  if (window.location.pathname !== path) window.history.replaceState(null, '', path)
  return render(<App clock={clock} pace={FAST} />)
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('The start of a visit', () => {
  it('shows the sign-in screen when the build asks for no start', () => {
    visit('/')
    expect(screen.getByRole('heading', { name: 'Welcome to Linden Desk', level: 1 })).toBeTruthy()
  })

  it('starts on today as the first account, with no tour, when the build asks for a signed-in start', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    visit('/')
    expect(
      await screen.findByRole('heading', { name: 'Good morning, Priya', level: 1 }),
    ).toBeTruthy()
    expect(window.location.pathname).toBe('/today')
    expect(screen.queryByText('Welcome to the desk')).toBeNull()
  })

  it('shows the sign-in screen to a browser that holds a signed-out session', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    const first = visit('/settings')
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    const dialog = await screen.findByRole('dialog', { name: /Sign out/ })
    await userEvent.click(within(dialog).getByRole('button', { name: /Sign out/ }))
    expect(await screen.findByRole('heading', { name: 'Welcome to Linden Desk' })).toBeTruthy()
    first.unmount()

    visit('/')
    expect(screen.getByRole('heading', { name: 'Welcome to Linden Desk', level: 1 })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: /Good morning/ })).toBeNull()
  })
})
