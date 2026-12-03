import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'
import { fresh, marta, withAccount } from '../test/fixtures'
import { APP, DASHBOARD } from '../words/app'

const words = DASHBOARD
const toured = () => withAccount({ ...marta(), tour: 'finished' })

describe('Dashboard', () => {
  it('draws the numbers, the chart, the waiting list and the tasks, with no fault', async () => {
    const { container } = open('/app', { initial: toured() })
    expect(screen.getByRole('heading', { level: 1, name: /^Good \w+, Marta$/ })).toBeTruthy()
    for (const label of [words.stats.outstanding, words.stats.paid, words.stats.overdue]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0)
    }
    expect(screen.getByRole('table', { name: words.waiting.caption })).toBeTruthy()
    expect(screen.getByRole('heading', { name: words.tasks.title })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('opens the tour on a first visit, steps through it and ticks its task', async () => {
    open('/app', { signedIn: true })
    const tour = words.tour
    expect(await screen.findByText(tour.steps[0]!.title)).toBeTruthy()
    for (const step of tour.steps.slice(1)) {
      await userEvent.click(screen.getByRole('button', { name: tour.messages.next }))
      expect(await screen.findByText(step.title)).toBeTruthy()
    }
    await userEvent.click(screen.getByRole('button', { name: tour.messages.done }))
    expect(await screen.findByText(tour.finished)).toBeTruthy()
    expect(await screen.findByText(words.tasks.allDone)).toBeTruthy()
  })

  it('skips the tour, and replays it from the account menu', async () => {
    open('/app', { signedIn: true })
    const tour = words.tour
    await screen.findByText(tour.steps[0]!.title)
    await userEvent.click(screen.getByRole('button', { name: tour.messages.close }))
    expect(await screen.findByText(tour.skipped)).toBeTruthy()
    await vi.waitFor(() => expect(screen.queryByText(tour.steps[0]!.title)).toBeNull())
    await userEvent.click(screen.getByRole('button', { name: APP.topbar.menu('Marta Osei') }))
    await userEvent.click(await screen.findByRole('menuitem', { name: APP.topbar.tour }))
    expect(await screen.findByText(tour.steps[0]!.title)).toBeTruthy()
  })

  it('holds its shape while the numbers load', async () => {
    open('/app', { initial: toured(), loaded: false, pace: { loadMs: 200, workMs: 20 } })
    expect(screen.queryByRole('table', { name: words.waiting.caption })).toBeNull()
    expect(await screen.findByRole('table', { name: words.waiting.caption })).toBeTruthy()
  })

  it('tells a new account where to start, and fills it with samples on request', async () => {
    const done = fresh({ setup: { step: 4, finished: true, pendingPlan: null }, tour: 'finished' })
    open('/app', { initial: withAccount(done) })
    expect(screen.getByRole('heading', { name: words.empty.title })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: words.empty.sample }))
    expect(await screen.findByRole('table', { name: words.waiting.caption })).toBeTruthy()
  })
})
