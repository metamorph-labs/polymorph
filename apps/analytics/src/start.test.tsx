import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { App } from './App'
import { NOW } from './test/data'

/**
 * The app as a browser opens it: no state is given, so it reads what the browser keeps, and the
 * first state is the one the build asks for.
 */
function visit(path: string) {
  if (window.location.pathname + window.location.search !== path) {
    window.history.replaceState(null, '', path)
  }
  return render(<App clock={{ now: () => NOW }} loadMs={0} />)
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('The start of a visit', () => {
  it('shows the sign-in screen when the build asks for no start', async () => {
    visit('/')
    expect(await screen.findByRole('heading', { name: 'Sign in to Tidemark' })).toBeTruthy()
  })

  it('starts on the overview as the first account when the build asks for a signed-in start', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    visit('/')
    expect(await screen.findByRole('heading', { name: /Good to see you, Noor/ })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Sign in to Tidemark' })).toBeNull()
  })

  it('shows the sign-in screen to a browser that holds a signed-out session', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    const first = visit('/segments')
    await userEvent.click(await screen.findByRole('button', { name: /Account/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in to Tidemark' })).toBeTruthy()
    first.unmount()

    visit('/')
    expect(await screen.findByRole('heading', { name: 'Sign in to Tidemark' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: /Good to see you/ })).toBeNull()
  })
})
