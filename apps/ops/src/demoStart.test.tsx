import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { App } from './App'
import { seedState, writeStored } from './state/state'
import { NOW, testClock } from './test/fixtures'

/** The app as a visit starts it: at an address, with what the browser stored and nothing passed in. */
function start(path: string) {
  if (window.location.pathname + window.location.search !== path) {
    window.history.replaceState(null, '', path)
  }
  return render(<App clock={testClock()} loadMs={0} />)
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('a visit with nothing stored', () => {
  it('starts on the sign-in screen', async () => {
    start('/')
    expect(await screen.findByRole('heading', { name: 'Sign in to Nightjar' })).toBeTruthy()
  })

  it('starts as the first account, on the overview, when the build asks for a signed-in start', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    start('/')
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeTruthy()
    expect(screen.getAllByText('Imani Okoro').length).toBeGreaterThan(0)
  })

  it('shows the sign-in screen after a sign-out, and on the next visit', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    const first = start('/settings')
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    const dialog = await screen.findByRole('dialog', { name: 'Sign out of Nightjar?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in to Nightjar' })).toBeTruthy()
    first.unmount()
    start('/settings')
    expect(await screen.findByRole('heading', { name: 'Sign in to Nightjar' })).toBeTruthy()
  })
})

describe('a visit with a signed-out session stored', () => {
  it('stays signed out when the build asks for a signed-in start', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    writeStored(seedState(NOW))
    start('/')
    expect(await screen.findByRole('heading', { name: 'Sign in to Nightjar' })).toBeTruthy()
  })
})
