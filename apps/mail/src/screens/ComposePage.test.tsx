import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { IDA, draft } from '../test/make'
import { SLOW_SEND } from '../test/fixtures'
import { open } from '../test/open'

const WAIT = { timeout: 3000 }
const path = () => window.location.pathname

const READY = draft({ id: 'd1', to: [IDA], subject: 'Site visit on Friday' })

const openDraft = (held = READY, pace = SLOW_SEND) =>
  open('/compose/d1', { initial: { conversations: [], drafts: [held], arrivals: [] }, pace })

describe('Compose', () => {
  it('opens a draft with its fields, and passes axe', async () => {
    const { container } = openDraft()
    expect(screen.getByRole('heading', { level: 1, name: 'New message' })).toBeTruthy()
    expect((screen.getByRole('textbox', { name: 'Subject' }) as HTMLInputElement).value).toBe(
      'Site visit on Friday',
    )
    expect(screen.getByText('ida@northlight.example')).toBeTruthy()
    expect(await screen.findByRole('textbox', { name: 'Message' }, WAIT)).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('starts a new message from the shell and gives it an address', async () => {
    open('/mail/inbox', { initial: { conversations: [], drafts: [], arrivals: [] } })
    await userEvent.click(screen.getByRole('button', { name: 'Compose' }))
    await vi.waitFor(() => expect(path().startsWith('/compose/')).toBe(true))
    expect(await screen.findByRole('heading', { level: 1, name: 'New message' })).toBeTruthy()
  })

  it('refuses to send to nobody, then without a subject', async () => {
    openDraft(draft({ id: 'd1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText('Add at least one person to send it to.')).toBeTruthy()
    const to = screen.getByRole('combobox', { name: 'To' })
    await userEvent.type(to, 'ida@northlight.example{Enter}{Escape}')
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText('Give the message a subject.')).toBeTruthy()
    expect(path()).toBe('/compose/d1')
  })

  it('sends, and takes the message back while Undo is offered', async () => {
    openDraft()
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText('Sending…')).toBeTruthy()
    await vi.waitFor(() => expect(path()).toBe('/mail/inbox'))
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await vi.waitFor(() => expect(path()).toBe('/compose/d1'))
    expect(
      ((await screen.findByRole('textbox', { name: 'Subject' })) as HTMLInputElement).value,
    ).toBe('Site visit on Friday')
  })

  it('lets the message go after the undo window, into Sent', async () => {
    openDraft(READY, { ...SLOW_SEND, undoMs: 50 })
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText('Message sent', {}, WAIT)).toBeTruthy()
    await userEvent.click(screen.getByRole('link', { name: 'Sent' }))
    expect(await screen.findByRole('link', { name: 'Site visit on Friday' }, WAIT)).toBeTruthy()
  })

  it('saves what is typed, so the draft is in Drafts', async () => {
    openDraft()
    const subject = screen.getByRole('textbox', { name: 'Subject' })
    await userEvent.clear(subject)
    await userEvent.type(subject, 'Moved to Monday')
    await userEvent.click(screen.getByRole('link', { name: /Drafts/ }))
    expect(await screen.findByRole('link', { name: 'Moved to Monday' }, WAIT)).toBeTruthy()
  })

  it('schedules a message for later', async () => {
    openDraft()
    await userEvent.click(screen.getByRole('button', { name: 'More ways to send' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Send later' }))
    const dialog = await screen.findByRole('dialog', { name: 'Send later' }, WAIT)
    expect(dialog).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: /Tomorrow morning/ }))
    expect(await screen.findByText(/^Scheduled for /)).toBeTruthy()
    await userEvent.click(screen.getByRole('link', { name: 'Scheduled' }))
    expect(await screen.findByRole('link', { name: 'Site visit on Friday' }, WAIT)).toBeTruthy()
  })

  it('discards a written draft only after asking', async () => {
    openDraft()
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Discard draft' }))
    expect(await screen.findByText('Draft discarded')).toBeTruthy()
    await vi.waitFor(() => expect(path()).toBe('/mail/inbox'))
  })

  it('attaches a file the person picks, and names it', async () => {
    const { container } = openDraft()
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')
    expect(input).not.toBeNull()
    const file = new File(['plan'], 'ground-floor-plan.pdf', { type: 'application/pdf' })
    await userEvent.upload(input as HTMLInputElement, file)
    expect(await screen.findByText('ground-floor-plan.pdf', undefined, WAIT)).toBeTruthy()
  })

  it('says when the draft is gone', () => {
    open('/compose/none', { initial: { drafts: [] } })
    expect(screen.getByRole('heading', { name: 'This draft is gone' })).toBeTruthy()
  })
})
