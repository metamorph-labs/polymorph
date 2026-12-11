import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

import type { Framework } from '@polymorph/registry'

/**
 * A host that renders pages on the server, found in the project a directory
 * is in. `init` reads it so that a project on Astro, Next.js, Nuxt,
 * SolidStart, Angular SSR or SvelteKit gets the members of the framework its
 * host renders, which render on the server, and not the elements, which
 * render only in the browser (`docs/consuming.md`, "A site a server
 * renders").
 */
export interface ServerHost {
  /** The host as a person names it: `Astro`, `Next.js`. */
  readonly name: string
  /** The directory of the project, whose `package.json` or config names the host. */
  readonly root: string
  /**
   * The frameworks whose members the host renders in this project, in the
   * order `init` prefers them: React, Vue and Solid render and hydrate, then
   * Angular, then Svelte, whose members render on the server but do not
   * hydrate. Empty for a host with none of them, such as Astro with no
   * integration.
   */
  readonly frameworks: readonly Framework[]
}

/** How a host is named in a project: a dependency, or a config file's base name. */
interface HostSign {
  readonly name: string
  readonly dependency: string
  readonly config: string | null
  /** The frameworks the host renders by itself, before its integrations. */
  readonly frameworks: readonly Framework[]
}

const HOSTS: readonly HostSign[] = [
  { name: 'Astro', dependency: 'astro', config: 'astro.config', frameworks: [] },
  { name: 'Next.js', dependency: 'next', config: 'next.config', frameworks: ['react'] },
  { name: 'Nuxt', dependency: 'nuxt', config: 'nuxt.config', frameworks: ['vue'] },
  { name: 'SolidStart', dependency: '@solidjs/start', config: null, frameworks: ['solid'] },
  { name: 'Angular SSR', dependency: '@angular/ssr', config: null, frameworks: ['angular'] },
  { name: 'SvelteKit', dependency: '@sveltejs/kit', config: null, frameworks: ['svelte'] },
]

/** Astro's integrations, each the framework it renders, in the order `init` prefers them. */
const ASTRO_INTEGRATIONS: readonly (readonly [string, Framework])[] = [
  ['@astrojs/react', 'react'],
  ['@astrojs/vue', 'vue'],
  ['@astrojs/solid-js', 'solid'],
  ['@analogjs/astro-angular', 'angular'],
  ['@astrojs/svelte', 'svelte'],
]

/** The dependencies a `package.json` names, of every kind; none for a file that does not parse. */
function dependencies(file: string): Set<string> {
  try {
    const manifest = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
    const names = new Set<string>()
    for (const field of ['dependencies', 'devDependencies', 'peerDependencies']) {
      const listed = manifest[field]
      if (typeof listed === 'object' && listed !== null) {
        for (const name of Object.keys(listed)) names.add(name)
      }
    }
    return names
  } catch {
    return new Set()
  }
}

/** The host one directory names, by its `package.json` and its config files, or `null`. */
function hostIn(dir: string): ServerHost | null {
  const manifest = join(dir, 'package.json')
  const named = existsSync(manifest) ? dependencies(manifest) : new Set<string>()
  let files: string[] = []
  try {
    files = readdirSync(dir)
  } catch {
    return null
  }
  for (const host of HOSTS) {
    const config = host.config
    const configured = config !== null && files.some((file) => file.startsWith(`${config}.`))
    if (!named.has(host.dependency) && !configured) continue
    const frameworks =
      host.name === 'Astro'
        ? ASTRO_INTEGRATIONS.filter(([integration]) => named.has(integration)).map(
            ([, framework]) => framework,
          )
        : host.frameworks
    return { name: host.name, root: dir, frameworks }
  }
  return null
}

/**
 * The server-rendering host of the project `dir` is in, or `null`. It reads
 * `dir`, which need not exist yet, and each directory above it up to the
 * repository's root (the first that holds `.git`) or the file system's: the
 * first that names a host is the project. It reads one `package.json` and one
 * listing a directory, so it costs nothing a person waits for.
 */
export function serverHost(dir: string): ServerHost | null {
  let at = resolve(dir)
  for (;;) {
    const host = hostIn(at)
    if (host !== null) return host
    if (existsSync(join(at, '.git'))) return null
    const parent = dirname(at)
    if (parent === at) return null
    at = parent
  }
}

/** The vocabulary each framework installs, as a sentence names it. */
export const SERVER_PACKAGES: Readonly<Record<Framework, string>> = {
  react: '`@polymorph/react-ui`',
  vue: '`@polymorph/vue-ui`',
  svelte: '`@polymorph/svelte-ui`',
  solid: '`@polymorph/solid-ui`',
  angular: '`@polymorph/angular-ui`',
  elements: '`@polymorph/elements-ui`',
}

/** What the members of a host's project are, in a sentence: the packages it renders, or the integrations to add. */
export function hostMembers(host: ServerHost): string {
  if (host.frameworks.length > 0) {
    const packages = host.frameworks.map((framework) => SERVER_PACKAGES[framework])
    const named =
      packages.length === 1
        ? packages[0]
        : `${packages.slice(0, -1).join(', ')} or ${packages.at(-1)}`
    return `use the members it renders on the server, ${named}`
  }
  return (
    'add the integration of a framework whose members render on the server ' +
    '(`@astrojs/react`, `@astrojs/vue` or `@astrojs/solid-js`) and use its members'
  )
}
