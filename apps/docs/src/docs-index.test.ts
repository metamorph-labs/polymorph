import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { describe, expect, it } from 'vitest'

import { parseGuide } from './guides'

/**
 * The index at the top of each long guide (`pnpm docs:index`, `scripts/docs-index.mjs`): one
 * line per `##` heading with its `###` headings, in a comment under the title. A reader of the
 * file sees where each subject is from its first lines; the site draws its own contents and
 * none of the comment.
 */

const ROOT = resolve(import.meta.dirname, '../../..')

interface Guide {
  path: string
  current: string
  next: string
}

interface Script {
  LONG_GUIDE_BYTES: number
  guides: (root?: string) => Guide[]
  sections: (source: string) => { title: string; children: string[] }[]
  withIndex: (source: string) => string
}

const script = (await import(pathToFileURL(resolve(ROOT, 'scripts/docs-index.mjs')).href)) as Script
const guides = script.guides()

describe('the index of a long guide', () => {
  it('is what the guide’s headings say now (`pnpm docs:index`)', () => {
    const stale = guides.filter(({ current, next }) => current !== next).map(({ path }) => path)
    expect(stale, 'run `pnpm docs:index`').toEqual([])
  })

  it('opens every guide over the threshold, `docs/verification.md` among them', () => {
    expect(guides.map(({ path }) => path)).toContain('docs/verification.md')
    for (const { path, current } of guides) {
      expect(current.split('\n')[2], path).toMatch(/^<!-- Sections of this page/)
    }
  })

  it('is not drawn by the site, which draws its own contents', () => {
    const source = readFileSync(resolve(ROOT, 'docs/verification.md'), 'utf8')
    const parsed = parseGuide(source)
    expect(parsed.intro).not.toContain('Sections of this page')
    expect(parsed.intro).not.toContain('pnpm docs:index')
  })

  it('reads headings outside code fences only, and puts `###` headings beside their `##`', () => {
    const source = [
      '# Title',
      '',
      'Intro.',
      '',
      '## First',
      '',
      '```md',
      '## Not a heading',
      '```',
      '',
      '### Inner',
      '',
      '## Second',
      '',
    ].join('\n')
    expect(script.sections(source)).toEqual([
      { title: 'First', children: ['Inner'] },
      { title: 'Second', children: [] },
    ])
    const written = script.withIndex(source)
    expect(written).toContain('- First: Inner\n- Second\n-->\n\nIntro.')
    expect(script.withIndex(written)).toBe(written)
  })
})
