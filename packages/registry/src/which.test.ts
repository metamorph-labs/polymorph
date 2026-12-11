import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { describe, expect, it } from 'vitest'

/**
 * `pnpm which <path>` (`scripts/which.mjs`): the Vitest project that runs a file, the gates that
 * cover it and the generator that writes it, read from `vitest.config.ts`, the gate scripts in
 * `package.json`, the file's header, the plugin's list of files and `.gitignore`. Each case is a
 * file whose answer the repository already states elsewhere, so a change to how the answer is
 * read shows here as a wrong answer about a known file.
 */

const ROOT = resolve(import.meta.dirname, '../../..')

interface Answer {
  path: string
  projects: string[]
  beside: string[]
  packageProjects: Record<string, number>
  gates: { gate: string; why: string[] }[]
  command: string | null
  generator: string | null
}

interface Script {
  which: (paths: string[]) => Promise<Answer[]>
  repositoryPath: (path: string, cwd?: string) => string
  answerLines: (answer: Answer) => string[]
}

const script = (await import(pathToFileURL(resolve(ROOT, 'scripts/which.mjs')).href)) as Script

const contract = readdirSync(resolve(ROOT, 'platforms/ios/Sources/PolymorphUI/Generated')).find(
  (file) => file.endsWith('.swift'),
)

const PATHS = [
  'packages/registry/src/card.test.ts',
  'packages/react-ui/src/controls/button.test.tsx',
  'packages/react-ui/src/controls/Button.tsx',
  'packages/vue-ui/src/controls/Button.vue',
  'packages/native/src/kotlin-laws.test.ts',
  'platforms/ios/Sources/PolymorphUI/Button.swift',
  `platforms/ios/Sources/PolymorphUI/Generated/${contract ?? ''}`,
  'plugins/polymorph/skills/polymorph-screen/SKILL.md',
  'registry/system-card.md',
  'design/components/button.md',
  'docs/verification.md',
  'docs/screen-spec.md',
]

const answers = new Map((await script.which(PATHS)).map((answer) => [answer.path, answer]))
const answer = (path: string): Answer => {
  const found = answers.get(path)
  if (found === undefined) throw new Error(`no answer for ${path}`)
  return found
}
const gates = (path: string) => answer(path).gates.map((entry) => entry.gate)

describe('the project that runs a file', () => {
  it('is the project whose globs take a test file', () => {
    expect(answer('packages/registry/src/card.test.ts').projects).toEqual(['logic'])
    expect(answer('packages/react-ui/src/controls/button.test.tsx').projects).toEqual(['ui'])
    expect(answer('packages/registry/src/card.test.ts').command).toBe(
      'pnpm exec vitest run --project logic packages/registry/src/card.test.ts',
    )
  })

  it('is, for a source file, the project a test beside it joins and those its package runs', () => {
    const button = answer('packages/react-ui/src/controls/Button.tsx')
    expect(button.projects).toEqual([])
    expect(button.beside).toEqual(['ui'])
    expect(button.packageProjects['ui']).toBeGreaterThan(50)
    expect(button.command).toBe('pnpm exec vitest run --project ui packages/react-ui/src/controls')
  })

  it('is none for a file no project and no package test reaches', () => {
    const swift = answer('platforms/ios/Sources/PolymorphUI/Button.swift')
    expect(swift.projects).toEqual([])
    expect(swift.command).toBeNull()
  })
})

describe('the gates that cover a file', () => {
  it('names the web gate for the suite, and the engines gate for a browser project only', () => {
    expect(gates('packages/registry/src/card.test.ts')).toEqual(['pnpm gate'])
    expect(gates('packages/react-ui/src/controls/button.test.tsx')).toEqual([
      'pnpm gate',
      'pnpm gate:engines',
    ])
    const engines = answer('packages/react-ui/src/controls/button.test.tsx').gates[1]
    expect(engines?.why.join(' ')).toContain('ui-firefox, ui-webkit')
  })

  it('names a native gate by the paths its script runs and builds', () => {
    expect(gates('packages/native/src/kotlin-laws.test.ts')).toEqual([
      'pnpm gate',
      'pnpm gate:ios',
      'pnpm gate:android',
    ])
    expect(gates('platforms/ios/Sources/PolymorphUI/Button.swift')).toEqual(['pnpm gate:ios'])
  })
})

describe('the generator that writes a file', () => {
  it('is read from the file’s header', () => {
    expect(answer('docs/screen-spec.md').generator).toBe('pnpm spec:reference')
    expect(answer('packages/vue-ui/src/controls/Button.vue').generator).toBe('pnpm shells')
    expect(answer(`platforms/ios/Sources/PolymorphUI/Generated/${contract ?? ''}`).generator).toBe(
      'pnpm native:contracts',
    )
  })

  it('is read from the plugin’s list for a file with no header', () => {
    expect(answer('plugins/polymorph/skills/polymorph-screen/SKILL.md').generator).toBe(
      'pnpm agents',
    )
  })

  it('is read from `.gitignore` for a file git ignores', () => {
    expect(answer('registry/system-card.md').generator).toBe('pnpm registry')
  })

  it('is none for a file written by hand', () => {
    expect(answer('design/components/button.md').generator).toBeNull()
    // A long guide's index names the script that keeps it; the guide is still written by hand.
    expect(answer('docs/verification.md').generator).toBeNull()
    expect(script.answerLines(answer('design/components/button.md'))).toContain(
      '  generated: no; edit it by hand',
    )
  })
})

describe('a path', () => {
  it('is read from the repository root, and refused outside it', () => {
    expect(script.repositoryPath(resolve(ROOT, 'docs/verification.md'))).toBe(
      'docs/verification.md',
    )
    expect(script.repositoryPath('src/index.ts', resolve(ROOT, 'packages/registry'))).toBe(
      'packages/registry/src/index.ts',
    )
    expect(() => script.repositoryPath(resolve(ROOT, '..'))).toThrow(/is not in/)
  })
})
