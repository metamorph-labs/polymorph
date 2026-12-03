import { richTextFromText } from '@polymorph/engine/rich-text'
import { describe, expect, it } from 'vitest'

import { OMAR, conversation, message } from '../test/make'
import {
  NO_FILTERS,
  excerptAround,
  fromQueryString,
  search,
  toQueryString,
  wordsOf,
} from './search'

const LONG =
  'We walked the site on Tuesday and the north wall is further along than the programme says. ' +
  'The scaffold comes down next week, after which the glazing contractor can measure the openings.'

const list = [
  conversation('drawings', {
    messages: [message('m1', { at: '2026-03-01T09:00:00.000Z' })],
    labels: ['clients'],
  }),
  conversation('site', {
    subject: 'Site visit notes',
    messages: [
      message('m2', {
        from: OMAR,
        at: '2026-03-03T09:00:00.000Z',
        body: richTextFromText(LONG),
        attachments: [{ id: 'f', name: 'wall.jpg', kind: 'picture', size: 10 }],
      }),
    ],
  }),
  conversation('gone', { subject: 'Site drawings again', place: 'trash' }),
]

describe('search', () => {
  it('finds nothing for an empty query with no filter', () => {
    expect(search(list, '  ', NO_FILTERS)).toEqual([])
  })

  it('matches every word, in the subject, the people or the text, and never the trash', () => {
    expect(search(list, 'site', NO_FILTERS).map((hit) => hit.conversation.id)).toEqual([
      'site',
      'drawings',
    ])
    expect(search(list, 'SCAFFOLD omar', NO_FILTERS).map((hit) => hit.conversation.id)).toEqual([
      'site',
    ])
    expect(search(list, 'scaffold drawings', NO_FILTERS)).toEqual([])
  })

  it('narrows by sender, label, attachment and dates', () => {
    const ids = (filters: Partial<typeof NO_FILTERS>) =>
      search(list, '', { ...NO_FILTERS, ...filters }).map((hit) => hit.conversation.id)
    expect(ids({ from: OMAR.email.toUpperCase() })).toEqual(['site'])
    expect(ids({ labelId: 'clients' })).toEqual(['drawings'])
    expect(ids({ attachment: true })).toEqual(['site'])
    expect(ids({ after: '2026-03-02' })).toEqual(['site'])
    expect(ids({ before: '2026-03-01' })).toEqual(['drawings'])
  })

  it('cuts the excerpt around the first word found', () => {
    const excerpt = excerptAround(LONG, ['glazing'])
    expect(excerpt.startsWith('…')).toBe(true)
    expect(excerpt).toContain('glazing')
    expect(excerptAround('Short text', ['text'])).toBe('Short text')
  })

  it('splits a query into lower-case words', () => {
    expect(wordsOf('  Site   VISIT ')).toEqual(['site', 'visit'])
  })
})

describe('the address of a search', () => {
  it('goes to a query string and back', () => {
    const filters = {
      from: 'omar@northlight.example',
      labelId: 'clients',
      attachment: true,
      after: '2026-03-01',
      before: '2026-03-04',
    }
    const text = toQueryString(' site visit ', filters, 3)
    expect(fromQueryString(text)).toEqual({ query: 'site visit', filters, page: 3 })
  })

  it('writes nothing for nothing, and reads nonsense as nothing', () => {
    expect(toQueryString('', NO_FILTERS, 1)).toBe('')
    expect(fromQueryString('?page=-2&after=soon')).toEqual({
      query: '',
      filters: NO_FILTERS,
      page: 1,
    })
  })
})
