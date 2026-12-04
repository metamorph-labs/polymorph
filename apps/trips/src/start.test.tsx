import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { App } from './App'
import { DATA, FAST } from './test/fixtures'

/** The app as a visitor's browser starts it: who is signed in comes from the browser's storage. */
function start(path: string): void {
  if (window.location.pathname + window.location.search !== path) {
    window.history.replaceState(null, '', path)
  }
  render(<App data={DATA} pace={FAST} />)
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('a signed-in start', () => {
  it('opens Explore as the person the data file names', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    start('/')
    expect(await screen.findByRole('heading', { name: 'Explore' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Sign in to Outbound' })).toBeNull()
  })

  it('shows the sign-in screen when the browser kept a signed-out visit', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    window.localStorage.setItem('outbound:signed-in', 'no')
    start('/')
    expect(await screen.findByRole('heading', { name: 'Sign in to Outbound' })).toBeTruthy()
  })

  it('shows the sign-in screen when the build does not ask for it', async () => {
    start('/')
    expect(await screen.findByRole('heading', { name: 'Sign in to Outbound' })).toBeTruthy()
  })

  it('keeps a sign-out, so the next visit shows the sign-in screen', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    start('/settings')
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Sign out of Outbound?' })
    await userEvent.click(
      Array.from(dialog.querySelectorAll('button')).find(
        (button) => button.textContent === 'Sign out',
      ) as HTMLElement,
    )
    expect(await screen.findByRole('heading', { name: 'Sign in to Outbound' })).toBeTruthy()
    await vi.waitFor(() => expect(window.localStorage.getItem('outbound:signed-in')).toBe('no'))
  })

  it('starts signed in when the browser refuses its storage', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    const refuse = () => {
      throw new DOMException('refused', 'SecurityError')
    }
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse)
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse)
    try {
      start('/')
      expect(await screen.findByRole('heading', { name: 'Explore' })).toBeTruthy()
    } finally {
      read.mockRestore()
      write.mockRestore()
    }
  })
})
