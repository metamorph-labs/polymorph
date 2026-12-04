import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { App } from './App'
import { signedOut } from './state/store'
import { FAST, NOW, seedFor } from './test/fixtures'

const WAIT = { timeout: 3000 }

/** The key the store keeps the mailbox under. */
const STORED = 'sorrel:mailbox:v1'

/** The app as a sitting starts it: at an address, with what the browser stored and no state passed in. */
function start(path: string) {
  if (window.location.pathname + window.location.search !== path) {
    window.history.replaceState(null, '', path)
  }
  return render(<App makeSeed={seedFor} pace={FAST} clock={() => NOW} />)
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('a sitting with nothing stored', () => {
  it('starts on the sign-in screen', () => {
    start('/')
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in to Sorrel' })).toBeTruthy()
  })

  it('starts in the inbox of the first account when the build asks for a signed-in start', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    start('/')
    expect(await screen.findByRole('heading', { level: 1, name: 'Inbox' }, WAIT)).toBeTruthy()
    expect(screen.getAllByText('Maya Okafor').length).toBeGreaterThan(0)
  })

  it('shows the sign-in screen after a sign-out, and at the next sitting', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    const first = start('/')
    await userEvent.click(await screen.findByRole('button', { name: 'Your account' }, WAIT))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in to Sorrel' }, WAIT)).toBeTruthy()
    // The store writes a moment after a change.
    await vi.waitFor(() =>
      expect(window.localStorage.getItem(STORED)).toContain('"signedIn":false'),
    )
    first.unmount()
    start('/')
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in to Sorrel' })).toBeTruthy()
  })
})

describe('a sitting with a signed-out mailbox stored', () => {
  it('stays signed out when the build asks for a signed-in start', () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    window.localStorage.setItem(STORED, JSON.stringify(signedOut(NOW)))
    start('/')
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in to Sorrel' })).toBeTruthy()
  })
})
