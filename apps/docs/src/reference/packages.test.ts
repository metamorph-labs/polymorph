import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { PUBLISHED_NAMES } from './facts'
import { FLOORS, needs } from './install'

/**
 * What npmjs.com shows of each published package: its manifest's `homepage` and `description`,
 * and its README, which `scripts/publish-packages.mjs` ships as it is in the repository.
 *
 * A reader who finds a package on npm reads the README's head first. It names the package as npm
 * lists it, gives the install line with the alias the docs' imports need, and links the site and
 * the reference in full, because the page on npmjs.com is not in the repository. The test reads
 * the files on disk, with no build, so it covers every published package in one place, the
 * recipes too, which have no build to test.
 */

const ROOT = resolve(import.meta.dirname, '../../../..')
const SITE = 'https://polymorph.dev'
const CONSUMING = 'https://github.com/metamorph-labs/polymorph/blob/main/docs/consuming.md'
const TOOLS = '@polymorph/tools'

interface Manifest {
  description?: string
  homepage?: string
  files?: string[]
}

const directory = (name: string): string => resolve(ROOT, name.replace('@polymorph/', 'packages/'))
const manifest = (name: string): Manifest =>
  JSON.parse(readFileSync(resolve(directory(name), 'package.json'), 'utf8')) as Manifest
const readme = (name: string): string => readFileSync(resolve(directory(name), 'README.md'), 'utf8')

/** The README's text before its first section. */
const head = (text: string): string => text.split(/^## /m)[0] as string

/** Each `sh` code block of a README. */
const shellBlocks = (text: string): string[] =>
  [...text.matchAll(/```sh\n([\s\S]*?)```/g)].map((match) => match[1] as string)

const published = Object.entries(PUBLISHED_NAMES)

describe('every published package', () => {
  it.each(published)('%s names the site as its homepage and has a description', (name) => {
    const { homepage, description } = manifest(name)
    expect(homepage).toBe(SITE)
    expect(description?.length).toBeGreaterThan(0)
  })

  it.each(published)('%s does not call a build source', (name) => {
    // A package that ships `dist/` holds compiled JavaScript; only one that ships `src/` is source.
    const { files = [], description = '' } = manifest(name)
    if (!files.includes('src')) expect(description).not.toMatch(/\bsource\b/i)
  })

  it.each(published)('%s opens its README with the name npm lists it under', (name, npmName) => {
    expect(readme(name).split('\n')[0]).toBe(`# ${npmName}`)
  })

  it.each(published)(
    '%s gives an install line for that name in its README’s head',
    (name, npmName) => {
      if (name === TOOLS) {
        // The tools are run, not installed: the README's first commands run them with `npx`.
        expect(shellBlocks(readme(name))[0]).toContain(`npx -y ${npmName}@`)
      } else {
        const blocks = shellBlocks(head(readme(name)))
        // The alias keeps the short name the docs import, and the npm name is the one installed.
        expect(
          blocks.some(
            (block) => block.includes('npm install') && block.includes(`${name}@npm:${npmName}`),
          ),
        ).toBe(true)
      }
    },
  )

  it.each(published)('%s links the site and the reference in full', (name) => {
    const text = name === TOOLS ? readme(name) : head(readme(name))
    expect(text).toContain(`](${SITE})`)
    expect(text).toContain(`](${CONSUMING})`)
  })
})

describe('a framework’s packages', () => {
  it('state in their README the framework version their peer range needs', () => {
    for (const [value, floor] of Object.entries(FLOORS)) {
      // The sentence the install page prints, without its note on the next major version.
      const sentence = needs({ ...floor, nextMajorOut: false })
      for (const name of [`@polymorph/${value}`, `@polymorph/${value}-ui`]) {
        expect(head(readme(name)).replace(/\s+/g, ' '), name).toContain(sentence)
      }
    }
  })
})
