import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { audit, open } from '../test/open'

import { seeded } from '../test/fixtures'

const faulty = () =>
  seeded().deploys.find((deploy) => deploy.regression !== null && deploy.env === 'production')
const archived = () => seeded().deploys.find((deploy) => deploy.archived === true)

describe('A deploy', () => {
  it('shows its steps, output and changes, and passes axe', async () => {
    open(`/deploys/${faulty()?.id}`)
    expect(await screen.findByRole('heading', { name: 'rates 2.41.0' })).toBeTruthy()
    expect(screen.getByText('This release looks worse than the one before')).toBeTruthy()
    expect(screen.getByRole('log', { name: 'Output of the rates 2.41.0 deploy' })).toBeTruthy()
    expect(screen.getByText(/pricingCache/)).toBeTruthy()
    expect(await audit()).toEqual([])
  })

  it('rolls back after a confirmation, and the rollback runs to its end', async () => {
    const { clock } = open(`/deploys/${faulty()?.id}`)
    const buttons = await screen.findAllByRole('button', { name: 'Roll back' })
    await userEvent.click(buttons[0] as HTMLElement)
    const dialog = await screen.findByRole('alertdialog', { name: 'Roll rates back to 2.40.3?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Roll back to 2.40.3' }))
    expect(await screen.findByRole('heading', { name: 'rates 2.40.3' })).toBeTruthy()
    expect(screen.getByText('This is a rollback.')).toBeTruthy()
    clock.advance(30_000)
    expect(await screen.findByText(/Took 19s/)).toBeTruthy()
    await userEvent.click(await screen.findByRole('link', { name: 'Services' }))
    await userEvent.click(await screen.findByRole('link', { name: 'rates' }))
    expect(await screen.findByText(/Running 2\.40\.3/)).toBeTruthy()
  })

  it('pauses and resumes a rollout that is running', async () => {
    const running = seeded().deploys.find(
      (deploy) =>
        deploy.serviceId === 'labels' &&
        deploy.strategy === 'canary' &&
        deploy.env === 'production' &&
        !deploy.settled,
    )
    open(`/deploys/${running?.id}`)
    await userEvent.click(await screen.findByRole('button', { name: 'Pause' }))
    expect(await screen.findByRole('button', { name: 'Resume' })).toBeTruthy()
    expect(screen.getAllByText('Paused').length).toBeGreaterThan(0)
  })

  it('says a record failed to load, and loads it on a second try', async () => {
    open(`/deploys/${archived()?.id}`)
    expect(await screen.findByText('This deploy’s record did not load')).toBeTruthy()
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('log')).toBeTruthy()
  })

  it('says so when no deploy has the number', async () => {
    open('/deploys/d-1')
    expect(await screen.findByRole('heading', { name: 'No such deploy' })).toBeTruthy()
  })
})
