import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * The browser surface must not depend on node-only modules.
 *
 * Studio checks documents in the page, through the project core
 * (`@polymorph/project`), with three subpaths: `@polymorph/spec/validate`,
 * `@polymorph/spec/schema` and `@polymorph/registry/shape`. A screen drawn at run time (`@polymorph/screen`)
 * reads those, `@polymorph/spec/action-type` and `@polymorph/spec/lower`, which
 * lowers a screen a design project wrote before it is drawn. They reach
 * `@polymorph/registry/platforms` and `@polymorph/registry/frameworks` for the
 * platform and framework names. They are useful only because they do NOT load
 * the registry builder's `node:fs`/`typescript` or the emitter's Prettier. This
 * law walks the transitive *value* import graph of each entry and fails on the
 * first node-only module in it. Type-only imports are erased
 * (`verbatimModuleSyntax`: statement-level `import type` emits nothing), so
 * they are skipped by the same rule the compiler applies. A module an entry
 * imports on first use (`import('./native/ios.gen')`) is walked too, because
 * the page loads it.
 *
 * `@polymorph/spec/emit-browser` emits every framework and platform in a page.
 * It is passed Prettier's standalone build and TypeScript by its caller, and
 * imports each native member package as data, so its graph holds neither.
 * `@polymorph/spec/prettier-standalone` is the formatter a page passes it:
 * Prettier's standalone build and plugins, the one part of Prettier that runs
 * in a page.
 */

const ROOT = resolve(import.meta.dirname, '../../..')

const ENTRIES = {
  '@polymorph/spec/validate': 'packages/spec/src/validate.ts',
  '@polymorph/spec/action-type': 'packages/spec/src/action-type.ts',
  '@polymorph/spec/schema': 'packages/spec/src/schema.ts',
  '@polymorph/spec/lower': 'packages/spec/src/lower.ts',
  '@polymorph/registry/shape': 'packages/registry/src/shape.ts',
  '@polymorph/spec/emit-browser': 'packages/spec/src/emit-browser.ts',
  '@polymorph/spec/prettier-standalone': 'packages/spec/src/prettier-standalone.ts',
}

const SUBPATHS: Record<string, string> = {
  '@polymorph/registry/shape': 'packages/registry/src/shape.ts',
  '@polymorph/registry/search': 'packages/registry/src/search.ts',
  '@polymorph/registry/exceptions': 'packages/registry/src/exceptions.ts',
  '@polymorph/registry/platforms': 'packages/registry/src/platforms.ts',
  '@polymorph/registry/frameworks': 'packages/registry/src/frameworks.ts',
  // The address props and the schemes an address may name, which the walk below reads through.
  '@polymorph/registry/runtime-members': 'packages/registry/src/runtime-members.ts',
  '@polymorph/spec/schema': 'packages/spec/src/schema.ts',
  '@polymorph/spec/validate': 'packages/spec/src/validate.ts',
  '@polymorph/spec/action-type': 'packages/spec/src/action-type.ts',
  '@polymorph/spec/lower': 'packages/spec/src/lower.ts',
  // The usage rules' definitions, which the red rules read too. It imports nothing.
  '@polymorph/rules/usage': 'packages/rules/src/usage.ts',
}

const FORBIDDEN = /^(node:|prettier$|typescript$|jiti$)/

/**
 * Prettier's builds for a page: the standalone formatter and its parser and printer plugins,
 * which import nothing. Prettier's root entry, which reads config files from disk, stays
 * forbidden above.
 */
const PRETTIER_FOR_A_PAGE =
  /^prettier\/(standalone|plugins\/(typescript|estree|html|babel|angular))$/

/** Value imports only. `import type` is skipped here, as the compiler erases it. */
function valueImportsOf(file: string): string[] {
  const source = readFileSync(file, 'utf8')
  const found: string[] = []
  const pattern = /(^|\n)\s*(import|export)\s+(type\s+)?([^'"]*?)from\s+['"]([^'"]+)['"]/g
  for (const match of source.matchAll(pattern)) {
    if (match[3] !== undefined) continue
    found.push(match[5] as string)
  }
  for (const match of source.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    found.push(match[1] as string)
  }
  return found
}

function walk(entry: string, seen = new Set<string>(), trail: string[] = []): string[] {
  const faults: string[] = []
  const file = resolve(ROOT, entry)
  if (seen.has(file)) return faults
  seen.add(file)

  for (const specifier of valueImportsOf(file)) {
    if (FORBIDDEN.test(specifier)) {
      faults.push(`${[...trail, entry].join(' → ')} imports \`${specifier}\``)
      continue
    }
    // A JSON module is data, which a bundler inlines, and imports nothing.
    if (specifier.startsWith('.') && specifier.endsWith('.json')) continue
    if (specifier.startsWith('.')) {
      const target = resolve(dirname(file), specifier)
      const candidate = target.endsWith('.ts') || target.endsWith('.tsx') ? target : `${target}.ts`
      faults.push(
        ...walk(candidate.slice(ROOT.length + 1), seen, [...trail, entry]).map((fault) => fault),
      )
      continue
    }
    if (PRETTIER_FOR_A_PAGE.test(specifier)) continue
    const mapped = SUBPATHS[specifier]
    if (mapped !== undefined) {
      faults.push(...walk(mapped, seen, [...trail, entry]))
      continue
    }
    // Any other bare package on the value graph is a surface change that needs a
    // stated reason. The check is deliberately strict.
    faults.push(`${[...trail, entry].join(' → ')} imports \`${specifier}\`, off the pure list`)
  }
  return faults
}

describe('the document-judging surface is browser-clean', () => {
  for (const [name, entry] of Object.entries(ENTRIES)) {
    it(name, () => {
      expect(walk(entry)).toEqual([])
    })
  }

  it('fails on the emitter, which the surface must not import', () => {
    const faults = walk('packages/spec/src/emit.ts')
    expect(faults.some((fault) => fault.includes('prettier'))).toBe(true)
    expect(faults.some((fault) => fault.includes('typescript'))).toBe(true)
  })

  it('fails on the node reader of a native member package, which reads files', () => {
    const faults = walk('packages/spec/src/native-package.ts')
    expect(faults.some((fault) => fault.includes('`node:fs`'))).toBe(true)
  })

  it('walks into the member packages the browser entry loads on first use', () => {
    const seen = new Set<string>()
    walk(ENTRIES['@polymorph/spec/emit-browser'], seen)
    for (const platform of ['ios', 'android']) {
      expect(seen.has(resolve(ROOT, `packages/spec/src/native/${platform}.gen.ts`)), platform).toBe(
        true,
      )
    }
  })
})
