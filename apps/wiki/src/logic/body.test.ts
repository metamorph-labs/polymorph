import { describe, expect, it } from 'vitest'

import { richTextAnnotations } from '@polymorph/engine/rich-text'

import { doc } from '../data/markup'
import {
  annotatePart,
  asLines,
  opening,
  outline,
  parts,
  plain,
  readTable,
  readingMinutes,
  slug,
  wordCount,
} from './body'

const page = doc(
  [
    'An opening line.',
    '# Costs',
    'What it costs, with `code` in it.',
    '```table\nPlan | Seats | Price\nDepot | 10 | £240\nNetwork | 50 | £900\n```',
    '> Warning: Check the price before you quote it.',
    '## Costs',
    '- One\n- Two',
    '```sh\npnpm test\n```',
    '### Deep',
    'The last words.',
  ].join('\n\n'),
)

describe('parts', () => {
  it('cuts a document at its headings, tables and callouts', () => {
    expect(parts(page).map((part) => part.kind)).toEqual([
      'prose',
      'heading',
      'prose',
      'table',
      'callout',
      'heading',
      'prose',
      'heading',
      'prose',
    ])
  })

  it('keeps a code block that is not a table in the prose', () => {
    const prose = parts(page).filter((part) => part.kind === 'prose')[2]
    expect(prose?.kind === 'prose' && prose.doc.blocks.map((block) => block.type)).toEqual([
      'list',
      'codeBlock',
    ])
  })

  it('gives two headings with the same words different ids', () => {
    const ids = parts(page).flatMap((part) => (part.kind === 'heading' ? [part.id] : []))
    expect(ids).toEqual(['costs', 'costs-2', 'deep'])
  })

  it('reads a callout’s tone from its first word and drops the word', () => {
    const callout = parts(page).find((part) => part.kind === 'callout')
    expect(
      callout?.kind === 'callout' && [callout.tone, callout.title, plain(callout.doc)],
    ).toEqual(['warning', 'Warning', 'Check the price before you quote it.'])
  })

  it('reads a code block with no language as a table when its first line says so', () => {
    const typed = doc('```\ntable\nA | B\n1 | 2\n```')
    const [only] = parts(typed)
    expect(only?.kind === 'table' && [only.head, only.rows]).toEqual([['A', 'B'], [['1', '2']]])
    expect(parts(doc('```\nA | B\n```'))[0]?.kind).toBe('prose')
  })
})

describe('readTable', () => {
  it('splits rows into cells, pads short rows and finds the columns of numbers', () => {
    expect(readTable('Plan | Seats | Price\nDepot | 10 | £240\nNetwork | 50')).toEqual({
      head: ['Plan', 'Seats', 'Price'],
      rows: [
        ['Depot', '10', '£240'],
        ['Network', '50', ''],
      ],
      numeric: [false, true, true],
    })
  })
})

describe('outline', () => {
  it('lists the first two levels of headings', () => {
    expect(outline(page)).toEqual([
      { id: 'costs', label: 'Costs', level: 1 },
      { id: 'costs-2', label: 'Costs', level: 2 },
    ])
  })
})

describe('slug', () => {
  it('makes an id of the words', () => {
    expect(slug('  What it costs, in £!  ')).toBe('what-it-costs-in')
    expect(slug('!!!')).toBe('section')
  })
})

describe('annotatePart', () => {
  it('anchors a range of one prose part and leaves the rest of the document as it was', () => {
    const prose = parts(page).filter((part) => part.kind === 'prose')[1]
    if (prose?.kind !== 'prose') throw new Error('no prose')
    const next = annotatePart(page, prose, { start: 0, end: 13 }, 't-1')
    expect(richTextAnnotations(next)).toEqual([
      expect.objectContaining({ id: 't-1', text: 'What it costs' }),
    ])
    expect(next.blocks.length).toBe(page.blocks.length)
    expect(plain(next)).toBe(plain(page))
  })
})

describe('asLines', () => {
  it('writes a paragraph as one line, under the title', () => {
    const lines = asLines('Title', page).split('\n')
    expect(lines.slice(0, 5)).toEqual(['Title', '', 'An opening line.', '', '# Costs'])
    expect(lines).toContain('> Warning: Check the price before you quote it.')
    expect(lines).toContain('- Two')
    expect(lines[lines.length - 1]).toBe('The last words.')
  })
})

describe('counting', () => {
  it('counts words and never reads in under a minute', () => {
    expect(wordCount(doc('One two three.'))).toBe(3)
    expect(wordCount(doc(''))).toBe(0)
    expect(readingMinutes(doc('Short.'))).toBe(1)
  })
})

describe('opening', () => {
  it('is the words before the first heading, without a heading’s own', () => {
    expect(opening(page)).toBe('An opening line.')
    expect(opening(doc('# Costs\n\nWhat it costs.\n\n# More\n\nThe rest.'))).toBe('What it costs.')
    expect(opening(doc('# Only a heading'))).toBe('')
  })
})
