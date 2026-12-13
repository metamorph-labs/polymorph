import { execFileSync, spawn } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { afterAll, describe, expect, it } from 'vitest'

import { trustProject } from './harnesses.mjs'
import { CHECKOUT_BIN, projectScratch, ROOT, SETTINGS } from './project-fixture'
import {
  claudeProjectArguments,
  codexProjectArguments,
  judgeProject,
  judgeTheme,
  mcpServersOf,
  meterCodexUsage,
  resolveTools,
  screenOf,
  SetupError,
  snapshot,
  skillOfPath,
  skillsIn,
  verbsIn,
  writtenSince,
} from './project.mjs'
import { loadRequirements } from './requirements.mjs'
import { loadToolbox } from './toolbox.mjs'

/**
 * The project lane's refusals, its pieces, the judge and a signal: the laws of the lane that need
 * none of the four runs of `project.test.ts`, so they wait for none.
 */

const { scratch: SCRATCH, runner, cleanup } = projectScratch()
afterAll(cleanup)

/* -------------------------------------------------------------------------- */
/* Refusals                                                                   */
/* -------------------------------------------------------------------------- */

describe('the project lane refuses to start', () => {
  const refusal = (args: string[]) => runner.run(args).then((ran) => (ran.code === 0 ? null : ran))

  it('with the `api` runner, or a flag that bounds the eval’s own tools', async () => {
    expect((await refusal(['--fake', '--mode', 'project']))?.stderr).toContain(
      'the `api` runner is no harness',
    )
    expect(
      (await refusal(['--fake', '--mode', 'project', '--runner', 'cli', '--max-iterations', '2']))
        ?.stderr,
    ).toContain('`--max-turns` and `--max-minutes` bound its runs')
  })

  it('with a flag of the lane in another mode', async () => {
    for (const flag of [
      ['--tools', '.'],
      ['--max-turns', '3'],
      ['--max-minutes', '2'],
      ['--no-install'],
    ]) {
      expect((await refusal(['--fake', ...flag]))?.stderr, flag[0]).toContain(
        `\`${flag[0]}\` belongs to the project lane`,
      )
    }
  })

  // The eval builds the registry before it sets the app up, which takes longer than a test's
  // default time under load.
  it('with tools that are not there', async () => {
    const failure = await refusal([
      ...['--fake', '--mode', 'project', '--runner', 'cli', ...SETTINGS],
      ...['--tools', resolve(SCRATCH, 'no-such-tools')],
    ])
    expect(failure?.stderr).toContain('which does not exist')
  }, 60_000)
})

/* -------------------------------------------------------------------------- */
/* The pieces                                                                 */
/* -------------------------------------------------------------------------- */

describe('reading what a harness called', () => {
  it('finds the `polymorph` verbs a shell command runs, however it starts the CLI', () => {
    const cases: [string, string[]][] = [
      ['npx -y @metamorph-labs/polymorph@^1.0.17 card --json', ['card']],
      ["bash -lc 'npx -y @metamorph-labs/polymorph@latest search table'", ['search']],
      ['pnpm polymorph check src', ['check']],
      [
        'node /x/packages/cli/bin/polymorph.js validate a.json && polymorph emit a.json A.tsx',
        ['validate', 'emit'],
      ],
      ['npx -y @metamorph-labs/polymorph@^1 --json component Button', ['component']],
      ['node /x/packages/mcp/bin/polymorph-mcp.js --project .', ['mcp']],
      ['cat polymorph/system-card.md', []],
      ['cd polymorph && ls', []],
      ['npx polymorphic-thing build', []],
    ]
    for (const [command, verbs] of cases) expect(verbsIn(command), command).toEqual(verbs)
  })

  it('finds the skill a path or a command reads', () => {
    expect(skillsIn("bash -lc 'cat .agents/skills/polymorph/SKILL.md'")).toEqual(['polymorph'])
    expect(skillOfPath('/app/.claude/skills/screens/SKILL.md')).toBe('screens')
    expect(skillOfPath('/app/AGENTS.md')).toBeNull()
  })

  it('reads the MCP servers a project configures for each harness', () => {
    const dir = resolve(SCRATCH, 'servers')
    mkdirSync(resolve(dir, '.codex'), { recursive: true })
    writeFileSync(
      resolve(dir, '.mcp.json'),
      JSON.stringify({ mcpServers: { polymorph: {}, other: {} } }),
    )
    writeFileSync(
      resolve(dir, '.codex/config.toml'),
      'model = "x"\n[mcp_servers.polymorph]\ncommand = "node"\n[mcp_servers."docs"]\nurl = "https://x"\n[profiles.a]\n',
    )
    expect(mcpServersOf(dir, 'cli')).toEqual(['other', 'polymorph'])
    expect(mcpServersOf(dir, 'codex')).toEqual(['docs', 'polymorph'])
    expect(mcpServersOf(resolve(SCRATCH, 'nowhere'), 'codex')).toEqual([])
  })

  it('meters Codex’s usage with the uncached input apart, and nothing when it reports none', () => {
    const meter = { input: 0, cacheRead: 0, cacheWrite: 0, output: 0, reported: false } as Record<
      string,
      unknown
    >
    meterCodexUsage(meter, {
      input_tokens: 1000,
      cached_input_tokens: 600,
      cache_write_input_tokens: 100,
      output_tokens: 50,
    })
    expect(meter).toEqual({
      input: 300,
      cacheRead: 600,
      cacheWrite: 100,
      output: 50,
      reported: true,
      cacheWriteReported: true,
    })
    const older = { input: 0, cacheRead: 0, cacheWrite: 0, output: 0, reported: false } as Record<
      string,
      unknown
    >
    meterCodexUsage(older, { input_tokens: 1000, cached_input_tokens: 600, output_tokens: 50 })
    expect(older).toMatchObject({ input: 400, cacheWriteReported: false })
    const none = { input: 0, reported: false } as Record<string, unknown>
    meterCodexUsage(none, {})
    expect(none).toEqual({ input: 0, reported: false })
  })
})

describe('choosing what is judged', () => {
  /** The text each written file holds, for the files whose text decides. */
  const texts: Record<string, string> = {
    'src/app/settings.component.ts': "@Component({ selector: 'app-settings', template: '' })",
    'src/lib/format.ts': 'export const format = (value: number) => `${value}`',
    'public/settings.html': '<poly-page><poly-heading>Settings</poly-heading></poly-page>',
    'public/notes.html': '<p>Notes</p>',
  }
  const read = (path: string) => texts[path] ?? ''

  it('judges the specs a harness wrote, or else its modules, or else says it cannot', () => {
    expect(screenOf(['src/screens/a.json', 'src/screens/A.tsx', 'src/App.tsx'], read)).toEqual({
      kind: 'spec',
      files: ['src/screens/a.json'],
    })
    expect(screenOf(['src/App.tsx', 'src/screens/A.tsx', 'src/vite-env.d.ts'], read)).toEqual({
      kind: 'tsx',
      files: ['src/App.tsx', 'src/screens/A.tsx'],
    })
    expect(screenOf(['src/screens/A.vue'], read)).toEqual({
      kind: 'unread',
      files: ['src/screens/A.vue'],
    })
    expect(screenOf(['src/app/settings.component.ts', 'src/lib/format.ts'], read)).toEqual({
      kind: 'unread',
      files: ['src/app/settings.component.ts'],
    })
    expect(screenOf(['public/settings.html', 'public/notes.html'], read)).toEqual({
      kind: 'unread',
      files: ['public/settings.html'],
    })
  })

  it('finds no screen in files that hold none, so the brief is not met', () => {
    expect(screenOf(['AGENTS.md', '.claude/settings.json'], read)).toBeNull()
    // A helper module in a React app is no screen the requirements cannot read: it is no screen.
    expect(screenOf(['src/lib/format.ts', 'public/notes.html'], read)).toBeNull()
  })

  it('leaves out the caches and output a build writes', () => {
    const dir = resolve(SCRATCH, 'caches')
    const write = (path: string) => {
      mkdirSync(resolve(dir, path, '..'), { recursive: true })
      writeFileSync(resolve(dir, path), 'x')
    }
    write('src/App.tsx')
    const before = snapshot(dir)
    for (const path of [
      'dist/index.html',
      '.angular/cache/a.json',
      'node_modules/.vite/deps/a.js',
      'build/out.js',
      'tsconfig.tsbuildinfo',
      '.eslintcache',
      'src/screens/settings.json',
    ]) {
      write(path)
    }
    expect(writtenSince(before, dir)).toEqual(['src/screens/settings.json'])
  })
})

describe('the tools', () => {
  it('are this checkout’s bin when none are named, or the bin a directory declares', () => {
    expect(resolveTools(undefined, { scratch: SCRATCH })).toMatchObject({
      from: 'checkout',
      path: CHECKOUT_BIN,
    })
    expect(resolveTools('packages/cli', { scratch: SCRATCH, cwd: ROOT })).toMatchObject({
      from: 'directory',
      path: CHECKOUT_BIN,
      command: [process.execPath, CHECKOUT_BIN],
    })
  })

  it('are refused when the bin a directory declares is not built', () => {
    const unbuilt = resolve(SCRATCH, 'unbuilt-tools')
    mkdirSync(unbuilt, { recursive: true })
    writeFileSync(
      resolve(unbuilt, 'package.json'),
      JSON.stringify({ name: '@polymorph/tools', bin: { polymorph: './dist/polymorph.js' } }),
    )
    expect(() => resolveTools(unbuilt, { scratch: SCRATCH })).toThrow(
      'declares its `polymorph` bin at dist/polymorph.js, which does not exist: the package is ' +
        'not built',
    )
  })

  it('install a tarball with npm, into the eval’s own cache', () => {
    // A package with no dependencies, so npm installs it with no network.
    const packed = resolve(SCRATCH, 'packed')
    mkdirSync(resolve(packed, 'package'), { recursive: true })
    writeFileSync(
      resolve(packed, 'package/package.json'),
      JSON.stringify({
        name: 'packed-tools',
        version: '0.0.0-packed',
        bin: { polymorph: './polymorph.js' },
      }),
    )
    writeFileSync(resolve(packed, 'package/polymorph.js'), '#!/usr/bin/env node\n')
    const tarball = resolve(packed, 'tools.tgz')
    execFileSync('tar', ['-czf', tarball, '-C', packed, 'package'])
    const scratch = resolve(SCRATCH, 'packed-scratch')
    mkdirSync(scratch, { recursive: true })
    expect(resolveTools(tarball, { scratch })).toMatchObject({
      from: 'tarball',
      path: tarball,
      version: '0.0.0-packed',
    })
    expect(existsSync(resolve(scratch, 'npm-cache'))).toBe(true)
  }, 60_000)

  it('are refused when they hold no bin, or are neither a directory nor a tarball', () => {
    const empty = resolve(SCRATCH, 'empty-tools')
    mkdirSync(empty, { recursive: true })
    expect(() => resolveTools(empty, { scratch: SCRATCH })).toThrow(SetupError)
    expect(() => resolveTools(resolve(ROOT, 'package.json'), { scratch: SCRATCH })).toThrow(
      'a packed tarball',
    )
  })
})

describe('the arguments a harness is started with in a project', () => {
  const settings = { fake: false, model: 'local-model', effort: 'high' }

  it('give Claude Code the project’s servers and settings, and none of the owner’s', () => {
    const args = claudeProjectArguments({
      settings,
      config: '/app/.mcp.json',
      servers: ['a', 'b'],
      sandbox: { allowWrite: ['/scratch/npm-cache'], denyWrite: ['/scratch/template'] },
    })
    expect(args).toEqual(
      expect.arrayContaining([
        '--setting-sources',
        'project',
        '--strict-mcp-config',
        '--permission-prompts',
        'none',
      ]),
    )
    expect(args[args.indexOf('--allowedTools') + 1]).toBe('Skill,mcp__a,mcp__b')
    expect(JSON.parse(args[args.indexOf('--settings') + 1] ?? '')).toMatchObject({
      sandbox: {
        enabled: true,
        filesystem: { allowWrite: ['/scratch/npm-cache'], denyWrite: ['/scratch/template'] },
      },
    })
  })

  it('trust the project for Codex, approve its servers and turn the owner’s skills off', () => {
    const args = codexProjectArguments({
      settings,
      servers: ['polymorph'],
      skills: ['/home/me/.agents/skills/mine/SKILL.md'],
    })
    expect(args).toEqual(expect.arrayContaining(['--sandbox', 'workspace-write']))
    // Codex takes no flag that trusts a project: its home's config.toml does.
    expect(args).not.toContain('--trust')
    const home = mkdtempSync(resolve(tmpdir(), 'polymorph-eval-home-'))
    const app = mkdtempSync(resolve(tmpdir(), 'polymorph-eval-app-'))
    try {
      trustProject(home, app)
      expect(readFileSync(resolve(home, 'config.toml'), 'utf8')).toBe(
        `[projects.${JSON.stringify(realpathSync(app))}]\ntrust_level = "trusted"\n`,
      )
    } finally {
      rmSync(home, { recursive: true, force: true })
      rmSync(app, { recursive: true, force: true })
    }
    expect(args).toContain('mcp_servers.polymorph.default_tools_approval_mode="approve"')
    expect(args).toContain(
      'skills.config=[{ path = "/home/me/.agents/skills/mine/SKILL.md", enabled = false }]',
    )
    expect(args).toContain('model_reasoning_effort="high"')
    expect(args.at(-1)).toBe('-')
  })
})

describe('the judge', () => {
  /** A project with a lawful spec and stub scripts: the typecheck passes, and the build as `build` says. */
  function fixture(name: string, build: string) {
    const dir = resolve(SCRATCH, name)
    mkdirSync(resolve(dir, 'src/screens'), { recursive: true })
    writeFileSync(
      resolve(dir, 'package.json'),
      JSON.stringify({
        name,
        private: true,
        scripts: { typecheck: 'node -e "process.exit(0)"', build },
      }),
    )
    writeFileSync(
      resolve(dir, 'src/screens/settings.json'),
      readFileSync(resolve(ROOT, 'eval/fake/settings-workspace/answer.json'), 'utf8'),
    )
    return dir
  }

  it('runs the typecheck and the build of an installed app, and says which failed', async () => {
    // Loaded as the test runner loads every module, so each file is one script to the coverage.
    const toolbox = await loadToolbox({
      importModule: (path: string) => import(/* @vite-ignore */ path),
    })
    const required = loadRequirements({
      registry: toolbox.registry,
      shapes: toolbox.requirementShapes,
    }) as Map<string, { requirements: { id: string }[] }>
    const requirements = required.get('settings-workspace')?.requirements ?? []
    const tools = resolveTools(undefined, { scratch: SCRATCH })
    const judge = (dir: string, installed: boolean) =>
      judgeProject({
        dir,
        tools,
        toolbox,
        requirements,
        written: ['src/screens/settings.json'],
        installed,
      })

    const broken = await judge(
      fixture('broken', `node -e "console.error('the build broke'); process.exit(1)"`),
      true,
    )
    expect(broken).toMatchObject({ lawful: true, builds: false, meetsBrief: true })
    expect(broken.buildFault).toContain('`build` failed')
    expect(broken.buildFault).toContain('the build broke')

    const built = await judge(fixture('built', 'node -e "process.exit(0)"'), true)
    expect(built).toMatchObject({ lawful: true, builds: true, buildFault: null })

    const uninstalled = await judge(fixture('uninstalled', 'node -e "process.exit(1)"'), false)
    expect(uninstalled).toMatchObject({ builds: null, buildFault: null })

    // A `package.json` the harness broke is its work: the run counts, unlawful and unbuilt.
    const unreadable = fixture('unreadable', 'node -e "process.exit(0)"')
    writeFileSync(resolve(unreadable, 'package.json'), '{ "name": "unreadable", ')
    const judged = await judge(unreadable, true)
    expect(judged).toMatchObject({ lawful: false, builds: false, meetsBrief: true })
    expect(judged.buildFault).toContain('`package.json` cannot be read')
    expect(judged.violations).toEqual([expect.stringContaining('package.json: it cannot be read')])

    // One it deleted, or a script it took out, leaves an app that does not build: the run counts.
    const deleted = fixture('deleted', 'node -e "process.exit(0)"')
    rmSync(resolve(deleted, 'package.json'))
    expect(await judge(deleted, true)).toMatchObject({
      lawful: true,
      builds: false,
      buildFault: 'the harness deleted `package.json`, which the app is built from',
    })
    const unscripted = fixture('unscripted', 'node -e "process.exit(0)"')
    writeFileSync(
      resolve(unscripted, 'package.json'),
      JSON.stringify({ name: 'unscripted', scripts: { typecheck: 'node -e "process.exit(0)"' } }),
    )
    expect(await judge(unscripted, true)).toMatchObject({
      builds: false,
      buildFault: 'the harness took the `build` script out of `package.json`',
    })
  }, 120_000)

  it('judges a brief’s theme on the documents the Vite configuration names', async () => {
    const toolbox = await loadToolbox({
      importModule: (path: string) => import(/* @vite-ignore */ path),
    })
    const read = (path: string) => JSON.parse(readFileSync(resolve(ROOT, path), 'utf8'))
    const plain = read('design/systems/plain.json')
    const neutral = read('design/palettes/neutral.json')
    const own = {
      ...plain,
      name: 'sunny-class',
      defaultPalette: 'sunny-class',
      fonts: { ...plain.fonts, body: { family: 'Baloo 2' }, display: { family: 'Baloo 2' } },
    }
    const ownPalette = { ...neutral, name: 'sunny-class', accentHue: 95 }
    const OWN_FONTS = {
      '@fontsource/baloo-2': '^5.0.0',
      '@fontsource-variable/geist-mono': '^5.0.0',
    }

    /** An app whose `vite.config.ts` lists one system and one palette, with `options` after them. */
    function app(
      name: string,
      system: object,
      palette: object,
      dependencies: Record<string, string>,
      { options = '', sources = {} }: { options?: string; sources?: Record<string, string> } = {},
    ) {
      const dir = resolve(SCRATCH, `theme-${name}`)
      mkdirSync(resolve(dir, 'src/theme'), { recursive: true })
      writeFileSync(resolve(dir, 'package.json'), JSON.stringify({ name, dependencies }))
      writeFileSync(resolve(dir, 'src/theme/app.system.json'), JSON.stringify(system))
      writeFileSync(resolve(dir, 'src/theme/app.palette.json'), JSON.stringify(palette))
      writeFileSync(
        resolve(dir, 'vite.config.ts'),
        "polymorphTheme({\n  systems: ['src/theme/app.system.json'],\n" +
          `  palettes: ['src/theme/app.palette.json'],${options}\n})\n`,
      )
      for (const [path, text] of Object.entries(sources)) {
        writeFileSync(resolve(dir, path), text)
      }
      return dir
    }
    const judge = (dir: string) => judgeTheme({ dir, theme: { families: ['Baloo 2'] }, toolbox })

    // The product's own pair, with every font it names installed: the plugin imports them.
    expect(judge(app('own', own, ownPalette, OWN_FONTS))).toEqual([])
    // The house pair `polymorph init` wears without a brief loads its fonts, and is not the brand.
    const geist = {
      '@fontsource-variable/geist': '^5.0.0',
      '@fontsource-variable/geist-mono': '^5.0.0',
    }
    expect(judge(app('house', plain, neutral, geist))).toEqual(['own-theme', 'brief-fonts'])
    // A house document under the product's name is still the house one.
    const renamed = { ...plain, name: 'sunny-class', defaultPalette: 'sunny-class' }
    expect(judge(app('renamed', renamed, ownPalette, geist))).toEqual(['own-theme', 'brief-fonts'])
    const housePalette = { ...neutral, name: 'sunny-class' }
    expect(judge(app('house-palette', own, housePalette, OWN_FONTS))).toEqual(['own-theme'])
    // A font the system names that the app does not install draws in a fallback.
    const uninstalled = { '@fontsource-variable/geist-mono': '^5.0.0' }
    expect(judge(app('uninstalled', own, ownPalette, uninstalled))).toEqual(['fonts-loaded'])
    // With the plugin's imports off, a file of the app imports each font, or it is not loaded.
    const off = { options: '\n  fonts: false,' }
    expect(judge(app('off', own, ownPalette, OWN_FONTS, off))).toEqual(['fonts-loaded'])
    const sources = {
      'src/main.ts': "import '@fontsource/baloo-2'\nimport '@fontsource-variable/geist-mono'\n",
    }
    expect(judge(app('imported', own, ownPalette, OWN_FONTS, { ...off, sources }))).toEqual([])
    // A project with no Vite configuration, or one that names no system, meets none of them.
    const bare = app('bare', own, ownPalette, OWN_FONTS)
    rmSync(resolve(bare, 'vite.config.ts'))
    expect(judge(bare)).toEqual(['own-theme', 'fonts-loaded', 'brief-fonts'])
  }, 120_000)
})

/* -------------------------------------------------------------------------- */
/* A signal                                                                   */
/* -------------------------------------------------------------------------- */

describe('a signal to the eval', () => {
  /** Whether a process is still running. */
  const running = (pid: number) => {
    try {
      process.kill(pid, 0)
      return true
    } catch {
      return false
    }
  }

  /** What `read` gives once it gives something, checked every tenth of a second. */
  async function until<T>(read: () => T | undefined, ms: number): Promise<T> {
    for (const ends = Date.now() + ms; Date.now() < ends;) {
      const value = read()
      if (value !== undefined) return value
      await new Promise((done) => setTimeout(done, 100))
    }
    throw new Error('it never came')
  }

  it('stops the harness group, removes the template and the run, and exits non-zero', async () => {
    const directory = resolve(SCRATCH, 'signalled')
    // The eval's scratch directories go where `TMPDIR` says, so the test can see they are gone.
    const temporary = resolve(directory, 'tmp')
    const files = resolve(directory, 'harness-files')
    mkdirSync(temporary, { recursive: true })
    mkdirSync(files, { recursive: true })
    const harness = resolve(files, 'claude')
    writeFileSync(
      harness,
      [
        '#!/bin/sh',
        `if [ "$1" = "--version" ]; then echo '9.9.9 (Claude Code)'; exit 0; fi`,
        `echo $$ > '${files}/pid'`,
        // A command of the harness's own, in its group, which must stop with it.
        `sleep 60 & echo $! > '${files}/child'`,
        'exec sleep 60',
      ].join('\n') + '\n',
      { mode: 0o755 },
    )
    const child = spawn(
      process.execPath,
      [
        ...['eval/run.mjs', '--mode', 'project', '--runner', 'cli', '--claude', harness],
        ...['--model', 'local-model', '--no-install', ...SETTINGS],
        ...['--out', resolve(directory, 'out')],
      ],
      {
        cwd: ROOT,
        env: { ...process.env, TMPDIR: temporary, ANTHROPIC_API_KEY: '' },
        stdio: 'ignore',
      },
    )
    const exited = new Promise<number | null>((done) => child.on('close', (code) => done(code)))
    try {
      const pidOf = (name: string) => {
        const file = resolve(files, name)
        return existsSync(file) ? Number(readFileSync(file, 'utf8')) || undefined : undefined
      }
      // `init` sets the template up first, which takes a while.
      const pid = await until(() => pidOf('pid'), 90_000)
      const left = await until(() => pidOf('child'), 5_000)
      expect(running(pid)).toBe(true)
      child.kill('SIGINT')
      expect(await exited).toBe(130)
      await until(() => (running(pid) || running(left) ? undefined : true), 5_000)
      expect(readdirSync(temporary).filter((entry) => entry.startsWith('polymorph-eval-'))).toEqual(
        [],
      )
    } finally {
      child.kill('SIGKILL')
    }
  }, 120_000)
})
