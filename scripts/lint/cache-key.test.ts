import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  besideInputs,
  ESLINT_CACHE_ROOT,
  eslintCacheLocation,
  LINT_INPUTS,
  lintCacheKey,
  lintInputs,
  pruneEslintCaches,
} from './cache-key.ts'

/**
 * The key `pnpm lint` names ESLint's cache by, tested on a copy of the inputs it reads: it changes
 * with a rule, a design file the rules read or the configuration, and with nothing else.
 */

const ROOT = resolve(import.meta.dirname, '../..')

let tree: string
beforeEach(() => {
  tree = mkdtempSync(join(tmpdir(), 'polymorph-lint-key-'))
  for (const path of Object.values(LINT_INPUTS).flat()) {
    cpSync(join(ROOT, path), join(tree, path), { recursive: true })
  }
  for (const path of besideInputs(ROOT)) {
    mkdirSync(join(tree, path, '..'), { recursive: true })
    cpSync(join(ROOT, path), join(tree, path))
  }
})
afterEach(() => rmSync(tree, { recursive: true, force: true }))

const write = (path: string, text: string) => {
  mkdirSync(join(tree, path, '..'), { recursive: true })
  writeFileSync(join(tree, path), text)
}

describe('the ESLint cache key', () => {
  it('is the same for the same tree, and the same as the repository’s', () => {
    const key = lintCacheKey(tree)
    expect(key).toMatch(/^[0-9a-f]{16}$/)
    expect(lintCacheKey(tree)).toBe(key)
    expect(lintCacheKey(ROOT)).toBe(key)
    expect(eslintCacheLocation(tree)).toBe(`${ESLINT_CACHE_ROOT}/${key}/`)
  })

  it('reads every rule source and the design files the rules import, and no test', () => {
    const inputs = lintInputs(ROOT)
    expect(inputs).toEqual(
      expect.arrayContaining([
        'packages/rules/src/rules/no-raw-styles.ts',
        'packages/rules/src/stylelint/emitted.ts',
        'packages/rules/scoped-token-owners.json',
        'design/icons.json',
        'design/motion/motion.json',
        'packages/theme/src/tokens.ts',
        'eslint.config.ts',
        'pnpm-lock.yaml',
      ]),
    )
    expect(inputs.filter((file) => /\.test\.[a-z]+$/.test(file))).toEqual([])
    expect(inputs.some((file) => file.startsWith('design/systems/'))).toBe(true)
    expect(inputs.some((file) => file.startsWith('design/palettes/'))).toBe(true)
  })

  it('changes when a rule changes, or a rule is added', () => {
    const key = lintCacheKey(tree)
    write('packages/rules/src/rules/no-raw-styles.ts', '// changed\n')
    const changed = lintCacheKey(tree)
    expect(changed).not.toBe(key)
    write('packages/rules/src/rules/a-new-rule.ts', 'export {}\n')
    expect(lintCacheKey(tree)).not.toBe(changed)
  })

  it('changes with a design file the rules read, the configuration or the lockfile', () => {
    for (const path of [
      'design/icons.json',
      'design/motion/motion.json',
      'packages/theme/src/tokens.ts',
      'eslint.config.ts',
      'pnpm-lock.yaml',
    ]) {
      const key = lintCacheKey(tree)
      write(path, `changed ${path}\n`)
      expect(lintCacheKey(tree), path).not.toBe(key)
    }
  })

  it('changes with a template or an app stylesheet a rule reads beside the file it lints', () => {
    const beside = besideInputs(ROOT)
    expect(beside.length).toBeGreaterThan(0)
    expect(beside.filter((file) => /(^|\/)(node_modules|dist)\//.test(file))).toEqual([])
    for (const path of [
      'apps/mail/src/pages/inbox.component.html',
      'apps/mail/src/zone.css',
      'packages/angular-ui/src/a-member/a-member.html',
    ]) {
      const key = lintCacheKey(tree)
      write(path, `changed ${path}\n`)
      expect(lintCacheKey(tree), path).not.toBe(key)
    }
  })

  it('stays the same when a recipe or a built page changes', () => {
    const key = lintCacheKey(tree)
    write('packages/recipes/src/actions/button.module.css', '.button {}\n')
    write('apps/mail/dist/index.html', '<p>built</p>\n')
    write('packages/elements-ui/node_modules/x/page.html', '<p>installed</p>\n')
    expect(lintCacheKey(tree)).toBe(key)
  })

  it('stays the same when a rule’s test, or a file the rules do not read, changes', () => {
    const key = lintCacheKey(tree)
    write('packages/rules/src/rules/no-raw-styles.test.ts', '// changed\n')
    write('packages/rules/README.md', 'changed\n')
    write('design/components/button.md', 'changed\n')
    write('apps/mail/src/App.tsx', 'export {}\n')
    expect(lintCacheKey(tree)).toBe(key)
  })
})

describe('the caches of other keys', () => {
  it('keep the three newest beside the current one, and nothing loose', () => {
    const dir = join(tree, ESLINT_CACHE_ROOT)
    const at = Date.now() / 1000
    for (const [index, name] of ['a', 'b', 'c', 'd', 'e'].entries()) {
      mkdirSync(join(dir, name), { recursive: true })
      utimesSync(join(dir, name), at - index * 60, at - index * 60)
    }
    writeFileSync(join(dir, '.cache_123'), '{}')
    expect(pruneEslintCaches(tree, 'e')).toEqual(['.cache_123', 'd'])
    expect(readdirSync(dir).sort()).toEqual(['a', 'b', 'c', 'e'])
    expect(pruneEslintCaches(join(tree, 'nowhere'), 'e')).toEqual([])
    expect(existsSync(join(dir, 'e'))).toBe(true)
  })
})
