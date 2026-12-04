import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

const rows = () => document.querySelectorAll('[role="log"] > *, [role="log"] li').length

describe('Logs', () => {
  // The tail holds twenty minutes of every service's lines, and axe reads each one. WebKit takes
  // longer over them than a test's usual limit, so this test states its own.
  it('tails every service and passes axe', { timeout: 120_000 }, async () => {
    open('/logs/all')
    expect(await screen.findByRole('log', { name: 'All services log' })).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('keeps taking lines as time passes, and holds them back while paused', async () => {
    const { clock } = open('/logs/all')
    const log = await screen.findByRole('log')
    const before = log.textContent?.length ?? 0
    clock.advance(20_000)
    await vi.waitFor(() => expect(log.textContent?.length ?? 0).toBeGreaterThan(before))
    await userEvent.click(await screen.findByRole('button', { name: 'Pause tail' }))
    const held = screen.getByRole('log').textContent
    clock.advance(20_000)
    expect(screen.getByRole('log').textContent).toBe(held)
    expect(screen.getByRole('button', { name: 'Resume tail' })).toBeTruthy()
    expect(rows()).toBeGreaterThan(0)
  })

  it('does not take the focus from the filter while lines arrive', async () => {
    const { clock } = open('/logs/all')
    const search = await screen.findByRole('searchbox', { name: 'Filter lines' })
    await userEvent.click(search)
    clock.advance(20_000)
    expect(document.activeElement).toBe(search)
  })

  it('filters lines, and says so when none match', async () => {
    open('/logs/rates')
    const search = await screen.findByRole('searchbox', { name: 'Filter lines' })
    await userEvent.fill(search, 'no line holds this text')
    expect(await screen.findByRole('heading', { name: 'No lines match' })).toBeTruthy()
    await userEvent.click(await screen.findByRole('button', { name: 'Clear the filter' }))
    expect(await screen.findByRole('log', { name: 'rates log' })).toBeTruthy()
  })

  it('focuses the filter on the slash key', async () => {
    open('/logs/all')
    const search = await screen.findByRole('searchbox', { name: 'Filter lines' })
    await userEvent.keyboard('/')
    expect(document.activeElement).toBe(search)
  })
})
