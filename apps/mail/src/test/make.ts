import { richTextFromText } from '@polymorph/engine/rich-text'

import type { Conversation, Draft, Message, Party } from '../data/types'

/** Small conversations for the logic tests, which need no seed. */

export const ME: Party = { name: 'Maya Okafor', email: 'maya@haldenrowe.example' }
export const IDA: Party = { name: 'Ida Brandt', email: 'ida@northlight.example' }
export const OMAR: Party = { name: 'Omar Haddad', email: 'omar@northlight.example' }

export function message(id: string, patch: Partial<Message> = {}): Message {
  return {
    id,
    from: IDA,
    to: [ME],
    cc: [],
    at: '2026-03-01T09:00:00.000Z',
    body: richTextFromText('The drawings are attached.'),
    attachments: [],
    read: true,
    state: 'received',
    ...patch,
  }
}

export function conversation(id: string, patch: Partial<Conversation> = {}): Conversation {
  return {
    id,
    account: 'work',
    subject: 'Site drawings',
    messages: [message(`${id}-1`)],
    labels: [],
    starred: false,
    place: 'inbox',
    ...patch,
  }
}

export function draft(patch: Partial<Draft> = {}): Draft {
  return {
    id: 'd1',
    mode: 'new',
    account: 'work',
    to: [],
    cc: [],
    subject: '',
    body: richTextFromText(''),
    attachments: [],
    savedAt: '2026-03-04T14:30:00.000Z',
    ...patch,
  }
}
