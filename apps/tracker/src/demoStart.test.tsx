import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { App } from './App'
import { initialState } from './state/reduce'
import { DATA, FAST } from './test/fixtures'

/** The key the store keeps a session under. */
const STORAGE_KEY = 'cairn:session:1'

/** The app as a visit starts it: at an address, with what the browser stored and nothing passed in. */
function start(path: string) {
  if (window.location.pathname !== path) window.history.replaceState(null, '', path)
  return render(<App pace={FAST} />)
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('a visit with no stored session', () => {
  it('starts on the sign-in screen', () => {
    start('/')
    expect(screen.getByRole('heading', { name: 'Welcome to Cairn' })).toBeTruthy()
  })

  it('starts as the first account, on its start page, when the build asks for a signed-in start', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    start('/')
    expect(await screen.findByRole('heading', { name: 'Good to see you, Ines' })).toBeTruthy()
    expect(window.location.pathname).toBe('/my-work')
  })

  it('shows the sign-in screen after a sign-out, and on the next visit', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    const first = start('/settings')
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    const dialog = await screen.findByRole('dialog', { name: /Sign out/ })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Welcome to Cairn' })).toBeTruthy()
    first.unmount()
    start('/settings')
    expect(screen.getByRole('heading', { name: 'Welcome to Cairn' })).toBeTruthy()
  })
})

describe('a visit with a stored session', () => {
  it('stays signed out when the build asks for a signed-in start', () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initialState(DATA, null)))
    start('/')
    expect(screen.getByRole('heading', { name: 'Welcome to Cairn' })).toBeTruthy()
  })
})
