import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { App } from './App'
import { fromSeed } from './state/store'
import { FAST, NOW, seed } from './test/fixtures'

/** The key the store keeps the wiki under. */
const STORED = 'brindle:wiki:1'

const signIn = { level: 1, name: 'Open the Marlow wiki' }

/** The app as a sitting starts it: at an address, with what the browser stored and no state passed in. */
function start(path: string) {
  if (window.location.pathname + window.location.search !== path) {
    window.history.replaceState(null, '', path)
  }
  return render(<App makeSeed={seed} pace={FAST} clock={() => NOW} />)
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('a sitting with nothing stored', () => {
  it('starts on the sign-in screen', () => {
    start('/')
    expect(screen.getByRole('heading', signIn)).toBeTruthy()
  })

  it('starts on the home of the first account when the build asks for a signed-in start', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    start('/')
    expect(await screen.findByRole('heading', { level: 1, name: /Priya$/ })).toBeTruthy()
  })

  it('shows the sign-in screen after a sign-out, and at the next sitting', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    const first = start('/')
    await userEvent.click(await screen.findByRole('button', { name: 'Account: Priya Raman' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', signIn)).toBeTruthy()
    first.unmount()
    start('/')
    expect(screen.getByRole('heading', signIn)).toBeTruthy()
  })
})

describe('a sitting with a signed-out wiki stored', () => {
  it('stays signed out when the build asks for a signed-in start', () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    const { loaded: _loaded, retried: _retried, ...stored } = fromSeed(seed())
    window.localStorage.setItem(STORED, JSON.stringify(stored))
    start('/')
    expect(screen.getByRole('heading', signIn)).toBeTruthy()
  })
})
