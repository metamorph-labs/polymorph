import { describe, expect, it } from 'vitest'

import { inlineText, parseMarkdown, type MarkdownBlock, type MarkdownInline } from './parse'

/**
 * What a hostile source can cost. A reply can repeat text another person wrote, and the parse
 * blocks the page or the server that runs it, so its time grows with the length of the source and
 * the tree it returns has a limited depth and a limited number of cells the source did not write.
 */

const MOST = 100_000
/** Far more than a parse of `MOST` characters needs on a busy machine, and less than one that grows with the square. */
const SLOW = 2_000

/** Sources about `n` characters long, each the worst case of an expression or a scan the parser holds. */
const HOSTILE: Record<string, (n: number) => string> = {
  'spaces inside a heading': (n) => `# a${' '.repeat(n)}x`,
  'hashes inside a heading': (n) => `# a${'#'.repeat(n)}x`,
  'a tilde fence that a backtick ends': (n) => `${'~'.repeat(n)}\``,
  'spaces after a fence that a backtick ends': (n) => `\`\`\`${' '.repeat(n)}a\``,
  'spaces around a table delimiter': (n) => `a|b\n${' '.repeat(n / 2)}-${' '.repeat(n / 2)}x`,
  'a table delimiter of many columns': (n) => `a|b\n${'- | '.repeat(n / 4)}x`,
  'a rule that a letter ends': (n) => `${'- '.repeat(n / 2)}x`,
  'quotes inside each other': (n) => `${'>'.repeat(n)}x`,
  'a wide table with short rows': (n) =>
    `${'a|'.repeat(n / 6)}\n${'-|'.repeat(n / 6)}\n${'|\n'.repeat(n / 6)}`,
  'brackets that never close': (n) => '['.repeat(n),
  'brackets with no target': (n) => `${'['.repeat(n / 2)}${']'.repeat(n / 2)}(`,
  'links whose target never closes': (n) => '[a]('.repeat(n / 4),
  'links inside each other': (n) => `${'['.repeat(n / 6)}a${'](/b)'.repeat(n / 6)}`,
  'emphasis that never closes': (n) => '*a _b **c __d ~~e '.repeat(n / 18),
  'emphasis inside each other': (n) => `${'*a _b '.repeat(n / 12)}x${' b_ a*'.repeat(n / 12)}`,
  'spaces inside a link’s target': (n) => `[a](b${' '.repeat(n)}x)`,
  'punctuation after an address': (n) => `http://a${'!'.repeat(n)}a`,
  'spaces before a line break': (n) => `${' x   '.repeat(n / 5)}${' '.repeat(n)}\nb`,
}

function blockDepth(blocks: readonly MarkdownBlock[]): number {
  return Math.max(
    0,
    ...blocks.map((block) => {
      if (block.kind === 'quote') return 1 + blockDepth(block.children)
      if (block.kind === 'list') return 1 + Math.max(0, ...block.items.map(blockDepth))
      return 0
    }),
  )
}

const inlineDepth = (nodes: readonly MarkdownInline[]): number =>
  Math.max(0, ...nodes.map((node) => ('children' in node ? 1 + inlineDepth(node.children) : 0)))

describe('a hostile source', () => {
  for (const [name, source] of Object.entries(HOSTILE)) {
    it(`is parsed in time that grows with its length: ${name}`, () => {
      // Lengths that double, so a parse that grows faster fails at the first slow one and does not
      // hold the suite.
      for (let length = MOST / 64; length <= MOST; length *= 2) {
        const text = source(Math.floor(length))
        const start = performance.now()
        parseMarkdown(text, { citations: 3 })
        expect(performance.now() - start, `at ${text.length} characters`).toBeLessThan(SLOW)
      }
    })
  }

  it('keeps the text of quotes and lists past the deepest level, at that level', () => {
    for (const marker of ['>', '- ']) {
      const at = (levels: number) => parseMarkdown(`${marker.repeat(levels)}deep`)
      expect(blockDepth(at(32))).toBe(32)
      expect(blockDepth(at(5_000))).toBe(32)
      expect(JSON.stringify(at(40))).toContain(`${marker.repeat(8)}deep`)
    }
  })

  it('keeps the text of links past the deepest level', () => {
    const [paragraph] = parseMarkdown(`${'['.repeat(500)}deep${'](/b)'.repeat(500)}`)
    const inside = paragraph?.kind === 'paragraph' ? paragraph.children : []
    expect(inlineDepth(inside)).toBe(33)
    expect(inlineText(inside)).toContain('deep')
  })

  it('ends a table where its short rows would add too many cells, and keeps the rest as text', () => {
    const wide = `${'a|'.repeat(1_000)}b\n${'-|'.repeat(1_000)}-\n`
    const [table, rest] = parseMarkdown(`${wide}${'x|y\n'.repeat(20)}`)
    expect(table?.kind === 'table' && table.rows).toHaveLength(10)
    expect(rest?.kind === 'paragraph' && inlineText(rest.children)).toBe(
      Array.from({ length: 10 }, () => 'x|y').join(' '),
    )
  })

  it('leaves a table whose rows are only a little short whole', () => {
    const [table, rest] = parseMarkdown(`a|b|c\n-|-|-\n${'x|y\n'.repeat(5_000)}`)
    expect(table?.kind === 'table' && table.rows).toHaveLength(5_000)
    expect(rest).toBeUndefined()
  })
})
