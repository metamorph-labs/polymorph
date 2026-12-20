import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * Studio is a chunk of its own, which only a visit to `/studio` loads. The bundler keeps a module
 * out of the home page's files only while nothing the home page loads imports it, so this law
 * reads the site's sources: no module outside Studio's two folders imports a module inside them,
 * except `pages.ts`, which loads the page with a dynamic import. The site check holds the built
 * files to the same split and to the route's size (`scripts/site.mjs`).
 */

const SRC = resolve(import.meta.dirname)

/** Studio's folders, relative to `src/`. */
const STUDIO = ['studio/', 'harness/studio/']

/** The one module that loads Studio, and only by a dynamic import. */
const ENTRY = 'pages.ts'

const inStudio = (path: string) => STUDIO.some((folder) => path.startsWith(folder))

/** Every TypeScript module under `src/`, relative to it. */
function modules(dir = SRC): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return modules(path)
    return /\.tsx?$/.test(entry.name) ? [relative(SRC, path)] : []
  })
}

/** The relative imports a module makes: each specifier, and whether it is a dynamic import. */
function imports(source: string): { specifier: string; dynamic: boolean }[] {
  const found: { specifier: string; dynamic: boolean }[] = []
  const statics = /(?:^|\n)\s*(?:import|export)\b[^'"`;]*?from\s*['"](\.[^'"]+)['"]/g
  const bare = /(?:^|\n)\s*import\s*['"](\.[^'"]+)['"]/g
  const dynamics = /\bimport\(\s*['"](\.[^'"]+)['"]\s*\)/g
  for (const match of source.matchAll(statics)) found.push({ specifier: match[1]!, dynamic: false })
  for (const match of source.matchAll(bare)) found.push({ specifier: match[1]!, dynamic: false })
  for (const match of source.matchAll(dynamics)) found.push({ specifier: match[1]!, dynamic: true })
  return found
}

describe('the Studio split', () => {
  const site = modules().filter((path) => !inStudio(path) && !/\.test\.tsx?$/.test(path))

  it('reads the site’s modules', () => {
    expect(site).toContain(ENTRY)
    expect(site).toContain('App.tsx')
  })

  it('loads Studio from pages.ts alone, by a dynamic import', () => {
    const reaches: string[] = []
    for (const path of site) {
      const source = readFileSync(join(SRC, path), 'utf8')
      for (const { specifier, dynamic } of imports(source)) {
        const target = relative(SRC, resolve(SRC, dirname(path), specifier))
        if (!inStudio(target)) continue
        if (path === ENTRY && dynamic) continue
        reaches.push(`${path} imports ${specifier}${dynamic ? ' dynamically' : ''}`)
      }
    }
    expect(reaches).toEqual([])
  })

  it('finds the dynamic import it allows', () => {
    const source = readFileSync(join(SRC, ENTRY), 'utf8')
    expect(imports(source)).toContainEqual({ specifier: './studio/StudioPage', dynamic: true })
  })
})
