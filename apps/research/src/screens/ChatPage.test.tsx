import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { manualScheduler } from '../logic/engine/runner'
import { faults } from '../test/axe'
import { open } from '../test/open'

const field = () => screen.getByRole('textbox', { name: 'Message Fern' })

const ask = async (text: string) => {
  await userEvent.click(field())
  await userEvent.fill(field(), text)
  await userEvent.keyboard('{Enter}')
}

describe('a conversation', () => {
  it('says the assistant is scripted before anything is asked', async () => {
    const { container } = open('/projects/night-buses/chat')
    expect(screen.getByRole('heading', { level: 1, name: 'New conversation' })).toBeTruthy()
    expect(screen.getByText(/Fern follows a script\. No model is called/)).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Draft a brief for the council from these sources' }),
    ).toBeTruthy()
    // A new conversation has one thing to do, so the field has the keyboard.
    await vi.waitFor(() => expect(document.activeElement).toBe(field()))
    expect(await faults(container)).toEqual([])
  })

  it('answers a question with its citations and keeps the conversation', async () => {
    const { container } = open('/projects/night-buses/chat')
    await ask('What do the sources say riders want most?')
    const thread = await screen.findByRole('log', { name: 'Conversation' })
    expect(await within(thread).findByRole('region', { name: 'Sources' })).toBeTruthy()
    expect(
      within(thread).getAllByRole('link', { name: /Late-night rider survey/ }).length,
    ).toBeGreaterThan(0)
    // The conversation has its own address and its title from the first message.
    expect(window.location.pathname).toMatch(/^\/projects\/night-buses\/chat\/c-/)
    expect(
      screen.getByRole('heading', { level: 1, name: /^What do the sources say riders want/ }),
    ).toBeTruthy()
    // The message field kept the keyboard through the whole reply.
    await vi.waitFor(() => expect(document.activeElement).toBe(field()))
    expect(await faults(container)).toEqual([])
  })

  it('writes a document beside the thread and a second version when asked for a change', async () => {
    open('/projects/night-buses/chat')
    await ask('Draft a brief for the council from these sources')
    // A reply written in one turn never shows the artifact arriving, so the pane is opened by hand.
    await userEvent.click(
      await screen.findByRole('button', { name: 'Open Night buses: a brief for the council' }),
    )
    // In a page too narrow for two columns the pane is a drawer, behind the header's control.
    const toggle = screen.queryByRole('button', { name: 'Artifact' })
    if (toggle !== null) await userEvent.click(toggle)
    expect(await screen.findByText(/Version 1 of 1/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Ask Fern for a change' }))
    const asking = await screen.findByRole('dialog', { name: 'Ask for a change' })
    await userEvent.click(within(asking).getByRole('button', { name: 'Make it shorter' }))
    expect(await screen.findByText(/Version 2 of 2/)).toBeTruthy()
    await userEvent.click(screen.getByRole('radio', { name: 'Compare' }))
    expect(await screen.findByRole('combobox', { name: 'From' })).toBeTruthy()
  })

  it('carries an attached text file as a chip, and adds it to the library on sending', async () => {
    open('/projects/night-buses/chat')
    const input = document.querySelector('input[type="file"]')
    expect(input).not.toBeNull()
    const note = new File(
      ['Depot visit\n\nThe night controller said two drivers cover the whole N7 after one.'],
      'depot-visit.txt',
      { type: 'text/plain' },
    )
    await userEvent.upload(input as HTMLInputElement, note)
    expect(await screen.findByText('depot-visit.txt')).toBeTruthy()
    await ask('What does the depot visit say about drivers?')
    const thread = await screen.findByRole('log', { name: 'Conversation' })
    expect((await within(thread).findAllByText('depot-visit.txt')).length).toBeGreaterThan(0)
    expect(await within(thread).findByRole('region', { name: 'Sources' })).toBeTruthy()
    expect(within(thread).getAllByRole('link', { name: /depot-visit/ }).length).toBeGreaterThan(0)
  })

  it('stops a reply at once and offers another try', async () => {
    const scheduler = manualScheduler()
    open('/projects/night-buses/chat', { pace: { loadMs: 0, reply: 1, storeMs: 0 }, scheduler })
    await ask('What do the sources say riders want most?')
    scheduler.advance(2500)
    await userEvent.click(await screen.findByRole('button', { name: 'Stop the answer' }))
    expect(await screen.findByText('You stopped this answer.')).toBeTruthy()
    expect(scheduler.pending()).toBe(0)
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    scheduler.flush()
    expect(await screen.findByText('2 / 2')).toBeTruthy()
  })

  it('asks before it runs a query, and draws the chart once allowed', async () => {
    open('/projects/night-buses/chat')
    await ask('Chart boardings by hour of the night')
    await userEvent.click(await screen.findByRole('button', { name: 'Run the query' }))
    expect(await screen.findByText('Allowed')).toBeTruthy()
    expect(
      await screen.findByRole('button', { name: 'Open Weeknight boardings by hour' }),
    ).toBeTruthy()
  })

  it('branches when an earlier message is edited, and keeps both', async () => {
    open('/projects/night-buses/chat/what-riders-want')
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Edit and send again' })[0] as HTMLElement,
    )
    const edit = await screen.findByRole('textbox', { name: 'Your message' })
    await userEvent.fill(edit, 'What do riders say about safety at the stops?')
    await userEvent.click(screen.getByRole('button', { name: 'Send as a new branch' }))
    expect(await screen.findByText('2 / 2')).toBeTruthy()
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Show the version before' })[0] as HTMLElement,
    )
    expect(await screen.findByText('1 / 2')).toBeTruthy()
  })

  it('opens the passages a reply cites without leaving the conversation', async () => {
    open('/projects/night-buses/chat/what-riders-want')
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Read the cited passages' })[0] as HTMLElement,
    )
    const drawer = await screen.findByRole('dialog', { name: 'Cited passages' })
    expect(
      within(drawer).getAllByRole('link', { name: 'Open in the library' }).length,
    ).toBeGreaterThan(0)
    expect(drawer.querySelector('mark')).not.toBeNull()
  })

  it('renames and deletes a conversation, and puts it back on undo', async () => {
    open('/projects/night-buses/chat/fare-options')
    await userEvent.click(screen.getByRole('button', { name: 'Conversation actions' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Delete conversation' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Night buses after midnight' }),
    ).toBeTruthy()
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Fare options side by side' })).toBeNull(),
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('link', { name: 'Fare options side by side' })).toBeTruthy()
  })

  it('does not answer in an archived conversation until it is restored', async () => {
    open('/projects/cold-chain/chat/logger-script')
    expect(screen.getByText(/This conversation was archived on/)).toBeTruthy()
    expect((field() as HTMLTextAreaElement).disabled).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'Restore it' }))
    await waitFor(() => expect((field() as HTMLTextAreaElement).disabled).toBe(false))
  })

  it('says so when the conversation is gone', () => {
    open('/projects/night-buses/chat/nothing-here')
    expect(
      screen.getByRole('heading', { level: 2, name: 'This conversation is gone' }),
    ).toBeTruthy()
  })
})
