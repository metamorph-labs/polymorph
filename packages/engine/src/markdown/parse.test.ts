import { describe, expect, it } from 'vitest'

import {
  markdownImageShown,
  parseInlines,
  parseMarkdown,
  safeHref,
  type MarkdownBlock,
} from './parse'

/**
 * The parser every framework's Markdown renders from. The members' tests
 * check which member draws each kind; these check the tree.
 */

/** The React fixture's `structure` and `table` entries' sources. */
const STRUCTURE = `## What changed

1. Retries now carry the original idempotency key.
2. The backoff cap moved from three attempts to five.
   - The first retry still fires after two seconds.
   - Each later one doubles the wait.
3. A \`429\` from the receiver is retried; a \`410\` is not.

### Why it matters

A duplicate delivery is refused rather than applied twice, which is what the ~~old~~ previous behaviour could not promise.`

const TABLE = `| Attempt | Wait | Cumulative |
| --- | ---: | ---: |
| 1 | 2s | 2s |
| 2 | 4s | 6s |
| 3 | 8s | 14s |
| 4 | 16s | 30s |
| 5 | 32s | 62s |`

describe('the parser', () => {
  it('parses the block syntax a model writes', () => {
    const blocks = parseMarkdown(STRUCTURE)
    expect(blocks.map((block) => block.kind)).toEqual(['heading', 'list', 'heading', 'paragraph'])
    const list = blocks[1]
    expect(list?.kind === 'list' && list.ordered).toBe(true)
    expect(list?.kind === 'list' && list.items).toHaveLength(3)
    const second = list?.kind === 'list' ? list.items[1] : []
    expect(second?.map((block) => block.kind)).toEqual(['paragraph', 'list'])
  })

  it('parses a pipe table with its alignments', () => {
    const [table] = parseMarkdown(TABLE)
    expect(table?.kind).toBe('table')
    if (table?.kind !== 'table') return
    expect(table.align).toEqual([null, 'end', 'end'])
    expect(table.rows).toHaveLength(5)
  })

  it('keeps an open fence as the code received so far, and closes it at the closing fence', () => {
    const [open] = parseMarkdown('```ts\nconst a = 1')
    expect(open).toEqual({ kind: 'code', lang: 'ts', text: 'const a = 1', closed: false })
    const [closed] = parseMarkdown('```ts\nconst a = 1\n```')
    expect(closed?.kind === 'code' && closed.closed).toBe(true)
  })

  it('parses an unfinished emphasis as literal text', () => {
    expect(parseInlines('a **bold')).toEqual([{ kind: 'text', text: 'a **bold' }])
    expect(parseInlines('a **bold** word')).toEqual([
      { kind: 'text', text: 'a ' },
      { kind: 'strong', children: [{ kind: 'text', text: 'bold' }] },
      { kind: 'text', text: ' word' },
    ])
    // snake_case is three words, not an emphasis.
    expect(parseInlines('use snake_case_names here')).toEqual([
      { kind: 'text', text: 'use snake_case_names here' },
    ])
  })

  it('parses a citation only when the reply has that many sources', () => {
    expect(parseInlines('as shown [2].', { citations: 3 })).toEqual([
      { kind: 'text', text: 'as shown ' },
      { kind: 'citation', index: 2 },
      { kind: 'text', text: '.' },
    ])
    expect(parseInlines('as shown [2].', { citations: 1 })).toEqual([
      { kind: 'text', text: 'as shown [2].' },
    ])
    // A bracket that opens a link is a link, however many sources there are.
    expect(parseInlines('[1](https://a.example)', { citations: 3 })[0]?.kind).toBe('link')
  })

  it('rejects unsafe link targets', () => {
    expect(safeHref('https://a.example/x')).toBe('https://a.example/x')
    expect(safeHref('/relative')).toBe('/relative')
    expect(safeHref('mailto:a@example.org')).toBe('mailto:a@example.org')
    expect(safeHref('javascript:alert(1)')).toBeNull()
    expect(safeHref('JAVA\u0000SCRIPT:alert(1)')).toBeNull()
    expect(safeHref('data:text/html,hi')).toBeNull()
    // A browser drops the space a control character hid from a trim.
    expect(safeHref('\u0001 javascript:alert(1)')).toBeNull()
    expect(safeHref(' \u0002\t javascript:alert(1)')).toBeNull()
  })

  it('draws a picture whose address content may not hold as its alternative text', () => {
    expect(parseInlines('see ![the chart](javascript:alert(1)) here')).toEqual([
      { kind: 'text', text: 'see the chart here' },
    ])
    expect(parseInlines('![a](//tracker.example.net/p.png)')).toEqual([{ kind: 'text', text: 'a' }])
    expect(parseInlines('![a](https://pictures.example.org/a.png)')).toEqual([
      { kind: 'image', alt: 'a', src: 'https://pictures.example.org/a.png' },
    ])
  })
})

describe('which pictures a Markdown draws', () => {
  const picture = 'https://pictures.example.org/a.png'

  it('draws every picture by default, and none when refused', () => {
    expect(markdownImageShown(picture)).toBe(true)
    expect(markdownImageShown(picture, 'allowed')).toBe(true)
    expect(markdownImageShown(picture, 'refused')).toBe(false)
  })

  it('draws a picture from a listed host only, compared as a URL parser writes a host', () => {
    expect(markdownImageShown(picture, ['pictures.example.org'])).toBe(true)
    expect(markdownImageShown(picture, ['Pictures.Example.org.'])).toBe(true)
    expect(markdownImageShown('http://pictures.example.org/a.png', ['pictures.example.org'])).toBe(
      true,
    )
    expect(markdownImageShown(picture, ['example.org'])).toBe(false)
    expect(
      markdownImageShown('https://cdn.pictures.example.org/a.png', ['pictures.example.org']),
    ).toBe(false)
    expect(markdownImageShown('https://tracker.example.net/p.png', ['pictures.example.org'])).toBe(
      false,
    )
    expect(markdownImageShown(picture, [])).toBe(false)
  })

  it('refuses a relative picture under a list, because it names no host', () => {
    expect(markdownImageShown('/pictures/a.png', ['pictures.example.org'])).toBe(false)
    expect(markdownImageShown('mailto:a@pictures.example.org', ['pictures.example.org'])).toBe(
      false,
    )
  })
})

/* -------------------------------------------------------------------------- */
/* Reuse while a reply arrives                                                 */
/* -------------------------------------------------------------------------- */

/** The React fixture's other sources, and constructs that end or continue across a blank line. */
const PROSE = `The retry schedule is **exponential** with a cap at five attempts. The first retry fires after two seconds and each one after that *doubles* the wait, so the fifth lands about a minute after the first.

Every attempt carries the original \`Idempotency-Key\` header — see [the delivery guide](https://docs.example.org/webhooks/retries) for the exact timings.`

const FENCE = `Add the header to every request:

\`\`\`ts
const response = await fetch(url, {
  method: 'POST',

  headers: { 'Idempotency-Key': key },
  body,
})
\`\`\`

The key is honoured for 24 hours.`

const QUOTE = `> Deliveries are retried with exponential backoff, up to five attempts.

---

That line is the whole contract [1].`

const EDGES = `Setext heading
===

- one

- two
  continued lazily

  a second paragraph in two

1. first
2) another kind

Interrupting paragraph
2. not a list here
1. a list here

    indented code-looking text

| a | b |
| --- | --- |
| 1 | 2 |

after the table
***
\`\`\`
open fence with a blank line

and more`

/** A long reply of headings, paragraphs, lists and fences, tens of kilobytes long. */
const LONG = Array.from(
  { length: 60 },
  (_, index) =>
    `## Heading ${index}\n\n${'Some **bold** text with `code` and a [link](https://example.com) and more words here to fill. '.repeat(4)}\n\n- item one\n- item two\n\n\`\`\`ts\nconst x = ${index}\n\`\`\`\n`,
).join('\n')

/** A small seeded generator, so a failure names the cut that broke. */
function random(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648
    return state / 2_147_483_648
  }
}

describe('a parse that reuses the blocks an earlier one closed', () => {
  it('equals a parse of the whole text at every cut of every fixture', () => {
    for (const fixture of [
      PROSE,
      STRUCTURE,
      FENCE,
      TABLE,
      QUOTE,
      EDGES,
      EDGES.replace(/\n/g, '\r\n'),
    ]) {
      for (let end = 0; end <= fixture.length; end += 1) {
        const text = fixture.slice(0, end)
        expect(parseMarkdown(text, { citations: 1, reuse: true }), JSON.stringify(text)).toEqual(
          parseMarkdown(text, { citations: 1 }),
        )
      }
    }
  })

  it('equals a parse of the whole text at random cuts of a long reply, in order and out of it', () => {
    const next = random(7)
    let end = 0
    while (end < LONG.length) {
      end = Math.min(LONG.length, end + 1 + Math.floor(next() * 60))
      const text = LONG.slice(0, end)
      expect(parseMarkdown(text, { reuse: true }), `the cut at ${end}`).toEqual(parseMarkdown(text))
    }
    for (let probe = 0; probe < 50; probe += 1) {
      const text = LONG.slice(0, Math.floor(next() * LONG.length))
      expect(parseMarkdown(text, { reuse: true }), `the cut at ${text.length}`).toEqual(
        parseMarkdown(text),
      )
    }
  })

  it('keeps each closed block’s identity while the reply grows', () => {
    let before: MarkdownBlock[] = []
    let kept = 0
    for (let end = 20; end <= LONG.length; end += 20) {
      const after = parseMarkdown(LONG.slice(0, end), { reuse: true })
      let same = 0
      while (same < before.length - 1 && after[same] === before[same]) same += 1
      kept += same
      // Everything but the last two blocks is closed once a later block has begun.
      expect(same, `the cut at ${end}`).toBeGreaterThanOrEqual(Math.max(0, before.length - 3))
      before = after
    }
    expect(kept).toBeGreaterThan(10_000)
  })

  it('keeps two replies that arrive together apart, and starts again for a text that does not extend', () => {
    const answer = LONG.slice(0, 4_000)
    const thought = QUOTE.repeat(20)
    for (let end = 0; end <= 4_000; end += 37) {
      for (const text of [answer.slice(0, end), thought.slice(0, end)]) {
        expect(parseMarkdown(text, { reuse: true })).toEqual(parseMarkdown(text))
      }
    }
    const regenerated = `## Another answer\n\n${PROSE}`
    expect(parseMarkdown(regenerated, { reuse: true })).toEqual(parseMarkdown(regenerated))
  })

  it('does not reuse blocks parsed for another number of sources', () => {
    const text = 'One [1].\n\nTwo [2].\n\nThree'
    parseMarkdown(text, { citations: 1, reuse: true })
    expect(parseMarkdown(`${text} more`, { citations: 2, reuse: true })).toEqual(
      parseMarkdown(`${text} more`, { citations: 2 }),
    )
  })
})
