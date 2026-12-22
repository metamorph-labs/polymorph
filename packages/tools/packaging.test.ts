import { execFileSync, spawnSync } from 'node:child_process'
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { builtinModules } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import {
  getDefaultEnvironment,
  StdioClientTransport,
} from '@modelcontextprotocol/sdk/client/stdio.js'
import { namedFiles, PUBLISHED_NAMES, TOOLS_PACKAGE, type Registry } from '@polymorph/registry'
import ts from 'typescript'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  NATIVE_PLATFORMS,
  planNativeInit,
  readStarterTree,
  renderStarterBundle,
  STARTER_BUNDLE,
  starterBundle,
} from '../cli/src/init-native'
import { LIVE_TOOLS } from '../cli/src/verbs'
import { buildElementsUi, lockElementsUiDist } from '../elements-ui/dist-lock'
// What the native emitters read of each platform's member package. A test may
// read the spec package; the tools ship what it names.
import { NATIVE_FILES } from '../spec/src/emit-native'
import { buildTools, lockToolsDist } from './dist-lock'

/**
 * The packaging law of the published tools: the package packed as the publish
 * step packs it, installed where no checkout is, and its bins run there.
 *
 * The tools are the one package a person runs rather than imports, so the law
 * is about what a person sees. `--help` and `init` answer, the app `init`
 * writes names no path of this machine and matches the checkout's app apart
 * from the files that say where the server runs from, `add`, `diff`,
 * `update`, `check` and `theme validate` work in a project that has the tools
 * in its `node_modules`, so does every verb that asks a tool, and the MCP
 * server, started by `polymorph mcp` and by `polymorph-mcp`, answers a real
 * client over stdio. The verbs and the server's tools are each other's, as in
 * a checkout.
 * The tarball holds only what the package declares, every file the registry
 * names, and no path of this machine.
 *
 * **What the install is.** The tarball is cut as `scripts/publish-packages.mjs`
 * cuts it: `pnpm pack`, the licence and notice added, the manifest rewritten
 * for the registry, packed again. It is unpacked into `node_modules` of a
 * scratch project under the system's temporary directory, outside this
 * repository and every workspace, and its bins are linked into
 * `node_modules/.bin` as a package manager links them. Its dependencies are the
 * ones this workspace installed for `packages/tools`, linked into the package's
 * own `node_modules`, as `packages/cli/consumer-app.ts` assembles an app: no
 * test here reaches a registry over the network. A dependency the manifest
 * does not declare is therefore missing there and fails here, as it would for
 * a person.
 *
 * **The builds.** The tools ship the elements' no-build files, so the
 * elements vocabulary is built first, then the tools, each under its lock
 * (`dist-lock.ts`), held until the tarball is packed.
 */

const PACKAGE = import.meta.dirname
const ROOT = resolve(PACKAGE, '../..')
const NAME = PUBLISHED_NAMES[TOOLS_PACKAGE] as string

const SCRATCH = mkdtempSync(resolve(tmpdir(), 'polymorph-tools-'))
/** The project the tools are installed in, and the write tools write in. */
const PROJECT = resolve(SCRATCH, 'project')
/** The installed package. */
const INSTALLED = resolve(PROJECT, 'node_modules', NAME)

let tarball: string
let registry: Registry

/** A shell's environment: no package manager ran the command. */
const shell = (): NodeJS.ProcessEnv =>
  Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.toLowerCase().startsWith('npm_')),
  )

interface Run {
  code: number
  stdout: string
  stderr: string
}

/** One of the installed bins, run as a shell runs it, in `cwd`. */
function bin(name: string, args: string[], cwd = PROJECT): Run {
  const result = spawnSync(resolve(PROJECT, 'node_modules/.bin', name), args, {
    cwd,
    env: shell(),
    encoding: 'utf8',
    timeout: 120_000,
  })
  return { code: result.status ?? 1, stdout: result.stdout, stderr: result.stderr }
}

/** Every file below `dir`, relative to it, with `/` between segments. */
function filesBelow(dir: string): string[] {
  const found: string[] = []
  const walk = (at: string): void => {
    for (const entry of readdirSync(resolve(dir, at), { withFileTypes: true })) {
      const path = at === '' ? entry.name : `${at}/${entry.name}`
      if (entry.isDirectory()) walk(path)
      else found.push(path)
    }
  }
  walk('')
  return found.sort()
}

/**
 * The tarball the publish step uploads: `pnpm pack`, then the licence and
 * notice and the manifest `scripts/publish-packages.mjs` writes (the published
 * name, no workspace fields), packed again.
 */
function pack(): string {
  const work = resolve(SCRATCH, 'pack')
  mkdirSync(work, { recursive: true })
  execFileSync('pnpm', ['pack', '--pack-destination', work], { cwd: PACKAGE, stdio: 'pipe' })
  const packed = readdirSync(work).find((file) => file.endsWith('.tgz')) as string
  execFileSync('tar', ['-xzf', resolve(work, packed), '-C', work])

  const contents = resolve(work, 'package')
  for (const file of ['LICENSE', 'NOTICE'])
    copyFileSync(resolve(ROOT, file), resolve(contents, file))
  const manifest = JSON.parse(readFileSync(resolve(contents, 'package.json'), 'utf8')) as Record<
    string,
    unknown
  >
  const { private: _private, devDependencies: _dev, scripts: _scripts, ...published } = manifest
  writeFileSync(
    resolve(contents, 'package.json'),
    `${JSON.stringify({ ...published, name: NAME, publishConfig: { access: 'public' } }, null, 2)}\n`,
  )
  const file = execFileSync('npm', ['pack', contents, '--pack-destination', SCRATCH], {
    cwd: SCRATCH,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
    .trim()
    .split('\n')
    .pop() as string
  return resolve(SCRATCH, file)
}

/** The tarball unpacked into the project's `node_modules`, its dependencies and bins linked. */
function install(): void {
  mkdirSync(INSTALLED, { recursive: true })
  execFileSync('tar', ['-xzf', tarball, '-C', INSTALLED, '--strip-components', '1'])
  const manifest = JSON.parse(readFileSync(resolve(INSTALLED, 'package.json'), 'utf8')) as {
    version: string
    bin: Record<string, string>
    dependencies: Record<string, string>
    optionalDependencies: Record<string, string>
  }
  const project = {
    name: 'project',
    private: true,
    devDependencies: { [NAME]: `^${manifest.version}` },
  }
  writeFileSync(resolve(PROJECT, 'package.json'), `${JSON.stringify(project, null, 2)}\n`)
  for (const name of Object.keys({ ...manifest.dependencies, ...manifest.optionalDependencies })) {
    const target = resolve(INSTALLED, 'node_modules', name)
    mkdirSync(dirname(target), { recursive: true })
    symlinkSync(realpathSync(resolve(PACKAGE, 'node_modules', name)), target, 'dir')
  }
  mkdirSync(resolve(PROJECT, 'node_modules/.bin'), { recursive: true })
  for (const [name, path] of Object.entries(manifest.bin)) {
    chmodSync(resolve(INSTALLED, path), 0o755)
    symlinkSync(resolve(INSTALLED, path), resolve(PROJECT, 'node_modules/.bin', name), 'file')
  }
}

beforeAll(async () => {
  const releases: (() => void)[] = []
  try {
    releases.push(await lockElementsUiDist('packages/tools/packaging.test.ts'))
    buildElementsUi()
    releases.push(await lockToolsDist('packages/tools/packaging.test.ts'))
    buildTools()
    tarball = pack()
  } finally {
    for (const release of releases.reverse()) release()
  }
  install()
  registry = JSON.parse(
    readFileSync(resolve(INSTALLED, 'dist/registry/registry.json'), 'utf8'),
  ) as Registry
}, 900_000)

afterAll(() => {
  rmSync(SCRATCH, { recursive: true, force: true })
})

/* -------------------------------------------------------------------------- */
/* The tarball                                                                */
/* -------------------------------------------------------------------------- */

describe('the tarball', () => {
  const listing = () =>
    execFileSync('tar', ['-tzf', tarball], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
      .trim()
      .split('\n')
      .filter((entry) => !entry.endsWith('/'))

  /** The source tree the tools ship, from the registry they ship. */
  const shippedSource = (): string[] => {
    const noBuild = registry.vendor.frameworks.elements.noBuild
    const dir = noBuild?.dir ?? ''
    return [
      ...namedFiles(registry),
      ...filesBelow(resolve(INSTALLED, 'dist', dir)).map((path) => `${dir}/${path}`),
      noBuild?.prerender ?? '',
      ...Object.values(NATIVE_FILES).flatMap(({ contract, drawn }) => [contract, drawn]),
    ]
  }

  it('is named and ranged for the registry, and runs its two bins', () => {
    const manifest = JSON.parse(readFileSync(resolve(INSTALLED, 'package.json'), 'utf8')) as {
      name: string
      version: string
      bin: Record<string, string>
      dependencies: Record<string, string>
    }
    expect(manifest.name).toBe('@metamorph-labs/polymorph')
    expect(manifest.version).toBe(registry.version)
    // The MCP Registry admits the package's `server.json` only when the package declares its name.
    expect((manifest as { mcpName?: string }).mcpName).toBe('io.github.metamorph-labs/polymorph')
    expect(Object.keys(manifest.bin).sort()).toEqual(['polymorph', 'polymorph-mcp'])
    // The seven polymorph packages are bundled, so the tools install with no other.
    expect(Object.keys(manifest.dependencies).filter((name) => name.includes('polymorph'))).toEqual(
      [],
    )
  })

  it('holds no file outside the declared set', () => {
    const source = new Set(shippedSource())
    // The engine's icon modules are bundled for `polymorph icons`, which runs the brand icon
    // compiler (`@polymorph/engine/icons`); no other module of the engine is.
    const BUNDLED =
      /^(?:packages\/(?:cli|mcp|spec|registry|theme|rules|project|tools|engine\/src\/icon)\/|design\/).*\.js$/
    const stray = listing()
      .map((entry) => entry.replace(/^package\//, ''))
      .filter((path) => {
        const top = [
          'package.json',
          'prerender.d.ts',
          'README.md',
          'CHANGELOG.md',
          'LICENSE',
          'NOTICE',
        ]
        if (top.includes(path)) {
          return false
        }
        if (!path.startsWith('dist/')) return true
        const inside = path.slice('dist/'.length)
        return !(
          [
            'polymorph.js',
            'polymorph-mcp.js',
            'emit.js',
            'prerender.js',
            'registry/registry.json',
            STARTER_BUNDLE,
          ].includes(inside) ||
          inside.startsWith('screen/') ||
          BUNDLED.test(inside) ||
          source.has(inside)
        )
      })
    expect(stray).toEqual([])
  })

  it('ships every file the registry names, as this tree holds it', () => {
    const files = shippedSource()
    // The registry names every member's files in every framework, so the list is long.
    expect(files.length).toBeGreaterThan(1000)
    expect(files).toContain(registry.vendor.base)
    const missing = files.filter((path) => !existsSync(resolve(INSTALLED, 'dist', path)))
    expect(missing).toEqual([])
    const changed = files.filter(
      (path) =>
        !readFileSync(resolve(INSTALLED, 'dist', path)).equals(readFileSync(resolve(ROOT, path))),
    )
    expect(changed).toEqual([])
  })

  it('ships the page render_screen draws in, built, and the measure a page at `url` is given', () => {
    expect(existsSync(resolve(INSTALLED, 'dist/screen/screen.html'))).toBe(true)
    expect(readFileSync(resolve(INSTALLED, 'dist/screen/measure.js'), 'utf8')).toContain(
      'polymorphMeasure',
    )
  })

  it('ships the native starters as this tree holds them', () => {
    expect(readFileSync(resolve(INSTALLED, 'dist', STARTER_BUNDLE), 'utf8')).toBe(
      renderStarterBundle(starterBundle(ROOT)),
    )
  })

  it('names no path of this machine', () => {
    const paths = [...new Set([ROOT, realpathSync(ROOT)])]
    const text = /\.(?:js|json|md|css|html|ts|tsx|vue|svelte|swift|kt)$/
    const found = filesBelow(INSTALLED)
      .filter((path) => !path.startsWith('node_modules/') && text.test(path))
      .filter((path) => {
        const contents = readFileSync(resolve(INSTALLED, path), 'utf8')
        return paths.some((root) => contents.includes(root))
      })
    expect(found).toEqual([])
  })

  /**
   * A published module that imports a package the manifest does not declare
   * resolves in this workspace, where pnpm installs it for another package, and
   * fails on a person's machine. The modules are read as built, because only
   * the build shows which imports remain, and with TypeScript's scanner,
   * because the CLI's modules hold the code of the apps `init` writes as text.
   */
  it('declares every package its modules import', () => {
    const manifest = JSON.parse(readFileSync(resolve(INSTALLED, 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>
      optionalDependencies: Record<string, string>
    }
    const modules = filesBelow(resolve(INSTALLED, 'dist')).filter(
      (path) =>
        path.endsWith('.js') &&
        !path.startsWith('screen/') &&
        !path.startsWith('packages/elements-ui/'),
    )
    const imported = new Set<string>()
    for (const path of modules) {
      const source = readFileSync(resolve(INSTALLED, 'dist', path), 'utf8')
      for (const { fileName: specifier } of ts.preProcessFile(source, true, true).importedFiles) {
        if (specifier.startsWith('.') || specifier.startsWith('node:')) continue
        if (builtinModules.includes(specifier)) continue
        // The scanner reads a template's `import '${pkg}'` as an import. It is the text of a file.
        if (specifier.includes('${')) continue
        imported.add(
          specifier.startsWith('@')
            ? specifier.split('/').slice(0, 2).join('/')
            : (specifier.split('/')[0] as string),
        )
      }
    }
    // The modules were read, so an empty difference means something.
    expect(imported).toContain('eslint')
    expect(imported).toContain('@modelcontextprotocol/sdk')
    const declared = new Set(
      Object.keys({ ...manifest.dependencies, ...manifest.optionalDependencies }),
    )
    expect([...imported].filter((name) => !declared.has(name)).sort()).toEqual([])
  })
})

/* -------------------------------------------------------------------------- */
/* The CLI                                                                    */
/* -------------------------------------------------------------------------- */

describe('the installed CLI', () => {
  it('answers --help with every verb, the server among them', () => {
    const { code, stdout } = bin('polymorph', ['--help'])
    expect(code).toBe(0)
    for (const verb of ['init <dir>', 'card', 'validate', 'render', 'theme propose', 'mcp']) {
      expect(stdout, verb).toContain(`polymorph ${verb}`)
    }
    const init = bin('polymorph', ['init', '--help'])
    expect(init.stdout).toContain('--registry <name>')
    expect(init.stdout).toContain('--platform <name>')
  })

  it.each(NATIVE_PLATFORMS)(
    'writes the %s app the checkout’s starter gives, from the starters it ships',
    (platform) => {
      const parent = resolve(SCRATCH, `native-${platform}`)
      mkdirSync(parent, { recursive: true })
      const output = bin('polymorph', ['init', 'zephyr', '--platform', platform], parent)
      expect(output.code, `${output.stdout}${output.stderr}`).toBe(0)
      const app = resolve(parent, 'zephyr')
      const plan = planNativeInit(registry, readStarterTree(ROOT, platform), {
        platform,
        dir: app,
      })
      expect(filesBelow(app)).toEqual(plan.steps.map((step) => step.path).sort())
      for (const step of plan.steps) {
        const written = resolve(app, step.path)
        expect(readFileSync(written).equals(step.contents), step.path).toBe(true)
        expect((statSync(written).mode & 0o111) !== 0, step.path).toBe(step.executable)
      }
    },
  )

  it('lists an app on a dry run, and writes nothing', () => {
    const { code, stdout } = bin('polymorph', ['init', 'dry', '--no-install', '--dry-run'])
    expect(code, stdout).toBe(0)
    expect(stdout).toContain('.mcp.json')
    expect(stdout).toContain('src/screens/Welcome.tsx')
    expect(existsSync(resolve(PROJECT, 'dry'))).toBe(false)
  })

  describe('init', () => {
    const parents = {
      published: resolve(SCRATCH, 'published'),
      checkout: resolve(SCRATCH, 'checkout'),
    }
    let output: Run

    beforeAll(() => {
      for (const parent of Object.values(parents)) mkdirSync(parent, { recursive: true })
      output = bin('polymorph', ['init', 'first-app', '--no-install'], parents.published)
      // The checkout's bin writes the same app with the registry the published tools default to.
      execFileSync(
        process.execPath,
        [
          resolve(ROOT, 'packages/cli/bin/polymorph.js'),
          'init',
          'first-app',
          '--no-install',
          '--registry',
          'npmjs',
        ],
        { cwd: parents.checkout, env: shell(), stdio: 'pipe' },
      )
    }, 300_000)

    const app = (origin: keyof typeof parents) => resolve(parents[origin], 'first-app')
    const read = (origin: keyof typeof parents, path: string) =>
      readFileSync(resolve(app(origin), path), 'utf8')

    it('writes the app and says to install it with npm', () => {
      expect(output.code, output.stderr).toBe(0)
      expect(output.stdout).toContain('emitted    src/screens/Welcome.tsx')
      expect(output.stdout).toContain('cd first-app && npm install && npm run dev')
    })

    it('runs the server with npx, naming no path of any machine', () => {
      const config = JSON.parse(read('published', '.mcp.json')) as {
        mcpServers: { polymorph: { command: string; args: string[] } }
      }
      expect(config.mcpServers.polymorph).toEqual({
        command: 'npx',
        args: ['-y', `${NAME}@^${registry.version}`, 'mcp', '--project', '.'],
      })
      for (const file of filesBelow(app('published'))) {
        expect(read('published', file), file).not.toContain(SCRATCH)
        expect(read('published', file), file).not.toContain(realpathSync(SCRATCH))
      }
    })

    it('lists the tools as a dev dependency at the release, so npx runs that copy', () => {
      const manifest = JSON.parse(read('published', 'package.json')) as {
        devDependencies: Record<string, string>
      }
      expect(manifest.devDependencies[NAME]).toBe(`^${registry.version}`)
    })

    it('writes the checkout’s app, apart from where the tools and the server run from', () => {
      expect(filesBelow(app('published'))).toEqual(filesBelow(app('checkout')))
      // The files that name the tools: the manifest that lists them, the agent files whose
      // commands run them (the checkout's by its path, the published ones with npx), and the
      // record of those files' hashes.
      const names = (file: string) =>
        read('published', file).includes(`${NAME}@^${registry.version}`)
      const ORIGIN_FILES = filesBelow(app('published')).filter(
        (path) => path === 'package.json' || path === 'polymorph/agents.json' || names(path),
      )
      expect(
        ORIGIN_FILES.filter((path) => !/^\.(claude|agents)\/skills\//.test(path)).sort(),
      ).toEqual(
        [
          '.codex/config.toml',
          '.cursor/mcp.json',
          '.mcp.json',
          'AGENTS.md',
          'package.json',
          'polymorph/agents.json',
        ].sort(),
      )
      for (const file of filesBelow(app('published')).filter(
        (path) => !ORIGIN_FILES.includes(path),
      )) {
        expect(read('published', file), file).toBe(read('checkout', file))
      }
      const published = JSON.parse(read('published', 'package.json')) as {
        devDependencies: Record<string, string>
      }
      delete published.devDependencies[NAME]
      expect(published).toEqual(JSON.parse(read('checkout', 'package.json')))
      expect(read('published', 'AGENTS.md')).not.toContain('machine-specific')
    })

    it('writes the app in each other framework, its welcome screen emitted', () => {
      const screens = {
        vue: 'src/screens/Welcome.vue',
        svelte: 'src/screens/Welcome.svelte',
        solid: 'src/screens/Welcome.tsx',
        angular: 'src/screens/welcome.ts',
      }
      for (const [framework, screen] of Object.entries(screens)) {
        const run = bin(
          'polymorph',
          ['init', `${framework}-app`, '--framework', framework, '--no-install'],
          parents.published,
        )
        expect(run.code, `${framework}: ${run.stdout}${run.stderr}`).toBe(0)
        expect(existsSync(resolve(parents.published, `${framework}-app`, screen)), framework).toBe(
          true,
        )
      }
    }, 300_000)

    it('writes a page with no build, from the files the package ships', () => {
      const run = bin('polymorph', ['init', 'page', '--framework', 'elements'], parents.published)
      expect(run.code, run.stdout + run.stderr).toBe(0)
      const noBuild = registry.vendor.frameworks.elements.noBuild?.dir ?? ''
      expect(
        readFileSync(resolve(parents.published, 'page/public/polymorph/polymorph.js')).equals(
          readFileSync(resolve(INSTALLED, 'dist', noBuild, 'polymorph.js')),
        ),
      ).toBe(true)
      const config = JSON.parse(
        readFileSync(resolve(parents.published, 'page/.mcp.json'), 'utf8'),
      ) as { mcpServers: { polymorph: { command: string } } }
      expect(config.mcpServers.polymorph.command).toBe('npx')
    })
  })

  describe('agents', () => {
    const REPOSITORY = resolve(SCRATCH, 'agents-repository')

    it('writes the agent files into a project, naming the tools with npx, and a rerun changes nothing', () => {
      mkdirSync(REPOSITORY, { recursive: true })
      writeFileSync(
        resolve(REPOSITORY, 'package.json'),
        `${JSON.stringify({ name: 'repository', private: true, scripts: { lint: 'eslint .' } }, null, 2)}\n`,
      )
      writeFileSync(resolve(REPOSITORY, 'AGENTS.md'), '# Ours\n')
      const first = bin('polymorph', ['agents'], REPOSITORY)
      expect(first.code, first.stdout + first.stderr).toBe(0)
      const agents = readFileSync(resolve(REPOSITORY, 'AGENTS.md'), 'utf8')
      expect(agents.startsWith('# Ours\n')).toBe(true)
      expect(agents).toContain(`npx -y ${NAME}@^${registry.version} validate <file>`)
      const skill = readFileSync(
        resolve(REPOSITORY, '.agents/skills/polymorph-screen/SKILL.md'),
        'utf8',
      )
      expect(skill).toContain(`npx -y ${NAME}@^${registry.version} card`)
      const config = JSON.parse(readFileSync(resolve(REPOSITORY, '.mcp.json'), 'utf8')) as {
        mcpServers: { polymorph: { command: string; args: string[] } }
      }
      expect(config.mcpServers.polymorph).toEqual({
        command: 'npx',
        args: ['-y', `${NAME}@^${registry.version}`, 'mcp', '--project', '.'],
      })
      for (const file of filesBelow(REPOSITORY)) {
        const text = readFileSync(resolve(REPOSITORY, file), 'utf8')
        expect(text, file).not.toContain(INSTALLED)
        expect(text, file).not.toContain(ROOT)
      }

      const before = new Map(
        filesBelow(REPOSITORY).map((file) => [
          file,
          readFileSync(resolve(REPOSITORY, file), 'utf8'),
        ]),
      )
      const second = bin('polymorph', ['agents'], REPOSITORY)
      expect(second.code, second.stdout).toBe(0)
      expect(second.stdout).toContain('are as polymorph wrote them')
      expect(
        new Map(
          filesBelow(REPOSITORY).map((file) => [
            file,
            readFileSync(resolve(REPOSITORY, file), 'utf8'),
          ]),
        ),
      ).toEqual(before)
    })
  })

  describe('in a project that has the tools in its node_modules', () => {
    it('plans an install, then makes it, refusing nothing', () => {
      const dry = bin('polymorph', ['add', 'button', '--dry-run'])
      expect(dry.code, dry.stdout).toBe(0)
      expect(dry.stdout).toContain('src/polymorph/controls/Button.tsx')

      const made = bin('polymorph', ['add', 'button'])
      expect(made.code, made.stdout).toBe(0)
      expect(
        readFileSync(resolve(PROJECT, 'src/polymorph/controls/Button.tsx'), 'utf8').length,
      ).toBeGreaterThan(0)
    })

    it('compares the install with the release, and has nothing to update', () => {
      const diff = bin('polymorph', ['diff'])
      expect(diff.code, diff.stdout).toBe(0)
      expect(diff.stdout).toContain('up to date')
      const update = bin('polymorph', ['update'])
      expect(update.code, update.stdout).toBe(0)
    })

    it('runs the red rules over a file with a violation, and exits 1', () => {
      mkdirSync(resolve(PROJECT, 'src/app'), { recursive: true })
      writeFileSync(
        resolve(PROJECT, 'src/app/Seeded.tsx'),
        'export function Seeded() {\n  return <div style={{ padding: 12 }} />\n}\n',
      )
      const { code, stdout } = bin('polymorph', ['check', 'src/app'])
      expect(code).toBe(1)
      expect(stdout).toContain('polymorph/no-raw-styles')
      expect(stdout).toContain('src/app/Seeded.tsx')
    })

    it('reads every framework’s components with the parsers the package depends on', () => {
      const seeded = '<div style="padding: 12px">x</div>'
      mkdirSync(resolve(PROJECT, 'src/frameworks'), { recursive: true })
      writeFileSync(
        resolve(PROJECT, 'src/frameworks/Seeded.svelte'),
        `<script lang="ts">\n  let x = 1\n</script>\n\n${seeded}{x}\n`,
      )
      writeFileSync(
        resolve(PROJECT, 'src/frameworks/Seeded.vue'),
        `<template>\n  ${seeded}\n</template>\n`,
      )
      const both = bin('polymorph', ['check', 'src/frameworks'])
      expect(both.stdout).not.toContain('not read')
      expect(both.stdout).toContain('src/frameworks/Seeded.svelte')
      expect(both.stdout).toContain('src/frameworks/Seeded.vue')

      mkdirSync(resolve(PROJECT, 'src/angular'), { recursive: true })
      writeFileSync(resolve(PROJECT, 'src/angular/seeded.html'), `${seeded}\n`)
      const angular = bin('polymorph', ['check', 'src/angular', '--framework', 'angular'])
      expect(angular.stdout).not.toContain('not read')
      expect(angular.stdout).toContain('polymorph/no-raw-styles')
    })

    it('validates a system and palette given by path', () => {
      const system = registry.theme.systems.find((entry) => entry.name === 'pastel')
      const palette = registry.theme.palettes.find((entry) => entry.name === system?.defaultPalette)
      const { code, stdout } = bin('polymorph', [
        'theme',
        'validate',
        resolve(INSTALLED, 'dist', system?.file ?? ''),
        resolve(INSTALLED, 'dist', palette?.file ?? ''),
      ])
      expect(code, stdout).toBe(0)
      expect(stdout).toContain('lawful')
    })
  })
})

/* -------------------------------------------------------------------------- */
/* The verbs that ask the tools                                               */
/* -------------------------------------------------------------------------- */

/**
 * The verbs that ask an MCP tool, run from the installed bin in an app.
 * Each calls the tool in the bin's own process, over the shipped registry and
 * files, and prints its answer; the exit code says whether it was clean.
 */
describe('the installed verbs', () => {
  const SEEDED = 'export const A = () => <div style={{ padding: 12 }} />\n'
  const RAW_BUTTON = 'export function A() {\n  return <button type="button">Save</button>\n}\n'

  /**
   * An app that installs the React vocabulary, which the tools see as the
   * project when a verb runs in it. The project above vendors, and a `<button>`
   * is rewritten only where `Button` can be imported from the vocabulary.
   */
  const APP = resolve(SCRATCH, 'verbs-app')
  const verb = (args: string[]) => bin('polymorph', args, APP)

  beforeAll(() => {
    mkdirSync(resolve(APP, 'src'), { recursive: true })
    const manifest = {
      name: 'verbs-app',
      private: true,
      dependencies: { '@polymorph/react-ui': '^1.0.0' },
    }
    writeFileSync(resolve(APP, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
    writeFileSync(resolve(APP, 'src/Seeded.tsx'), SEEDED)
    writeFileSync(resolve(APP, 'src/Raw.tsx'), RAW_BUTTON)
    writeFileSync(resolve(APP, 'probe.json'), `${JSON.stringify(SPEC, null, 2)}\n`)
  })

  it('prints the card, finds a member, and answers one as the tool’s JSON', () => {
    const card = verb(['card'])
    expect(card.code, card.stderr).toBe(0)
    expect(card.stdout).toContain('system card')

    const search = verb(['search', 'date'])
    expect(search.code, search.stderr).toBe(0)
    expect(search.stdout).toContain('DatePicker')

    const component = verb(['component', 'Button', '--json'])
    expect(component.code, component.stderr).toBe(0)
    const answer = JSON.parse(component.stdout) as { component: { name: string } }
    expect(answer.component.name).toBe('Button')
  })

  it('validates a file with a violation (exit 1) and a lawful spec (exit 0)', () => {
    const seeded = verb(['validate', 'src/Seeded.tsx'])
    expect(seeded.code).toBe(1)
    expect(seeded.stdout).toContain('polymorph/no-raw-styles')

    const spec = verb(['validate', 'probe.json'])
    expect(spec.code, spec.stdout).toBe(0)
  })

  it('prints a file’s fixes on a dry run, and writes nothing', () => {
    const { code, stdout } = verb(['fix', 'src/Raw.tsx', '--dry-run'])
    expect(code, stdout).toBe(0)
    expect(stdout).toContain('<Button label="Save" />')
    expect(readFileSync(resolve(APP, 'src/Raw.tsx'), 'utf8')).toBe(RAW_BUTTON)
  })

  it('prerenders a page with no build, as the verb and as the package’s export', async () => {
    const page = '<poly-card><poly-button label="Save"></poly-button></poly-card>\n'
    writeFileSync(resolve(APP, 'page.html'), page)
    const run = verb(['prerender', 'page.html'])
    expect(run.code, run.stderr).toBe(0)
    expect(run.stdout).toMatch(/^<poly-card data-poly-prerendered data-poly-authored="/)
    expect(run.stdout).toMatch(/<button [^>]*data-member="button"/)
    expect(run.stderr).toContain('page.html: 1 prerendered')

    const module = (await import(pathToFileURL(resolve(INSTALLED, 'dist/prerender.js')).href)) as {
      prerender: (html: string) => Promise<string>
    }
    // The verb prints the page as one line of output, which ends it with a newline of its own.
    expect(`${await module.prerender(page)}\n`).toBe(run.stdout)
    const manifest = JSON.parse(readFileSync(resolve(INSTALLED, 'package.json'), 'utf8')) as {
      exports: Record<string, { types: string; import: string }>
    }
    expect(manifest.exports['./prerender']).toEqual({
      types: './prerender.d.ts',
      import: './dist/prerender.js',
    })
    expect(existsSync(resolve(INSTALLED, 'prerender.d.ts'))).toBe(true)
  })

  it('emits a spec into the app', () => {
    const { code, stdout, stderr } = verb(['emit', 'probe.json', 'src/screens/ProbeVerb.tsx'])
    expect(code, stdout + stderr).toBe(0)
    expect(readFileSync(resolve(APP, 'src/screens/ProbeVerb.tsx'), 'utf8')).toContain(
      'export function Probe',
    )
  })

  it('draws a spec in the shipped page where Playwright has its Chromium', async () => {
    const { chromium } = await import('playwright')
    const browser = await chromium.launch().catch(() => null)
    await browser?.close()
    const { code, stdout } = verb([
      'render',
      'probe.json',
      '--system',
      'plain',
      '--viewports',
      'phone',
    ])
    if (browser !== null) {
      expect(code, stdout).toBe(0)
      expect(existsSync(resolve(APP, 'probe.render/sampled-phone.png'))).toBe(true)
    } else {
      expect(code).toBe(1)
      expect(stdout).toContain('install chromium')
    }
  }, 180_000)

  it('proposes a theme from plain words, with the engine’s verdict', () => {
    const { code, stdout } = verb(['theme', 'propose', 'calmer, warmer paper', '--json'])
    const answer = JSON.parse(stdout) as { lawful: boolean; unmapped: string[] }
    expect(typeof answer.lawful).toBe('boolean')
    expect(code).toBe(answer.lawful ? 0 : 1)
  })
})

/* -------------------------------------------------------------------------- */
/* The MCP server                                                             */
/* -------------------------------------------------------------------------- */

/** One tool call, as the text and the content kinds an agent reads. */
async function call(
  client: Client,
  name: string,
  args: Record<string, unknown>,
): Promise<{ isError: boolean; text: string; kinds: string[] }> {
  const result = (await client.callTool({ name, arguments: args })) as {
    isError?: boolean
    content: { type: string; text?: string }[]
  }
  return {
    isError: result.isError === true,
    text: result.content[0]?.text ?? '',
    kinds: result.content.map((part) => part.type),
  }
}

const SPEC = {
  spec: 'polymorph-screen/1',
  name: 'Probe',
  purpose: 'A probe of the published server.',
  inputs: [{ name: 'onSave', type: '() => void' }],
  root: {
    component: 'Stack',
    props: { gap: 4, p: 4 },
    children: [{ component: 'Button', props: { label: 'Save', onClick: { $: 'onSave' } } }],
  },
}

/**
 * A client of the installed server in the project: `polymorph mcp`, as
 * `.mcp.json` starts it, or the `polymorph-mcp` bin.
 */
async function connect(
  args: string[],
  env: Record<string, string> = {},
  command: ['polymorph', 'mcp'] | ['polymorph-mcp'] = ['polymorph', 'mcp'],
): Promise<Client> {
  const [program, ...words] = command
  const client = new Client({ name: 'tools-packaging', version: '0' })
  await client.connect(
    new StdioClientTransport({
      command: resolve(PROJECT, 'node_modules/.bin', program),
      args: [...words, ...args],
      cwd: PROJECT,
      env: { ...getDefaultEnvironment(), ...env },
    }),
  )
  return client
}

/** The tools the installed CLI's verbs name, read from the verb list the package ships. */
function verbTools(): string[] {
  const verbs = pathToFileURL(resolve(INSTALLED, 'dist/packages/cli/src/verbs.js')).href
  const probe = `const { VERBS } = await import(${JSON.stringify(verbs)})
console.log(JSON.stringify(VERBS.flatMap((verb) => verb.tools)))`
  const tools = JSON.parse(
    execFileSync(process.execPath, ['--input-type=module', '-e', probe], { encoding: 'utf8' }),
  ) as string[]
  // The live tools hold a connection to Studio between calls, so the CLI names them instead of
  // giving them a verb. The build leaves that list out, since nothing it ships reads it.
  return [...tools, ...LIVE_TOOLS]
}

describe('the installed MCP server', () => {
  let client: Client

  beforeAll(async () => {
    client = await connect(['--project', '.'])
  }, 120_000)

  afterAll(async () => {
    await client?.close()
  })

  it('gives each of its tools a verb, or names it live, and the verbs name only its tools', async () => {
    const { tools } = await client.listTools()
    const listed = tools.map((tool) => tool.name)
    const named = verbTools()
    expect(listed.filter((tool) => !named.includes(tool))).toEqual([])
    expect(named.filter((tool) => !listed.includes(tool))).toEqual([])
  })

  it('serves the card of the release it shipped with', async () => {
    const { text } = await call(client, 'get_system_card', {})
    expect(text).toContain('Button')
    expect(client.getServerVersion()?.version).toBe(registry.version)
  })

  it('reads a member’s source from the shipped tree', async () => {
    const { text } = await call(client, 'get_component', { name: 'Button', source: true })
    const answer = JSON.parse(text) as { files: { path: string; contents: string }[] }
    const source = answer.files.find((file) => file.path.endsWith('controls/Button.tsx'))
    expect(source?.contents).toBe(readFileSync(resolve(ROOT, source?.path ?? ''), 'utf8'))
  })

  it('validates code, a stylesheet against the shipped catalogue, and a spec', async () => {
    const code = JSON.parse(
      (
        await call(client, 'validate', {
          code: 'export const A = () => <div style={{ padding: 12 }} />',
        })
      ).text,
    ) as { violations: { rule: string }[] }
    expect(code.violations.map((violation) => violation.rule)).toContain('polymorph/no-raw-styles')

    // The ghost-token rule lists the tokens the catalogue's reference pairing emits, which the
    // rules read from the systems the package ships.
    const css = JSON.parse(
      (
        await call(client, 'validate', {
          code: '.a { color: var(--pm-not-a-token); }',
          filename: 'src/a.css',
        })
      ).text,
    ) as { violations: { rule: string }[]; fatal: string | null }
    expect(css.fatal).toBeNull()
    expect(css.violations.map((violation) => violation.rule)).toContain('polymorph/no-ghost-tokens')

    const spec = JSON.parse((await call(client, 'validate', { spec: SPEC })).text) as {
      ok: boolean
    }
    expect(spec.ok).toBe(true)
  })

  it('emits a screen into the project', async () => {
    const { isError, text } = await call(client, 'emit_screen', {
      spec: SPEC,
      path: 'src/screens/Probe.tsx',
    })
    expect(isError, text).toBe(false)
    expect(readFileSync(resolve(PROJECT, 'src/screens/Probe.tsx'), 'utf8')).toContain(
      'export function Probe',
    )
  })

  it('installs a member into the project', async () => {
    const { isError, text } = await call(client, 'install', { items: ['dialog'] })
    expect(isError, text).toBe(false)
    expect(existsSync(resolve(PROJECT, 'src/polymorph/overlays/Dialog.tsx'))).toBe(true)
  })

  it('draws a screen in the page it ships, where Playwright has its Chromium', async () => {
    // Whether this machine's Playwright can start its Chromium, asked of the same Playwright.
    const { chromium } = await import('playwright')
    const browser = await chromium.launch().catch(() => null)
    const present = browser !== null
    await browser?.close()
    const answer = await call(client, 'render_screen', {
      spec: SPEC,
      system: 'plain',
      viewports: ['phone'],
    })
    if (present) {
      expect(answer.isError, answer.text).toBe(false)
      expect(answer.kinds).toEqual(['text', 'image'])
      expect((JSON.parse(answer.text) as { blocked?: string[] }).blocked).toBeUndefined()
    } else {
      expect(answer.isError).toBe(true)
      expect(answer.text).toContain('install chromium')
    }
  }, 180_000)
})

/**
 * The same server where Playwright has downloaded no browser, which is every
 * machine until someone downloads one. The browsers directory is pointed at an
 * empty one, so the launch fails the way it does there.
 */
describe('the installed MCP server with no browser', () => {
  const NO_BROWSERS = resolve(SCRATCH, 'no-browsers')
  let bare: Client

  beforeAll(async () => {
    mkdirSync(NO_BROWSERS, { recursive: true })
    bare = await connect(['--read-only'], { PLAYWRIGHT_BROWSERS_PATH: NO_BROWSERS })
  }, 120_000)

  afterAll(async () => {
    await bare?.close()
  })

  it('answers render_screen with the command that downloads the browser its Playwright uses', async () => {
    const { isError, text } = await call(bare, 'render_screen', { spec: SPEC, system: 'plain' })
    const playwright = JSON.parse(
      readFileSync(resolve(INSTALLED, 'node_modules/playwright/package.json'), 'utf8'),
    ) as { version: string }
    expect(isError).toBe(true)
    expect(text).toContain(`\`npx -y playwright@${playwright.version} install chromium\``)
    expect(text).not.toContain('pnpm exec')
  }, 120_000)

  it('registers no write tool when started read-only', async () => {
    const { tools } = await bare.listTools()
    expect(tools.map((tool) => tool.name)).not.toContain('install')
  })
})

/**
 * A client waits for `initialize` and `tools/list` before its first call, and
 * the plugin starts its server in every session. A load hook records each
 * module the process loads; by the time the list has come back, none of the
 * linters, TypeScript, Prettier, Playwright, the red rules, the emitter or a
 * member's source may be among them. Each tool loads those when it is first
 * called. The plugin starts the server's own bin read-only, and a project's
 * MCP entry starts `polymorph mcp` with the project, which also reads the
 * project's release before it answers.
 */
describe('the installed MCP server’s start', () => {
  const hook = resolve(SCRATCH, 'loaded-hook.mjs')
  /** The parts of the install no tool needs until it is called. */
  const HEAVY = new RegExp(
    [
      '/node_modules/(?:typescript|prettier|eslint|stylelint|svelte|vue-eslint-parser|svelte-eslint-parser|@typescript-eslint|@angular-eslint|playwright|playwright-core)/',
      // `moved.js` holds the one field name the manifest reader shares with the rules.
      '/dist/packages/rules/src/(?!moved\\.js$)',
      '/dist/packages/(?:spec|recipes|[a-z]+-ui)/',
    ].join('|'),
  )

  beforeAll(() => {
    writeFileSync(
      hook,
      "import { appendFileSync } from 'node:fs'\n" +
        "import { registerHooks } from 'node:module'\n" +
        'registerHooks({ load(url, context, next) {\n' +
        "  appendFileSync(process.env.POLYMORPH_LOADED, url + '\\n')\n" +
        '  return next(url, context)\n' +
        '} })\n',
    )
  })

  it.each([
    ['polymorph-mcp --read-only', ['polymorph-mcp'], ['--read-only']],
    ['polymorph mcp --project .', ['polymorph', 'mcp'], ['--project', '.']],
  ] as const)(
    '%s lists its tools without loading what answers them',
    async (_, command, args) => {
      const loaded = resolve(SCRATCH, `loaded-${command[0]}.txt`)
      rmSync(loaded, { force: true })
      const client = await connect(
        [...args],
        { NODE_OPTIONS: `--import=${pathToFileURL(hook).href}`, POLYMORPH_LOADED: loaded },
        [...command] as ['polymorph', 'mcp'] | ['polymorph-mcp'],
      )
      try {
        const { tools } = await client.listTools()
        expect(tools.map((tool) => tool.name)).toContain('validate')
        const urls = readFileSync(loaded, 'utf8').trim().split('\n')
        expect(urls.some((url) => url.includes('/dist/packages/mcp/src/server.js'))).toBe(true)
        expect(urls.filter((url) => HEAVY.test(url))).toEqual([])
      } finally {
        await client.close()
      }
    },
    120_000,
  )
})

describe('the server’s own bin', () => {
  it('starts the server `polymorph mcp` starts', async () => {
    const own = await connect(['--read-only'], {}, ['polymorph-mcp'])
    try {
      const { tools } = await own.listTools()
      expect(tools.map((tool) => tool.name)).toContain('get_system_card')
      expect(tools.map((tool) => tool.name)).not.toContain('install')
      expect(own.getServerVersion()?.version).toBe(registry.version)
    } finally {
      await own.close()
    }
  }, 120_000)

  it('refuses an unknown flag on stderr, before it starts', () => {
    const { code, stdout, stderr } = bin('polymorph-mcp', ['--readonly'])
    expect(code).toBe(1)
    expect(stdout).toBe('')
    expect(stderr).toContain('unknown argument "--readonly"')
    expect(stderr).toContain('usage: polymorph-mcp [--project <path>] [--read-only]')
  })

  it('reads its flags as `polymorph mcp` reads them, which refuses a usage error with 2', () => {
    const { code, stdout, stderr } = bin('polymorph', ['mcp', '--readonly'])
    expect(code).toBe(2)
    expect(stdout).toBe('')
    expect(stderr).toContain('unknown argument "--readonly"')
    expect(stderr).toContain('usage: polymorph mcp [--project <path>] [--read-only]')
  })
})
