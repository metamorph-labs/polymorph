import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { App } from './App'
import { seedState } from './state/seed'
import { writeStored } from './state/state'
import { NOW } from './test/data'

/** The app as a visitor's browser starts it: it reads and writes the browser's storage. */
function start(path: string): void {
  if (window.location.pathname + window.location.search !== path) {
    window.history.replaceState(null, '', path)
  }
  render(<App clock={{ now: () => NOW }} loadMs={0} />)
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('a signed-in start', () => {
  it('opens the overview as the first person the sign-in page offers', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    start('/')
    expect(await screen.findByRole('heading', { name: 'Good to see you, Mara' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Sign in to Plumbline' })).toBeNull()
  })

  it('shows the sign-in screen when the browser kept a signed-out state', async () => {
    vi.stubEnv('VITE_DEMO_START', 'signed-in')
    writeStored({ ...seedState(NOW), accountId: null })
    start('/')
    expect(await screen.findByRole('heading', { name: 'Sign in to Plumbline' })).toBeTruthy()
  })

  it('shows the sign-in screen when the build does not ask for it', async () => {
    start('/')
    expect(await screen.findByRole('heading', { name: 'Sign in to Plumbline' })).toBeTruthy()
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
      expect(await screen.findByRole('heading', { name: 'Good to see you, Mara' })).toBeTruthy()
    } finally {
      read.mockRestore()
      write.mockRestore()
    }
  })
})
