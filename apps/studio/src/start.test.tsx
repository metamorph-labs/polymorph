import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { App } from './App'
import { FAST, NOW, seed } from './test/fixtures'

/**
 * The app as a browser opens it: no state is given, so it reads what the browser keeps, and the
 * first state is the one the build asks for.
 */
function visit(path: string) {
  if (window.location.pathname + window.location.search !== path) {
    window.history.replaceState(null, '', path)
  }
  return render(<App makeSeed={seed} pace={FAST} clock={() => NOW} />)
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('the start of a visit', () => {
  it('shows the sign-in screen when the build asks for no start', () => {
    visit('/')
    expect(screen.getByRole('heading', { level: 1, name: 'Open the studio' })).toBeTruthy()
  })

  it('opens the studio as the first person when the build asks for a signed-in start', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    visit('/')
    expect(await screen.findByRole('heading', { level: 1, name: 'Hello, Mara' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Open the studio' })).toBeNull()
  })

  it('shows the sign-in screen to a browser that holds a signed-out session', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    const first = visit('/')
    await userEvent.click(await screen.findByRole('button', { name: 'Account: Mara Okafor' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Open the studio' })).toBeTruthy()
    first.unmount()

    visit('/')
    expect(screen.getByRole('heading', { level: 1, name: 'Open the studio' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: /Hello,/ })).toBeNull()
  })
})
