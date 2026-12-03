import { screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { emptyRichText, richTextFromText } from '@polymorph/engine/rich-text'

import type { OutOfOffice, Persona, Preferences } from '../data/types'
import { open } from '../test/open'

/**
 * The serious and critical faults axe finds in what a test drew. Contrast is left to the theme's
 * law (`packages/theme/src/laws.test.ts`), which measures every pairing in both modes.
 */
async function faults(container: HTMLElement): Promise<string[]> {
  const result = await axe.run(container, {
    resultTypes: ['violations'],
    rules: { 'color-contrast': { enabled: false } },
  })
  return result.violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id }) => id)
}

const PERSONA: Persona = {
  id: 'maya',
  name: 'Maya Okafor',
  role: 'Operations lead, Halden & Rowe',
  accounts: {
    work: { id: 'work', label: 'Work', email: 'maya@haldenrowe.example' },
    personal: { id: 'personal', label: 'Personal', email: 'maya.okafor@fernpost.example' },
  },
}

const OFF: OutOfOffice = { on: false, start: '', end: '', subject: '', message: '' }

/** A work signature of two lines, no personal one, and no reply. */
function preferences(outOfOffice: OutOfOffice = OFF): Preferences {
  return {
    name: 'Maya Okafor',
    undoSeconds: 10,
    markReadOnOpen: true,
    afterArchive: 'next',
    liveReplies: false,
    density: 'system',
    signatures: {
      work: richTextFromText('Maya Okafor\nOperations lead'),
      personal: emptyRichText(),
    },
    outOfOffice,
  }
}

const openReplies = (outOfOffice?: OutOfOffice) =>
  open('/settings/replies', {
    initial: { persona: PERSONA, preferences: preferences(outOfOffice) },
  })

describe('Signature and reply settings', () => {
  it('shows each address’s signature, and says when there is none', () => {
    openReplies()
    expect(screen.getByText('Maya Okafor Operations lead')).toBeTruthy()
    expect(
      screen.getByText(
        'No signature yet. New messages from this address end with your words alone.',
      ),
    ).toBeTruthy()
  })

  it('edits a signature in a dialog, and saves it', async () => {
    openReplies()
    await userEvent.click(screen.getByRole('button', { name: 'Edit personal signature' }))
    const dialog = await screen.findByRole('dialog', { name: 'Personal signature' })
    const field = within(dialog).getByRole('textbox', {
      name: 'Signature for maya.okafor@fernpost.example',
    })
    await userEvent.click(field)
    await userEvent.type(field, 'Maya, at home')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save signature' }))
    expect(await screen.findByText('Personal signature saved')).toBeTruthy()
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByText('Maya, at home')).toBeTruthy()
  })

  it('ends a new message with the saved signature', async () => {
    open('/settings/replies', {
      initial: {
        persona: PERSONA,
        preferences: {
          ...preferences(),
          signatures: { work: emptyRichText(), personal: emptyRichText() },
        },
      },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Edit work signature' }))
    const dialog = await screen.findByRole('dialog', { name: 'Work signature' })
    const field = within(dialog).getByRole('textbox', {
      name: 'Signature for maya@haldenrowe.example',
    })
    await userEvent.click(field)
    await userEvent.type(field, 'Best, Maya')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save signature' }))
    expect(await screen.findByText('Work signature saved')).toBeTruthy()
    // A new message is written from the work address while the lists show both.
    await userEvent.click(screen.getByRole('button', { name: 'Compose' }))
    await vi.waitFor(() => expect(window.location.pathname).toMatch(/^\/compose\//))
    const body = await screen.findByRole('textbox', { name: 'Message' })
    await vi.waitFor(() => expect(body.textContent).toContain('Best, Maya'))
  })

  it('keeps the signature when the dialog is cancelled, and gives focus back', async () => {
    openReplies()
    const edit = screen.getByRole('button', { name: 'Edit work signature' })
    await userEvent.click(edit)
    const dialog = await screen.findByRole('dialog', { name: 'Work signature' })
    const field = within(dialog).getByRole('textbox', {
      name: 'Signature for maya@haldenrowe.example',
    })
    await userEvent.click(field)
    await userEvent.type(field, ' and more')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await vi.waitFor(() => expect(document.activeElement).toBe(edit))
    expect(screen.getByText('Maya Okafor Operations lead')).toBeTruthy()
  })

  it('turns the reply on for a week from today, with words to send', async () => {
    openReplies()
    const away = screen.getByRole('switch', { name: 'Reply while I am away' })
    await userEvent.click(away)
    expect(away.getAttribute('aria-checked')).toBe('true')
    expect(await screen.findByText('On from Wed 4 Mar to Tue 10 Mar.')).toBeTruthy()
    expect(await screen.findByText('Out-of-office reply on until Tue 10 Mar')).toBeTruthy()
    expect(screen.getByText('Away from my desk')).toBeTruthy()
    // The shell says the reply is on, on every page.
    expect(await screen.findByText('Your out-of-office reply is on until Tue 10 Mar.')).toBeTruthy()
  })

  it('keeps dates still to come when the reply is turned on', async () => {
    openReplies({ ...OFF, start: '2026-03-09', end: '2026-03-13' })
    await userEvent.click(screen.getByRole('switch', { name: 'Reply while I am away' }))
    expect(await screen.findByText('On from Mon 9 Mar to Fri 13 Mar.')).toBeTruthy()
  })

  it('turns the reply off', async () => {
    openReplies({
      on: true,
      start: '2026-03-02',
      end: '2026-03-06',
      subject: 'Away until Monday',
      message: 'I am back on Monday.',
    })
    expect(screen.getByText('On from Mon 2 Mar to Fri 6 Mar.')).toBeTruthy()
    const away = screen.getByRole('switch', { name: 'Reply while I am away' })
    await userEvent.click(away)
    expect(away.getAttribute('aria-checked')).toBe('false')
    expect(await screen.findByText('Out-of-office reply off')).toBeTruthy()
    expect(
      screen.getByText(
        'Off. Turn it on and Sorrel answers new mail for you once per conversation.',
      ),
    ).toBeTruthy()
  })

  it('names the dates field by its row', () => {
    openReplies({ ...OFF, start: '2026-03-09', end: '2026-03-13' })
    expect(screen.getByRole('group', { name: 'Dates' })).toBeTruthy()
  })

  it('edits the reply in a dialog, and refuses one with nothing to say', async () => {
    openReplies()
    await userEvent.click(screen.getByRole('button', { name: 'Edit reply' }))
    const dialog = await screen.findByRole('dialog', { name: 'Out-of-office reply' })
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Subject' }), 'Back on Monday')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save reply' }))
    expect(within(dialog).getByText('Write what the reply says.')).toBeTruthy()
    const message = within(dialog).getByRole('textbox', { name: 'Message' })
    await vi.waitFor(() => expect(document.activeElement).toBe(message))
    await userEvent.type(message, 'Ruth Abara answers for the office until then.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save reply' }))
    expect(await screen.findByText('Reply saved')).toBeTruthy()
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByText('Back on Monday')).toBeTruthy()
  })

  it('has no serious accessibility faults', async () => {
    const { container } = openReplies()
    expect(await faults(container)).toEqual([])
  })
})
