import { describe, expect, it } from 'vitest'

import { seed } from '../test/fixtures'
import { findConversations, passages, terms } from './search'
import { readSheet, toDocument, toMarkdown, tokens, writeSheet } from './text'
import { thread, titleFrom } from './tree'

describe('text', () => {
  it('cuts a text into tokens that join back to it', () => {
    const text = 'Run the N4 every 20 minutes.\n\n- one\n- two'
    expect(tokens(text).join('')).toBe(text)
  })

  it('reads a sheet, with quoted commas, and writes it back', () => {
    const text = writeSheet(
      ['Option', 'Cost (£)'],
      [
        ['A: flat, £2 fare', 310000],
        ['B "cap"', 120000],
      ],
    )
    const sheet = readSheet(text)
    expect(sheet.rows).toEqual([
      ['A: flat, £2 fare', '310000'],
      ['B "cap"', '120000'],
    ])
    expect(sheet.numeric).toEqual([false, true])
  })

  it('leaves a half-written row out while a sheet streams', () => {
    expect(readSheet('Hour,N4\n00:00,340\n01:00,2', true).rows).toEqual([['00:00', '340']])
    expect(readSheet('Hour,N4\n00:00,340\n01:00,2', false).rows).toHaveLength(2)
  })

  it('keeps a document through the editor and back', () => {
    const markdown = seed().artifacts.find(({ kind }) => kind === 'document')!.versions[0]!.text
    expect(toMarkdown(toDocument(markdown))).toBe(markdown)
    const marked =
      '# Title\n\nSome **bold**, *italic* and `code` with a [link](https://example.org).\n\n1. one\n2. two\n\n> quoted\n'
    expect(toMarkdown(toDocument(marked))).toBe(marked)
  })
})

describe('search', () => {
  it('drops the words that carry no meaning', () => {
    expect(terms('What did the nurse say about waiting?')).toEqual(['nurse', 'wait'])
  })

  it('finds the passage that answers, across sources', () => {
    const sources = seed().sources.filter(({ projectId }) => projectId === 'night-buses')
    const [first] = passages(sources, 'When does the late shift end at the hospital?')
    expect(first?.sourceId).toBe('nurse-interview')
    expect(passages(sources, 'zebra crossing quantum')).toEqual([])
  })

  it('finds a conversation by words in a reply, with a line that holds them', () => {
    const hits = findConversations(seed().conversations, 'solar column')
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.every(({ excerpt }) => excerpt.toLowerCase().includes('solar'))).toBe(true)
    expect(findConversations(seed().conversations, 'xylophone')).toEqual([])
  })
})

describe('the tree', () => {
  it('reads the branch the leaf is on', () => {
    const memo = seed().conversations.find(({ id }) => id === 'decision-memo')!
    const read = thread(memo)
    expect(read[0]?.text).toBe('Draft a decision memo for the packaging switch')
    expect(memo.messages.some(({ text }) => text === 'Draft a memo on the liner')).toBe(true)
  })

  it('names a conversation from its first words', () => {
    expect(titleFrom('What do the sources say riders want most?')).toBe(
      'What do the sources say riders want most',
    )
    expect(
      titleFrom('A very long question about the night bus network and everything in it').length,
    ).toBeLessThan(52)
  })
})
