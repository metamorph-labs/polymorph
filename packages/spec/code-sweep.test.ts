import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { buildRegistry, type Registry } from '@polymorph/registry'
import type { Framework } from '@polymorph/registry/frameworks'
import { describe, expect, it } from 'vitest'

import { appTemplate } from '../cli/src/init-template'
import { angularAppTemplate } from '../cli/src/init-template-angular'
import { solidAppTemplate } from '../cli/src/init-template-solid'
import { svelteAppTemplate } from '../cli/src/init-template-svelte'
import { vueAppTemplate } from '../cli/src/init-template-vue'
import { checkCode } from './src/code'

/**
 * The code check (`checkCode`) over every piece of code this repository
 * writes with the vocabulary: the apps, the fixtures the gates build, the
 * starters `polymorph init` writes, and the code blocks of the docs, the
 * specs and the skills an agent reads.
 *
 * All of it compiles or is meant to be copied, so a fault here is either a
 * real fault in that code or a fault the check invents. Either one fails: the
 * first is fixed where it is written, and the second is fixed in the check,
 * because a check that reports lawful code would be turned off.
 */

const ROOT = resolve(import.meta.dirname, '../..')
const registry: Registry = buildRegistry(ROOT)

const tracked = (...paths: string[]): string[] =>
  execFileSync('git', ['ls-files', ...paths], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter((path) => path !== '')

/** The framework a file is written in, by its extension and what it imports; `null` for a file with no markup. */
function frameworkOf(path: string, text: string): Framework | null {
  if (path.endsWith('.vue')) return 'vue'
  if (path.endsWith('.svelte')) return 'svelte'
  if (path.endsWith('.tsx') || path.endsWith('.jsx')) {
    return /from '(?:solid-js|@polymorph\/solid)/.test(text) ? 'solid' : 'react'
  }
  if (path.endsWith('.ts') && text.includes('@Component(')) return 'angular'
  return null
}

/** Each fault as `where rule message`, for a file read in the framework it is written in. */
function faultsIn(where: string, filename: string, text: string): string[] {
  const framework = frameworkOf(filename, text)
  if (framework === null) return []
  const { faults } = checkCode(registry, text, { framework, filename })
  return faults.map(
    ({ line, column, rule, message }) => `${where}:${line}:${column} ${rule} ${message}`,
  )
}

describe('the code this repository writes', () => {
  it('holds no fault in an app or a fixture a gate builds', () => {
    const files = tracked('apps', 'scripts/next-app', 'scripts/size', 'eval/fake').filter(
      (path) => /\.(tsx|vue|svelte|ts)$/.test(path) && !/\.test\.|\/harness\//.test(path),
    )
    expect(files.length).toBeGreaterThan(0)
    const faults = files.flatMap((path) =>
      faultsIn(path, path, readFileSync(resolve(ROOT, path), 'utf8')),
    )
    expect(faults).toEqual([])
    // Every application file is parsed, which takes several seconds while coverage is measured.
  }, 60_000)

  it('holds no fault in a starter `polymorph init` writes', () => {
    const starters = [
      appTemplate('probe'),
      vueAppTemplate('probe'),
      svelteAppTemplate('probe'),
      solidAppTemplate('probe'),
      angularAppTemplate('probe'),
    ]
    const faults = starters.flatMap((files) =>
      files.flatMap(({ path, contents }) => faultsIn(path, `apps/probe/${path}`, contents)),
    )
    expect(faults).toEqual([])
  })

  it('holds no fault in a code block of a doc, a spec, a README or a skill', () => {
    const pages = tracked('docs', 'design', 'plugins/polymorph', 'README.md', 'CONTRIBUTING.md')
      .concat(tracked('packages').filter((path) => /^packages\/[^/]+\/README\.md$/.test(path)))
      .filter((path) => path.endsWith('.md'))
    const names: Record<string, string> = {
      tsx: 'Probe.tsx',
      jsx: 'Probe.tsx',
      vue: 'Probe.vue',
      svelte: 'Probe.svelte',
      ts: 'probe.component.ts',
    }
    const faults = pages.flatMap((page) => {
      const text = readFileSync(resolve(ROOT, page), 'utf8')
      return [...text.matchAll(/```(tsx|jsx|vue|svelte|ts)[^\n]*\n([\s\S]*?)```/g)].flatMap(
        (block) => {
          const [, language = '', code = ''] = block
          const line = text.slice(0, block.index).split('\n').length
          // A fragment that does not parse on its own is left to the page's prose.
          return faultsIn(`${page}:${line}`, `apps/probe/src/${names[language]}`, code)
        },
      )
    })
    expect(faults).toEqual([])
  })
})
