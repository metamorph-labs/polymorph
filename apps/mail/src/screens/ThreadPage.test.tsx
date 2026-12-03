import { richTextFromText } from '@polymorph/engine/rich-text'
import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { IDA, ME, conversation, message } from '../test/make'
import { open } from '../test/open'

const WAIT = { timeout: 3000 }

const THREAD = conversation('c1', {
  subject: 'Tile samples',
  messages: [
    message('c1-1', {
      body: richTextFromText('Which green do you prefer?'),
      attachments: [
        { id: 'a1', name: 'tile-board.svg', kind: 'picture', size: 48_000, art: 'tile-board' },
        { id: 'a2', name: 'quote.pdf', kind: 'pdf', size: 1_250_000 },
      ],
    }),
    message('c1-2', {
      from: ME,
      to: [IDA],
      state: 'sent',
      at: '2026-03-02T09:00:00.000Z',
      body: richTextFromText('The darker one.'),
      quoted: {
        from: IDA,
        at: '2026-03-01T09:00:00.000Z',
        body: richTextFromText('Which green do you prefer?'),
      },
    }),
  ],
})

const openThread = () =>
  open('/thread/c1', { initial: { conversations: [THREAD], drafts: [], arrivals: [] } })

describe('Conversation', () => {
  it('shows every message with who wrote it, and passes axe', async () => {
    const { container } = openThread()
    expect(screen.getByRole('heading', { level: 1, name: 'Tile samples' })).toBeTruthy()
    expect(screen.getByText('2 messages')).toBeTruthy()
    expect(screen.getAllByRole('article')).toHaveLength(2)
    expect(screen.getByText('The darker one.')).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('keeps a quoted reply folded until it is asked for', async () => {
    openThread()
    const quoted = screen.getByRole('button', { name: 'Quoted text' })
    expect(quoted.getAttribute('aria-expanded')).toBe('false')
    await userEvent.click(quoted)
    await vi.waitFor(() => expect(quoted.getAttribute('aria-expanded')).toBe('true'))
    expect(screen.getAllByText('Which green do you prefer?')).toHaveLength(2)
  })

  it('shows a picture in the lightbox and another file as a chip with its size', async () => {
    openThread()
    expect(screen.getByText('quote.pdf')).toBeTruthy()
    expect(screen.getByText(/1\.2 MB/)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: /^A sample board with six tiles/ }))
    const lightbox = await screen.findByRole('dialog', {}, WAIT)
    expect(within(lightbox).getByRole('img')).toBeTruthy()
  })

  it('starts a reply under the messages, addressed to the sender', async () => {
    openThread()
    await userEvent.click(screen.getByRole('button', { name: 'Reply' }))
    expect(await screen.findByRole('textbox', { name: 'Message' }, WAIT)).toBeTruthy()
    expect(screen.getByRole('radiogroup', { name: 'Reply' })).toBeTruthy()
    expect(screen.getByText('ida@northlight.example')).toBeTruthy()
  })

  it('archives from its toolbar and says so', async () => {
    openThread()
    await userEvent.click(screen.getByRole('button', { name: 'Archive' }))
    expect(await screen.findByText('Archived')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Move to inbox' })).toBeTruthy()
  })

  it('says when the address names no conversation', () => {
    open('/thread/nothing', { initial: { conversations: [THREAD] } })
    expect(screen.getByRole('heading', { name: 'This conversation is not here' })).toBeTruthy()
  })
})
