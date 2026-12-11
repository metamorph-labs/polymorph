#!/usr/bin/env node
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

/**
 * `pnpm docs:index [--check]` puts an index of sections at the top of each long guide in
 * `docs/`: one line per `##` heading, with its `###` headings after it, in an HTML comment under
 * the title. A reader of the file, an agent among them, sees where each subject is from the first
 * lines. The docs site and GitHub draw their own contents from the headings and do not show a
 * comment, so the index is not drawn twice.
 *
 * A guide gets an index when it is longer than `LONG_GUIDE_BYTES`, and keeps it after that, so a
 * guide near the threshold does not gain and lose it with each edit. `--check` writes nothing and
 * exits 1 naming each guide whose index is missing or differs from its headings;
 * `apps/docs/src/docs-index.test.ts` holds the same inside the suite.
 */

export const ROOT = resolve(import.meta.dirname, '..')

/** A guide longer than this, in bytes, opens with an index. */
export const LONG_GUIDE_BYTES = 100_000

const OPEN = '<!-- Sections of this page, kept by `pnpm docs:index` from its headings.'
const CLOSE = '-->'
const FENCE = /^\s*(`{3,}|~{3,})/

/** The `##` headings of a guide outside code fences, each with its `###` headings. */
export function sections(source) {
  const found = []
  let fence = null
  for (const line of source.split('\n')) {
    const marker = FENCE.exec(line)?.[1]
    if (fence !== null) {
      // A fence closes on a line of its own character, at least as long, with nothing after it.
      const closes = marker !== undefined && line.trim() === marker && marker[0] === fence[0]
      if (closes && marker.length >= fence.length) fence = null
      continue
    }
    if (marker !== undefined) {
      fence = marker
      continue
    }
    const heading = /^(##|###) (.+?)\s*#*\s*$/.exec(line)
    if (heading === null) continue
    if (heading[1] === '##') found.push({ title: heading[2], children: [] })
    else found.at(-1)?.children.push(heading[2])
  }
  return found
}

/** The index block for a guide's source. */
export function indexBlock(source) {
  const lines = sections(source).map(({ title, children }) =>
    children.length === 0 ? `- ${title}` : `- ${title}: ${children.join('; ')}`,
  )
  return [OPEN, ...lines, CLOSE].join('\n')
}

/** The guide with its index under the title, written or replaced. */
export function withIndex(source) {
  const block = indexBlock(source)
  const start = source.indexOf(`${OPEN}\n`)
  if (start !== -1) {
    const end = source.indexOf(`\n${CLOSE}\n`, start)
    return `${source.slice(0, start)}${block}${source.slice(end + CLOSE.length + 1)}`
  }
  const title = /^# .*\n\n/.exec(source)
  if (title === null) throw new Error('a guide opens with its `#` title and a blank line')
  const at = title[0].length
  return `${source.slice(0, at)}${block}\n\n${source.slice(at)}`
}

/** Whether a guide carries an index, or is long enough to need one. */
export function needsIndex(source, bytes) {
  return bytes > LONG_GUIDE_BYTES || source.includes(`${OPEN}\n`)
}

/** Each guide that needs an index, as `{ path, current, next }`. */
export function guides(root = ROOT) {
  const dir = resolve(root, 'docs')
  return readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .sort()
    .map((name) => {
      const file = resolve(dir, name)
      const current = readFileSync(file, 'utf8')
      return { path: `docs/${name}`, file, current, bytes: statSync(file).size }
    })
    .filter(({ current, bytes }) => needsIndex(current, bytes))
    .map(({ path, file, current }) => ({ path, file, current, next: withIndex(current) }))
}

function main(argv) {
  const stale = guides().filter(({ current, next }) => current !== next)
  if (argv.includes('--check')) {
    for (const { path } of stale) {
      console.error(
        `docs:index: ${path}'s index differs from its headings — run \`pnpm docs:index\``,
      )
    }
    return stale.length === 0 ? 0 : 1
  }
  for (const { path, file, next } of stale) {
    writeFileSync(file, next)
    console.error(`docs:index: ${path}`)
  }
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = main(process.argv.slice(2))
}
