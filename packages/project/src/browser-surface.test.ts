import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * The package runs in a page, a worker and a server alike.
 *
 * Studio calls it in the browser, and the MCP server and the command line call it in node, so
 * every one of them gets the same answer only if the package needs nothing a page lacks. This law
 * walks the value import graph of every entry, as `packages/screen/src/browser-surface.test.ts`
 * walks the screen core's, and fails on a node module (`node:`), Prettier's node entry,
 * TypeScript, `jiti`, and any package off the list below. A package goes on the list only with
 * the reason it runs in a browser. Type-only imports are skipped, as the compiler erases them
 * (`verbatimModuleSyntax`), and so are the package's own tests.
 *
 * The walk follows `@polymorph/theme`, and the spec's validator with the registry modules it
 * reads, into their source, because the build inlines them: a node module one of them came to
 * import would reach the package's page through it.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const SRC = 'packages/project/src'

/** The workspace modules the build inlines, by specifier, and the file each names. */
const INLINED: Record<string, string> = {
  '@polymorph/theme': 'packages/theme/src/index.ts',
  // The screen spec's validator and schema, and the registry's pure modules they read: the same
  // modules the run-time core inlines (`packages/screen/src/browser-surface.test.ts`).
  '@polymorph/spec/schema': 'packages/spec/src/schema.ts',
  '@polymorph/spec/validate': 'packages/spec/src/validate.ts',
  '@polymorph/spec/action-type': 'packages/spec/src/action-type.ts',
  '@polymorph/registry/shape': 'packages/registry/src/shape.ts',
  // The exception audit and member slugs, which the operations and the system work read.
  '@polymorph/registry/exceptions': 'packages/registry/src/exceptions.ts',
  '@polymorph/registry/platforms': 'packages/registry/src/platforms.ts',
  '@polymorph/registry/frameworks': 'packages/registry/src/frameworks.ts',
  '@polymorph/registry/runtime-members': 'packages/registry/src/runtime-members.ts',
  '@polymorph/rules/usage': 'packages/rules/src/usage.ts',
}

/** The packages a module may import, each with why it runs in a browser. */
const BROWSER_SAFE: Record<string, string> = {
  culori: 'colour conversion over plain numbers, with no I/O; the engine ships it to pages',
  zod: 'schema validation over plain values, with no I/O; the engine ships it to pages',
}

/** Named, so a fault says which forbidden thing it found and not only that it is off the list. */
const FORBIDDEN = /^(node:|prettier$|typescript$|jiti$)/

const ENTRIES: Record<string, string> = {
  '.': 'index.ts',
  './propose': 'propose.ts',
}

/** Value imports only. `import type` is erased, as the compiler erases it. */
function valueImportsOf(file: string): string[] {
  const source = readFileSync(resolve(ROOT, file), 'utf8')
  const found: string[] = []
  const pattern = /(^|\n)\s*(import|export)\s+(type\s+)?([^'"]*?)from\s+['"]([^'"]+)['"]/g
  for (const match of source.matchAll(pattern)) {
    if (match[3] !== undefined) continue
    found.push(match[5] as string)
  }
  // A module loaded on first use is still part of the page that loads it.
  for (const match of source.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    found.push(match[1] as string)
  }
  return found
}

/** The module a relative specifier names, from the root: a file, or a directory's index. */
function moduleAt(target: string): string {
  const file = [target, `${target}.ts`, `${target}/index.ts`].find(
    (candidate) => candidate.endsWith('.ts') && existsSync(candidate),
  )
  if (file === undefined) throw new Error(`no module at ${target}`)
  return file.slice(ROOT.length + 1)
}

/** Every file an entry reaches, and every import that would not run in a page. */
function reach(entry: string): { files: Set<string>; faults: string[] } {
  const files = new Set<string>()
  const faults: string[] = []
  const walk = (file: string) => {
    if (files.has(file)) return
    files.add(file)
    for (const specifier of valueImportsOf(file)) {
      if (FORBIDDEN.test(specifier)) {
        faults.push(`${file} imports \`${specifier}\`, which does not run in a page`)
      } else if (specifier.startsWith('.')) {
        // A data file imports nothing.
        if (specifier.endsWith('.json')) continue
        walk(moduleAt(resolve(ROOT, dirname(file), specifier)))
      } else if (INLINED[specifier] !== undefined) {
        walk(INLINED[specifier])
      } else if (BROWSER_SAFE[specifier.split('/')[0] as string] === undefined) {
        faults.push(`${file} imports \`${specifier}\`, off the list of packages that run in a page`)
      }
    }
  }
  walk(`${SRC}/${entry}`)
  return { files, faults }
}

describe('the project core runs in a page', () => {
  for (const [name, entry] of Object.entries(ENTRIES)) {
    it(`@polymorph/project${name === '.' ? '' : name.slice(1)}`, () => {
      const { files, faults } = reach(entry)
      expect(faults).toEqual([])
      expect(files.size).toBeGreaterThan(1)
    })
  }

  it('walks into the theme engine it inlines', () => {
    expect(reach('propose.ts').files.has('packages/theme/src/index.ts')).toBe(true)
  })

  it('walks into the screen spec’s validator, which the checker runs', () => {
    expect(reach('index.ts').files.has('packages/spec/src/validate.ts')).toBe(true)
  })

  it('walks into the exception audit, which the operations and the system work read', () => {
    expect(reach('index.ts').files.has('packages/registry/src/exceptions.ts')).toBe(true)
  })

  it('would fail on the spec emitter, which loads Prettier and TypeScript', () => {
    const faults = reach('../../spec/src/emit.ts').faults
    expect(faults.some((fault) => fault.includes('`prettier`'))).toBe(true)
  })

  it('would fail on the registry builder, which reads files', () => {
    const faults = reach('../../registry/src/theme.ts').faults
    expect(faults.some((fault) => fault.includes('`node:fs`'))).toBe(true)
  })
})
