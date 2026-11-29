import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'

import { navigate } from '../router'
import { SLOW } from '../test/fixtures'
import { open } from '../test/open'

const WAIT = { timeout: 4000 }

describe('Assistant', () => {
  it('starts empty, with the three suggested prompts', () => {
    open('/assistant')
    expect(screen.getByRole('heading', { name: 'Assistant' })).toBeTruthy()
    expect(screen.getByText('Ask about a trip')).toBeTruthy()
    for (const prompt of [
      'Plan a day trip to Sintra',
      'My flight is delayed. What changes?',
      'Find dinner near the stay in Kyoto',
    ]) {
      expect(screen.getByRole('button', { name: prompt })).toBeTruthy()
    }
  })

  it('plays a suggested prompt’s turn: plan, tool calls, text, approval and sources', async () => {
    open('/assistant')
    await userEvent.click(screen.getByRole('button', { name: 'Plan a day trip to Sintra' }))
    expect(await screen.findByText('Book Pena Palace for two?', undefined, WAIT)).toBeTruthy()
    // The person's message, and the same prompt in the row above the composer.
    expect(screen.getAllByText('Plan a day trip to Sintra')).toHaveLength(2)
    expect(screen.getByText(/You already have the 09:15 train/)).toBeTruthy()
    expect(screen.getByText('Check the train already booked')).toBeTruthy()
    expect(screen.getByText('read_itinerary')).toBeTruthy()
    expect(screen.getByText('search_tickets')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Pena Palace: opening times/ })).toBeTruthy()
  })

  it('adds the booking to the trip when the person approves', async () => {
    open('/assistant')
    await userEvent.click(screen.getByRole('button', { name: 'Plan a day trip to Sintra' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Book it' }, WAIT))
    expect(await screen.findByText(/Booked\. Pena Palace is on day 3/)).toBeTruthy()
    navigate('/trips/trip-lisbon')
    expect(await screen.findByRole('link', { name: /Pena Palace/ })).toBeTruthy()
  })

  it('books nothing when the person declines', async () => {
    open('/assistant')
    await userEvent.click(screen.getByRole('button', { name: 'Plan a day trip to Sintra' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Not now' }, WAIT))
    expect(await screen.findByText(/Not booked\./)).toBeTruthy()
    navigate('/trips/trip-lisbon')
    await screen.findByRole('heading', { name: 'Lisbon in spring' })
    expect(screen.queryByRole('link', { name: /Pena Palace/ })).toBeNull()
  })

  it('answers typed text with the fallback', async () => {
    open('/assistant')
    const composer = screen.getByRole('textbox', { name: 'Message the assistant' })
    await userEvent.type(composer, 'What is the weather in Lisbon?{Enter}')
    expect(await screen.findByText(/This assistant follows a script/, undefined, WAIT)).toBeTruthy()
    expect(screen.getByText('What is the weather in Lisbon?')).toBeTruthy()
  })

  it('stops a reply that is streaming, and keeps what had arrived', async () => {
    open('/assistant', { pace: SLOW })
    await userEvent.click(
      screen.getByRole('button', { name: 'My flight is delayed. What changes?' }),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Stop' }, WAIT))
    expect(await screen.findByText('Stopped before it finished.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull()
    // Nothing more arrives after the stop.
    await new Promise((resolve) => setTimeout(resolve, 600))
    expect(screen.queryByText(/Nothing else moves/)).toBeNull()
    expect(screen.queryByRole('link', { name: /OB 214 live status/ })).toBeNull()
  })
})
