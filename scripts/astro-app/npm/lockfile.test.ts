import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * What the Astro check (`scripts/gate-astro.mjs`) installs from the npm
 * registry, and how. `pnpm publish:packages` runs the check on a machine
 * signed in to npm, so the install is `npm ci` from the lockfile in this
 * directory with no install script run, and the lockfile names only packages
 * from the registry, by version and integrity. The check itself compares this
 * manifest with what the site wants once the theme is installed; this law
 * holds the pins the fixture names and the lockfile to the manifest.
 */

const HERE = import.meta.dirname
const FIXTURE = resolve(HERE, '..')
const GATE = resolve(FIXTURE, '../gate-astro.mjs')

interface Locked {
  name: string
  lockfileVersion: number
  packages: Record<
    string,
    {
      version?: string
      resolved?: string
      integrity?: string
      link?: boolean
      dependencies?: Record<string, string>
    }
  >
}

const read = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T
const manifest = read<{ name: string; dependencies: Record<string, string> }>(
  join(HERE, 'package.json'),
)
const lockfile = read<Locked>(join(HERE, 'package-lock.json'))

describe('what the Astro check installs from the npm registry', () => {
  it('installs with npm ci from the lockfile, and runs no install script', () => {
    const gate = readFileSync(GATE, 'utf8')
    expect(gate).toMatch(/\[\s*'ci',\s*'--ignore-scripts'/)
    expect(gate).not.toMatch(/\[\s*'install'/)
  })

  it('pins Astro and its React integration as the fixture does', () => {
    const fixture = read<{ dependencies: Record<string, string> }>(join(FIXTURE, 'package.json'))
    for (const name of ['astro', '@astrojs/react']) {
      expect(manifest.dependencies[name], name).toBe(fixture.dependencies[name])
    }
  })

  it('locks the manifest it sits beside', () => {
    expect(lockfile.lockfileVersion).toBeGreaterThanOrEqual(2)
    expect(lockfile.name).toBe(manifest.name)
    expect(lockfile.packages['']?.dependencies).toEqual(manifest.dependencies)
  })

  it('names only packages from the registry, each by version and integrity', () => {
    const installed = Object.entries(lockfile.packages).filter(([path]) => path !== '')
    expect(installed.length).toBeGreaterThan(0)
    const strays = installed.filter(
      ([, entry]) =>
        entry.link === true ||
        entry.version === undefined ||
        !(entry.resolved ?? '').startsWith('https://registry.npmjs.org/') ||
        !(entry.integrity ?? '').startsWith('sha512-'),
    )
    expect(strays.map(([path]) => path)).toEqual([])
  })
})
