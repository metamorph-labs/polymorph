import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { ESLint } from 'eslint'
import { getFileInfo } from 'prettier'
import { describe, expect, it } from 'vitest'

import { BUILD_OUTPUT_DIRECTORIES } from './sample-content'

/**
 * ESLint and Prettier read what the repository writes, and nothing a build writes.
 *
 * A native build leaves JSON, YAML and JavaScript inside the tree: SwiftPM's `.build/`, Gradle's
 * `build/` and `.gradle/`. A tool that walks into them fails the gate on files nobody wrote. An
 * example app's seed script is run once by its author and belongs to no package, so neither tool
 * reads it either.
 */

const ROOT = resolve(import.meta.dirname, '../../..')

const BUILT = [
  'platforms/ios/Examples/Plumbline/.build/arm64-apple-macosx/debug/description.json',
  'platforms/ios/.build/checkouts/a/b.js',
  'platforms/ios/.swiftpm/configuration/registries.json',
  'platforms/ios/Examples/Cairn/DerivedData/info.json',
  'platforms/android/.gradle/9.0/file.json',
  'platforms/android/examples/tidemark/.kotlin/sessions/a.json',
  'platforms/android/ui/build/reports/tests/js/report.js',
  'platforms/android/examples/tidemark/app/build/intermediates/a.json',
  'packages/engine/dist/index.js',
]

const SEED_SCRIPTS = [
  'platforms/ios/Examples/Cairn/seed.mjs',
  'platforms/android/examples/brindle/seed.mjs',
  'platforms/android/examples/fennel/art.mjs',
]

const READ = [
  'scripts/lint.mjs',
  'packages/react-ui/src/index.ts',
  'apps/sales/src/state/seed.ts',
  'packages/cli/bin/polymorph.js',
]

describe('what the linters leave alone', () => {
  const eslint = new ESLint({ cwd: ROOT })

  it.each([...BUILT, ...SEED_SCRIPTS])('eslint does not read %s', async (path) => {
    expect(await eslint.isPathIgnored(resolve(ROOT, path))).toBe(true)
  })

  it.each([...BUILT, ...SEED_SCRIPTS])('prettier does not read %s', async (path) => {
    const info = await getFileInfo(resolve(ROOT, path), {
      ignorePath: [resolve(ROOT, '.gitignore'), resolve(ROOT, '.prettierignore')],
    })
    expect(info.ignored).toBe(true)
  })

  it.each(READ)('both read %s', async (path) => {
    expect(await eslint.isPathIgnored(resolve(ROOT, path))).toBe(false)
    const info = await getFileInfo(resolve(ROOT, path), {
      ignorePath: [resolve(ROOT, '.gitignore'), resolve(ROOT, '.prettierignore')],
    })
    expect(info.ignored).toBe(false)
  })

  it('names every build output directory in both tools', () => {
    const config = readFileSync(resolve(ROOT, 'eslint.config.ts'), 'utf8')
    const ignore = readFileSync(resolve(ROOT, '.prettierignore'), 'utf8').split('\n')
    for (const directory of BUILD_OUTPUT_DIRECTORIES) {
      expect(config, directory).toContain(`'**/${directory}/**'`)
      expect(ignore, directory).toContain(directory)
    }
  })
})
