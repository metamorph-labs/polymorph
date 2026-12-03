import { richTextFromText } from '@polymorph/engine/rich-text'
import { describe, expect, it } from 'vitest'

import { IDA, ME, OMAR, conversation, draft, message } from '../test/make'
import {
  blankDraft,
  draftFor,
  isAddress,
  isUntouched,
  messageFrom,
  partyOf,
  replyRecipients,
  sendProblem,
  subjectFor,
  withSignature,
} from './compose'

const SIGNATURE = richTextFromText('Maya Okafor\nHalden & Rowe')
const NEW = {
  id: 'd9',
  at: '2026-03-04T14:30:00.000Z',
  account: 'work',
  signature: SIGNATURE,
  mine: [ME.email],
} as const

describe('addresses', () => {
  it('knows an address from a name', () => {
    expect(isAddress(' ida@northlight.example ')).toBe(true)
    expect(isAddress('ida')).toBe(false)
    expect(isAddress('ida@northlight')).toBe(false)
    expect(isAddress('ida brandt@northlight.example')).toBe(false)
  })

  it('names an address by its contact, whatever its case', () => {
    const contacts = [
      {
        id: 'c1',
        name: IDA.name,
        email: IDA.email,
        company: '',
        role: '',
        phone: '',
        notes: '',
        favourite: false,
        kind: 'work' as const,
      },
    ]
    expect(partyOf('IDA@northlight.example', contacts)).toEqual(IDA)
    expect(partyOf('new@else.example', contacts)).toEqual({
      name: 'new@else.example',
      email: 'new@else.example',
    })
  })
})

describe('answers', () => {
  const received = message('m1', {
    from: IDA,
    to: [ME, OMAR],
    cc: [{ name: 'Lena', email: 'lena@x.example' }],
  })

  it('replies to the sender, and to everyone but the person for reply all', () => {
    expect(replyRecipients(received, 'reply', [ME.email])).toEqual({ to: [IDA], cc: [] })
    expect(replyRecipients(received, 'replyAll', [ME.email])).toEqual({
      to: [IDA, OMAR],
      cc: [{ name: 'Lena', email: 'lena@x.example' }],
    })
    expect(replyRecipients(received, 'forward', [ME.email])).toEqual({ to: [], cc: [] })
  })

  it('answers the person’s own message to whom it went', () => {
    const sent = message('m2', { from: ME, to: [IDA], state: 'sent' })
    expect(replyRecipients(sent, 'reply', [ME.email]).to).toEqual([IDA])
  })

  it('prefixes a subject once', () => {
    expect(subjectFor('Site drawings', 'reply')).toBe('Re: Site drawings')
    expect(subjectFor('Re: Site drawings', 'replyAll')).toBe('Re: Site drawings')
    expect(subjectFor('Site drawings', 'forward')).toBe('Fwd: Site drawings')
    expect(subjectFor('Site drawings', 'new')).toBe('Site drawings')
  })

  it('starts a forward with the message’s files and a reply with none', () => {
    const file = { id: 'f1', name: 'plan.pdf', kind: 'pdf', size: 1200 } as const
    const held = conversation('a', { messages: [message('m1', { attachments: [file] })] })
    expect(draftFor(held, 'forward', NEW).attachments).toEqual([file])
    const reply = draftFor(held, 'reply', NEW)
    expect(reply.attachments).toEqual([])
    expect(reply).toMatchObject({ conversationId: 'a', messageId: 'm1', to: [IDA] })
  })
})

describe('drafts', () => {
  it('puts the signature under an empty first line', () => {
    const body = withSignature(SIGNATURE)
    expect(body.blocks).toHaveLength(SIGNATURE.blocks.length + 1)
    expect(body.blocks[0]).toEqual({ type: 'paragraph', content: [] })
  })

  it('knows a draft nobody has written in', () => {
    const fresh = blankDraft(NEW)
    expect(isUntouched(fresh, SIGNATURE)).toBe(true)
    expect(isUntouched({ ...fresh, subject: 'Hello' }, SIGNATURE)).toBe(false)
    expect(isUntouched({ ...fresh, to: [IDA] }, SIGNATURE)).toBe(false)
    expect(isUntouched({ ...fresh, body: richTextFromText('Hi') }, SIGNATURE)).toBe(false)
  })

  it('says what stops a send', () => {
    expect(sendProblem(draft())).toBe('noRecipient')
    expect(sendProblem(draft({ to: [IDA] }))).toBe('noSubject')
    expect(sendProblem(draft({ to: [IDA], subject: 'Hello' }))).toBeNull()
  })

  it('becomes a message that waits, quoting what it answers', () => {
    const answered = message('m1')
    const sending = messageFrom(draft({ to: [IDA], subject: 'Re' }), ME, NEW.at, answered)
    expect(sending).toMatchObject({ id: 'm-d1', state: 'sending', read: true, from: ME })
    expect(sending.quoted?.from).toEqual(IDA)
    const later = messageFrom(draft(), ME, NEW.at, undefined, '2026-03-05T08:00:00.000Z')
    expect(later).toMatchObject({ state: 'scheduled', sendAt: '2026-03-05T08:00:00.000Z' })
    expect(later.quoted).toBeUndefined()
  })
})
