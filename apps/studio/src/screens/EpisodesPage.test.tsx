import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'

describe('Episodes', () => {
  it('lists the show with its numbers, and opens an episode', async () => {
    const { container } = open('/episodes')
    expect(screen.getByRole('heading', { level: 1, name: 'Episodes' })).toBeTruthy()
    expect(screen.getByText('12 episodes')).toBeTruthy()
    expect(screen.getByText('Next out', { exact: false })).toBeTruthy()
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByRole('link', { name: 'The last ferry of the evening' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'The last ferry of the evening' }),
    ).toBeTruthy()
  })

  it('narrows to one state, searches, and says so when nothing matches', async () => {
    open('/episodes')
    const states = screen.getByRole('radiogroup', { name: 'State' })
    await userEvent.click(within(states).getByRole('radio', { name: 'Draft' }))
    expect(await screen.findByText('3 episodes')).toBeTruthy()
    await userEvent.click(within(states).getByRole('radio', { name: 'All' }))
    const search = screen.getByRole('searchbox', { name: 'Search the episodes' })
    await userEvent.fill(search, 'fog')
    expect(await screen.findByText('1 episode')).toBeTruthy()
    await userEvent.fill(search, 'fog zebra')
    expect(await screen.findByRole('heading', { name: 'No episode matches' })).toBeTruthy()
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Clear filters' })[0] as HTMLElement,
    )
    expect(await screen.findByText('12 episodes')).toBeTruthy()
  })

  it('holds the table back while the studio loads', async () => {
    open('/episodes', { initial: { loaded: false }, pace: { loadMs: 400, fileMs: 0, soundMs: 0 } })
    expect(screen.getAllByLabelText('Loading the episodes').length).toBeGreaterThan(0)
    expect(await screen.findByRole('link', { name: 'The last ferry of the evening' })).toBeTruthy()
  })
})

describe('New episode', () => {
  it('says what is missing, then starts a draft and opens it', async () => {
    const { container } = open('/episodes/new')
    expect(await faults(container)).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Start the episode' }))
    expect((await screen.findAllByText('Give the episode a title.')).length).toBeGreaterThan(0)
    await userEvent.fill(
      screen.getByRole('textbox', { name: /^Title/ }),
      'The last ferry of the evening',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Start the episode' }))
    expect(
      (await screen.findAllByText('Another episode already has that title.')).length,
    ).toBeGreaterThan(0)
    await userEvent.fill(
      screen.getByRole('textbox', { name: /^Title/ }),
      'The last ferry of the evening, again',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Start the episode' }))
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'The last ferry of the evening, again',
      }),
    ).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'No audio yet' })).toBeTruthy()
  })
})
