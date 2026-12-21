import { useEffect, useState } from 'react'

/**
 * Each prop's default, as a member's spec writes it in its API table's Default column
 * (`design/components/button.md`: `variant` defaults to `'solid'`). The registry types each prop
 * but does not hold its default, so the inspector reads the spec of the member it shows. Each spec
 * is a chunk of its own, loaded the first time its member is inspected.
 */

const SPECS = import.meta.glob<string>('../../../../../design/{components,archetypes}/*.md', {
  query: '?raw',
  import: 'default',
})

/** The cells of a table row, with `\|` inside a cell kept as a bar. */
function cells(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, '|'))
}

/** A default as written in a cell, without its code marks and quotes; `null` for none. */
function defaultOf(cell: string): string | null {
  const code = /`([^`]*)`/.exec(cell)
  const text = (code?.[1] ?? cell).trim()
  if (text === '' || text === '—' || text === '-' || text === 'undefined') return null
  return text.replace(/^(['"])(.*)\1$/, '$2')
}

/**
 * The defaults a spec's API section writes for the member's own props, by prop name. Only the
 * tables before the section's first subheading are read: those under one are a part's.
 */
export function parseDefaults(markdown: string): Map<string, string> {
  const defaults = new Map<string, string>()
  const lines = markdown.split('\n')
  const start = lines.findIndex((line) => /^## API\b/.test(line))
  if (start === -1) return defaults
  let prop = -1
  let value = -1
  for (const line of lines.slice(start + 1)) {
    if (/^#{2,3} /.test(line)) break
    if (!line.trimStart().startsWith('|')) {
      prop = -1
      value = -1
      continue
    }
    const row = cells(line)
    if (prop === -1) {
      prop = row.findIndex((cell) => /^prop$/i.test(cell))
      value = row.findIndex((cell) => /^default$/i.test(cell))
      if (prop === -1 || value === -1) prop = value = -2
      continue
    }
    if (prop < 0 || row.every((cell) => /^:?-+:?$/.test(cell))) continue
    const name = /`([^`]+)`/.exec(row[prop] ?? '')?.[1]
    const written = defaultOf(row[value] ?? '')
    if (name !== undefined && written !== null && !defaults.has(name)) defaults.set(name, written)
  }
  return defaults
}

const loaded = new Map<string, Promise<Map<string, string>>>()

const EMPTY: ReadonlyMap<string, string> = new Map()

/** The defaults of the member whose spec is at `spec` (`design/components/button.md`). */
export function specDefaults(spec: string): Promise<Map<string, string>> {
  const held = loaded.get(spec)
  if (held !== undefined) return held
  const key = Object.keys(SPECS).find((path) => path.endsWith(`/${spec}`))
  const load = key === undefined ? undefined : SPECS[key]
  const read =
    load === undefined
      ? Promise.resolve(new Map<string, string>())
      : load().then(parseDefaults, () => new Map<string, string>())
  loaded.set(spec, read)
  return read
}

/** The defaults of a member's props, empty until its spec has loaded or when it has none. */
export function useDefaults(spec: string | null | undefined): ReadonlyMap<string, string> {
  const [read, setRead] = useState<{ spec: string; defaults: Map<string, string> } | null>(null)
  useEffect(() => {
    if (spec === null || spec === undefined) return
    let current = true
    void specDefaults(spec).then((defaults) => {
      if (current) setRead({ spec, defaults })
    })
    return () => {
      current = false
    }
  }, [spec])
  return read !== null && read.spec === spec ? read.defaults : EMPTY
}
