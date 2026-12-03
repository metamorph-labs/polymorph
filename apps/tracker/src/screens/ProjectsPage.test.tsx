import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { expectAccessible } from '../test/axe'
import { open } from '../test/open'

describe('Projects', () => {
  it('draws a card for each project and is accessible', async () => {
    open('/projects')
    expect(screen.getByRole('heading', { name: 'Projects', level: 1 })).toBeTruthy()
    for (const name of [
      'Mobile app',
      'Platform API',
      'Web dashboard',
      'Design system',
      'Heat pump pilot',
    ]) {
      expect(screen.getByRole('link', { name: `Open ${name}` })).toBeTruthy()
    }
    await expectAccessible()
  })

  it('opens a project with its numbers and charts', async () => {
    open('/projects')
    await userEvent.click(screen.getByRole('link', { name: 'Open Mobile app' }))
    expect(await screen.findByRole('heading', { name: 'Mobile app', level: 1 })).toBeTruthy()
    expect(window.location.pathname).toBe('/projects/mobile')
    expect(screen.getByText('Open issues')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Written and finished, by week' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Open work by status' })).toBeTruthy()
    await expectAccessible()
  })

  it('draws a starting project as empty, with the way to write its first issue', () => {
    open('/projects/heat')
    expect(screen.getByRole('heading', { name: 'Heat pump pilot', level: 1 })).toBeTruthy()
    expect(screen.getByText('This project is just starting')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Write the first issue' })).toBeTruthy()
  })

  it('says so for a project that does not exist', () => {
    open('/projects/nope')
    expect(screen.getByRole('heading', { name: 'No project at this address' })).toBeTruthy()
  })
})
