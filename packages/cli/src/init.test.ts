import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { loadRegistry, PUBLISHED_NAMES, type Registry } from '@polymorph/registry'
import { admitTheme } from '@polymorph/theme'
import { afterAll, describe, expect, it } from 'vitest'

import { main, run } from './cli'
import { eslintFragment, installedEslintFragment, stylelintFragment, tokenValuesIn } from './emit'
import {
  APP_TOOLING,
  BRIEF_QUESTION,
  INSTALL_COMMAND,
  installApp,
  packageManagerOf,
  planInit,
  REACT_RANGE,
  refuseDirectory,
  themeName,
  TOOLS_NAME,
  type OwnTheme,
} from './init'
import { TEMPLATE_MEMBERS, TEMPLATE_TOOLING } from './init-template'
import { DEFAULT_DIR } from './plan'
import { serverHost } from './server-host'
import type { ToolAnswer } from './verbs'

/**
 * `polymorph init`, without building anything: the plan, the refusals and the
 * command's output. `init.test.ts` at the package root builds the app it
 * writes, lints it and typechecks it.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = loadRegistry(ROOT)
/** The checkout's programs, as its bin names them. */
const programs = {
  mcp: { command: 'node', args: [resolve(ROOT, 'packages/mcp/bin/polymorph-mcp.js')] },
  emit: { command: process.execPath, args: [resolve(ROOT, 'packages/spec/bin/emit.js')] },
  polymorph: { command: 'node', args: [resolve(ROOT, 'packages/cli/bin/polymorph.js')] },
}

/** A written text with its line breaks read as spaces, as a reader reads wrapped prose. */
const flat = (text: string): string => text.replace(/\s+/g, ' ')

const scratch = mkdtempSync(resolve(tmpdir(), 'polymorph-init-unit-'))
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true })
})

function cli(argv: string[], options: { withPrograms?: boolean } = {}) {
  const lines: string[] = []
  const outcome = run(
    {
      root: scratch,
      source: ROOT,
      registry,
      out: (line) => lines.push(line),
      ...(options.withPrograms === false ? {} : { programs }),
    },
    argv,
  )
  return { code: outcome.code, output: lines.join('\n') }
}

const manifestOf = (plan: ReturnType<typeof planInit>) => {
  const step = plan.steps.find((entry) => entry.path === 'package.json')
  if (step?.kind !== 'write') throw new Error('the plan writes no package.json')
  return JSON.parse(step.contents) as {
    name: string
    dependencies: Record<string, string>
    devDependencies: Record<string, string>
    scripts: Record<string, string>
  }
}

describe('the plan', () => {
  const plan = planInit(registry, { dir: '/somewhere/My App!', programs })

  it('themes the app with the default system and the palette it declares', () => {
    const plain = registry.theme.systems.find((system) => system.name === 'plain')
    expect(plan.system.name).toBe('plain')
    expect(plan.palette).toBe(plain?.defaultPalette)
  })

  it('names the package after the directory, in the form npm accepts', () => {
    expect(plan.name).toBe('my-app')
    expect(manifestOf(plan).name).toBe('my-app')
  })

  it('installs the published packages under their workspace names, at the registry’s ranges', () => {
    const { dependencies, devDependencies } = manifestOf(plan)
    for (const name of ['@polymorph/engine', '@polymorph/react', '@polymorph/react-ui']) {
      expect(dependencies[name], name).toBe(
        `npm:${PUBLISHED_NAMES[name]}@${registry.packages[name]}`,
      )
    }
    // Only the lint configs load the rules.
    expect(devDependencies['@polymorph/rules']).toBe(
      `npm:${PUBLISHED_NAMES['@polymorph/rules']}@${registry.packages['@polymorph/rules']}`,
    )
    expect(dependencies['@polymorph/rules']).toBeUndefined()
    expect(dependencies['react']).toBe(REACT_RANGE)
  })

  it('installs the fonts the system names, because the plugin imports them', () => {
    const { dependencies } = manifestOf(plan)
    for (const font of plan.system.fonts) {
      expect(dependencies[font.package], font.package).toBe(registry.packages[font.package])
    }
  })

  it('copies the theme from the files the registry names', () => {
    const palette = registry.theme.palettes.find((entry) => entry.name === plan.palette)
    expect(plan.steps.filter((step) => step.kind === 'copy')).toEqual([
      { kind: 'copy', path: `src/theme/${plan.system.name}.json`, from: plan.system.file },
      { kind: 'copy', path: `src/theme/${plan.palette}.json`, from: palette?.file },
    ])
  })

  it('writes the spec before it emits the screen, and the container after', () => {
    const paths = plan.steps.map((step) => step.path)
    expect(paths.indexOf('src/screens/welcome.json')).toBeLessThan(
      paths.indexOf('src/screens/Welcome.tsx'),
    )
    expect(paths.indexOf('src/screens/Welcome.tsx')).toBeLessThan(paths.indexOf('src/App.tsx'))
    expect(plan.steps.find((step) => step.path === 'src/screens/Welcome.tsx')?.kind).toBe('emit')
  })

  it('tells an agent that the MCP server’s path belongs to one machine', () => {
    const step = plan.steps.find((entry) => entry.path === 'AGENTS.md')
    if (step?.kind !== 'write') throw new Error('the plan writes no AGENTS.md')
    expect(flat(step.contents)).toContain('by its path on that machine')
    expect(flat(step.contents)).toContain("run `agents` again from that machine's checkout")
  })

  it('tells an agent it can see a screen, with the checkout’s bin', () => {
    const step = plan.steps.find((entry) => entry.path === 'AGENTS.md')
    if (step?.kind !== 'write') throw new Error('the plan writes no AGENTS.md')
    expect(step.contents).toContain(
      `node ${resolve(ROOT, 'packages/cli/bin/polymorph.js')} render <spec.json> --system <name>`,
    )
    expect(step.contents).toContain('`pnpm lint` runs the same red rules')
  })

  it('tells an agent how another library’s component is hosted, in each framework', () => {
    for (const framework of ['react', 'vue', 'svelte', 'solid', 'angular'] as const) {
      const written = planInit(registry, { dir: '/x/app', programs, framework }).steps.find(
        (entry) => entry.path === 'AGENTS.md',
      )
      if (written?.kind !== 'write') throw new Error('the plan writes no AGENTS.md')
      expect(flat(written.contents), framework).toContain(
        framework === 'angular'
          ? '`<pm-third-party library="…" reason="…">`'
          : '`<ThirdParty library="…" reason="…">`',
      )
      expect(flat(written.contents), framework).toContain(
        `\`useThemeValues()\` from \`@polymorph/${framework}\``,
      )
    }
  })

  it('takes any catalogue system by name', () => {
    const pastel = planInit(registry, { dir: '/x/app', system: 'pastel', programs })
    expect(pastel.palette).toBe('amethyst')
    expect(manifestOf(pastel).dependencies).toHaveProperty('@fontsource-variable/plus-jakarta-sans')
  })
})

/**
 * The app the published tools write. Their `.mcp.json` runs the server with
 * `npx`, so it names no path and works on any machine, and the app lists the
 * tools as a dev dependency, so `npx` runs the installed copy. They install
 * from npmjs.com, where the packages are public, unless `--registry github`.
 */
describe('the app template', () => {
  const plan = planInit(registry, { dir: '/x/app', programs, template: 'app' })
  const paths = plan.steps.map((step) => step.path)

  it('writes the frame, the router, two pages and the layout test in place of the welcome screen', () => {
    expect(paths).toEqual(
      expect.arrayContaining([
        'src/router.ts',
        'src/pages/Items.tsx',
        'src/pages/Settings.tsx',
        'src/App.tsx',
        'src/App.test.tsx',
        'vitest.config.ts',
      ]),
    )
    expect(paths).not.toContain('src/screens/welcome.json')
    expect(plan.steps.some((step) => step.kind === 'emit')).toBe(false)
  })

  it('writes everything else as the welcome app does', () => {
    const welcome = planInit(registry, { dir: '/x/app', programs }).steps
    const shared = welcome.filter((step) => !step.path.startsWith('src/screens/'))
    for (const step of shared.filter((entry) => entry.path !== 'src/App.tsx')) {
      if (step.path === 'package.json') continue
      expect(plan.steps, step.path).toContainEqual(step)
    }
  })

  it('adds the test runner and nothing the app runs with', () => {
    const welcome = manifestOf(planInit(registry, { dir: '/x/app', programs }))
    const manifest = manifestOf(plan)
    expect(manifest.dependencies).toEqual(welcome.dependencies)
    expect(manifest.devDependencies).toEqual({ ...welcome.devDependencies, ...TEMPLATE_TOOLING })
    expect(manifest.scripts['test']).toBe('vitest run')
  })

  it('names the app in its frame', () => {
    const app = plan.steps.find((step) => step.path === 'src/App.tsx')
    if (app?.kind !== 'write') throw new Error('the template writes no App.tsx')
    expect(app.contents).toContain('            app\n')
    expect(app.contents).toContain('<PageTransitions onNavigate={navigate}>')
    expect(app.contents).toContain('compactNavigation="bar"')
  })
})

/** The extension of a page in each framework. */
const PAGE = { vue: 'vue', svelte: 'svelte', solid: 'tsx', angular: 'ts' } as const

/**
 * The starter in Vue, Svelte, Solid and Angular: the React starter's files where the framework
 * has them, its members, its words and its test. Each framework's own test file compiles and
 * lints them; `packages/cli/starters.test.ts` installs, builds and runs them.
 */
describe.each(['vue', 'svelte', 'solid', 'angular'] as const)(
  'the app template in %s',
  (framework) => {
    const plan = planInit(registry, { dir: '/x/app', programs, template: 'app', framework })
    const welcome = planInit(registry, { dir: '/x/app', programs, framework })
    const react = planInit(registry, { dir: '/x/app', programs, template: 'app' })
    const files = (target: ReturnType<typeof planInit>) =>
      target.steps.filter((step) => step.kind === 'write').slice(-6)
    const text = (target: ReturnType<typeof planInit>) =>
      files(target)
        .map((step) => (step.kind === 'write' ? step.contents : ''))
        .join('\n')

    it('writes a router, two pages, the frame, its test and the runner’s config', () => {
      const written = files(plan).map((step) => step.path)
      const lower = framework === 'angular'
      expect(written).toEqual([
        'src/router.ts',
        `src/pages/${lower ? 'items' : 'Items'}.${PAGE[framework]}`,
        `src/pages/${lower ? 'settings' : 'Settings'}.${PAGE[framework]}`,
        welcome.steps.find((step) => step.path.match(/^src\/(App|app)\./))?.path,
        `src/${lower ? 'app' : 'App'}.test.${framework === 'solid' ? 'tsx' : 'ts'}`,
        'vitest.config.ts',
      ])
      expect(plan.steps.some((step) => step.path.startsWith('src/screens/'))).toBe(false)
      expect(plan.steps.some((step) => step.kind === 'emit')).toBe(false)
    })

    it('writes everything else as the framework’s welcome app does', () => {
      const shared = welcome.steps.filter(
        (step) =>
          !step.path.startsWith('src/screens/') &&
          step.path !== 'package.json' &&
          !/^src\/(App|app)\./.test(step.path),
      )
      for (const step of shared) expect(plan.steps, step.path).toContainEqual(step)
    })

    it('adds the test runner and its script, and nothing the app runs with', () => {
      const manifest = manifestOf(plan)
      const before = manifestOf(welcome)
      expect(manifest.dependencies).toEqual(before.dependencies)
      expect(manifest.devDependencies).toEqual({ ...before.devDependencies, ...TEMPLATE_TOOLING })
      expect(manifest.scripts).toEqual({ ...before.scripts, test: 'vitest run' })
    })

    it('uses the React starter’s members, from the framework’s vocabulary and foundation', () => {
      const imported = new Set(
        [...text(plan).matchAll(/^import \{([^}]*)\} from '@polymorph\/[a-z]+-ui'$/gm)].flatMap(
          (match) =>
            (match[1] ?? '')
              .split(',')
              .map((name) => name.trim())
              .filter((name) => name !== '' && !name.startsWith('type ')),
        ),
      )
      // Angular imports a compound part as its own component.
      const members = [...imported].map((name) =>
        name === 'AppShellNavItem'
          ? 'AppShell'
          : name === 'SettingsRowGroup'
            ? 'SettingsRow'
            : name,
      )
      expect([...new Set(members)].sort()).toEqual([...TEMPLATE_MEMBERS])
      expect(text(plan)).toContain(`import { PageTransitions } from '@polymorph/${framework}'`)
    })

    it('says what the React starter says, word for word', () => {
      const words = [
        'Quarterly report',
        'Launch checklist',
        'No items yet',
        'Items you add show here.',
        'Everything in one list.',
        'Light, dark, or the same as the device.',
        'Appearance',
        'list-bulleted',
        "{ href: '/settings', label: 'Settings', icon: 'settings'",
        "for (const path of ['/', '/settings'])",
        'const { faults } = await measureLayout()',
        "setMode('light')",
      ]
      for (const word of words) {
        expect(text(react), word).toContain(word)
        expect(text(plan), word).toContain(word)
      }
      // The app's name is its brand.
      expect(text(plan)).toMatch(/>\s*app\s*</)
    })

    it('writes the runner’s config the React starter writes', () => {
      const config = (target: ReturnType<typeof planInit>) =>
        target.steps.find((step) => step.path === 'vitest.config.ts')
      expect(config(plan)).toEqual(config(react))
    })
  },
)

describe('the plan from the published tools', () => {
  const published = {
    mcp: { command: 'npx', args: ['-y', `${TOOLS_NAME}@^${registry.version}`, 'mcp'] },
    emit: { command: process.execPath, args: ['/tools/emit.js'] },
    polymorph: { command: 'npx', args: ['-y', `${TOOLS_NAME}@^${registry.version}`] },
  }
  const written = (target: ReturnType<typeof planInit>, path: string): string => {
    const step = target.steps.find((entry) => entry.path === path)
    if (step?.kind !== 'write') throw new Error(`the plan writes no ${path}`)
    return step.contents
  }

  it('runs the server with npx, against the app, with no path of this machine', () => {
    const plan = planInit(registry, { dir: '/x/app', programs: published, origin: 'published' })
    expect(JSON.parse(written(plan, '.mcp.json'))).toEqual({
      mcpServers: {
        polymorph: {
          command: 'npx',
          args: ['-y', `${TOOLS_NAME}@^${registry.version}`, 'mcp', '--project', '.'],
        },
      },
    })
    expect(written(plan, '.mcp.json')).not.toContain(ROOT)
  })

  it('lists the tools as a dev dependency at the release, under their published name', () => {
    const plan = planInit(registry, { dir: '/x/app', programs: published, origin: 'published' })
    expect(manifestOf(plan).devDependencies[TOOLS_NAME]).toBe(`^${registry.version}`)
    expect(TOOLS_NAME).toBe('@metamorph-labs/polymorph')
    // From a checkout the server is the checkout's, so the app does not list the tools.
    const checkout = planInit(registry, { dir: '/x/app', programs })
    expect(manifestOf(checkout).devDependencies[TOOLS_NAME]).toBeUndefined()
  })

  it('tells an agent the server runs anywhere, and what a Windows client changes', () => {
    for (const framework of ['react', 'vue', 'svelte', 'solid', 'angular'] as const) {
      const plan = planInit(registry, {
        dir: '/x/app',
        programs: published,
        origin: 'published',
        framework,
      })
      const agents = flat(written(plan, 'AGENTS.md'))
      expect(agents, framework).not.toContain('polymorph checkout')
      expect(agents, framework).toContain('as an MCP server with `npx`, naming no path')
      expect(agents, framework).toContain('runs it as `cmd /c npx` with the same arguments')
      expect(agents, framework).toContain(
        `npx -y ${TOOLS_NAME}@^${registry.version} validate <file>`,
      )
      expect(agents, framework).toContain('`npm run lint` runs the same red rules')
      // Every app init writes has a typecheck and a build, so the text names all three checks.
      expect(agents, framework).toContain(
        'A change is done when `npm run typecheck`, `npm run lint` and `npm run build` pass.',
      )
      expect(agents, framework).toContain('Only the typecheck catches a prop')
    }
  })

  it('installs from npmjs.com with no .npmrc, or from GitHub Packages when asked', () => {
    const npmjs = planInit(registry, { dir: '/x/app', programs: published, origin: 'published' })
    expect(npmjs.steps.map((step) => step.path)).not.toContain('.npmrc')
    const github = planInit(registry, {
      dir: '/x/app',
      programs: published,
      origin: 'published',
      packageRegistry: 'github',
    })
    expect(written(github, '.npmrc')).toContain('${NODE_AUTH_TOKEN}')
    // A checkout keeps GitHub Packages, the registry a release reaches first.
    expect(
      planInit(registry, { dir: '/x/app', programs }).steps.map((step) => step.path),
    ).toContain('.npmrc')
  })

  it('differs from a checkout’s app only in the files that say where it runs from', () => {
    const fromCheckout = planInit(registry, { dir: '/x/app', programs, packageRegistry: 'npmjs' })
    const fromTools = planInit(registry, {
      dir: '/x/app',
      programs: published,
      origin: 'published',
    })
    const contents = (plan: ReturnType<typeof planInit>) =>
      new Map(plan.steps.map((step) => [step.path, JSON.stringify(step)]))
    const checkoutFiles = contents(fromCheckout)
    const different = [...contents(fromTools)]
      .filter(([path, step]) => checkoutFiles.get(path) !== step)
      .map(([path]) => path)
    // The files that name the tools or the server: the manifest that lists the published
    // tools, the agent files, and the record of their hashes. A skill names the tools as the
    // command it runs, `<name>@<range>`. A package whose name starts with theirs, such as the
    // run-time core's, is the same text from both origins.
    const agentFiles = fromTools.steps
      .filter(
        (step) => step.path.includes('/skills/') && JSON.stringify(step).includes(`${TOOLS_NAME}@`),
      )
      .map((step) => step.path)
    expect(agentFiles.length).toBeGreaterThan(0)
    expect(different).toEqual([
      'package.json',
      'AGENTS.md',
      ...agentFiles,
      '.mcp.json',
      '.cursor/mcp.json',
      '.codex/config.toml',
      'polymorph/agents.json',
    ])
  })
})

describe('the package manager', () => {
  it('is the one that ran the command, read from its user agent', () => {
    const agent = (name: string) => ({ npm_config_user_agent: `${name}/1.0.0 npm/? node/v24` })
    expect(packageManagerOf(agent('npm'), 'published')).toBe('npm')
    expect(packageManagerOf(agent('pnpm'), 'published')).toBe('pnpm')
    expect(packageManagerOf(agent('yarn'), 'checkout')).toBe('yarn')
    expect(packageManagerOf(agent('bun'), 'checkout')).toBe('bun')
  })

  it('is npm for the published tools and pnpm in a checkout when none can be told', () => {
    expect(packageManagerOf({}, 'published')).toBe('npm')
    expect(packageManagerOf({}, 'checkout')).toBe('pnpm')
    expect(packageManagerOf({ npm_config_user_agent: 'deno/2.0' }, 'published')).toBe('npm')
  })
})

/**
 * The values in the lint fragments.
 *
 * `polymorph add` reads them from the sheet it compiles. An app `init` writes
 * compiles its theme in the Vite plugin, after the fragments exist, so `init`
 * writes the registry's instead. Both must be the same answer, or the same
 * system would name a different step depending on how it was installed.
 */
describe('the lint fragments', () => {
  const plan = planInit(registry, { dir: '/somewhere/app', programs })
  const written = (target: ReturnType<typeof planInit>, path: string): string => {
    const step = target.steps.find((entry) => entry.path === path)
    if (step?.kind !== 'write') throw new Error(`the plan writes no ${path}`)
    return step.contents
  }

  /** What `polymorph add` reads from the compiled sheet of a system and its own palette. */
  const compiled = (name: string) => {
    const system = registry.theme.systems.find((entry) => entry.name === name)
    const palette = registry.theme.palettes.find((entry) => entry.name === system?.defaultPalette)
    const json = (file = '') => JSON.parse(readFileSync(resolve(ROOT, file), 'utf8')) as unknown
    const admission = admitTheme({ system: json(system?.file), palette: json(palette?.file) })
    expect(admission.lawful, name).toBe(true)
    return tokenValuesIn(admission.css ?? '')
  }

  it('carry the theme’s values, so a report names the step and not only the family', () => {
    for (const path of ['polymorph.eslint.mjs', 'polymorph.stylelint.mjs']) {
      const fragment = written(plan, path)
      expect(fragment, path).not.toContain('const VALUES = {}\n')
      expect(fragment, path).toContain("    '--pm-space-4': '12px',")
      expect(fragment, path).toContain(
        `    '--pm-accent-bg': '${plan.system.tokenValues.color?.['--pm-accent-bg']}',`,
      )
    }
  })

  it('carry the values `polymorph add` reads from the compiled sheet of the same system', () => {
    const values = compiled(plan.system.name)
    expect(written(plan, 'polymorph.eslint.mjs')).toBe(installedEslintFragment(values))
    expect(written(plan, 'polymorph.stylelint.mjs')).toBe(
      stylelintFragment(DEFAULT_DIR, registry.theme.customProperties, values),
    )
  })

  it('switch the `<button>` fix on, which the vendoring fragment leaves off', () => {
    // An app `init` writes imports every member from `@polymorph/react-ui`, so
    // the fix can import `Button` from there. A vendored app imports by path.
    const installed = written(plan, 'polymorph.eslint.mjs')
    expect(installed).toMatch(/ {6}\.\.\.allRules,\n {6}\.\.\.fixableRawControls,\n/)
    expect(eslintFragment(DEFAULT_DIR)).not.toContain('fixableRawControls')
  })

  it('have no block for a vendored tree, because the app has none', () => {
    const installed = written(plan, 'polymorph.eslint.mjs')
    expect(installed).not.toContain('vendorable-imports')
    expect(installed).not.toContain(DEFAULT_DIR)
    expect(installed).not.toContain('VENDORED')
    // What it leaves out is only the files an app that moves a screen at a time has not moved.
    expect(installed.match(/ignores: .*/g)).toEqual(['ignores: NOT_MOVED,'])
  })

  it('read every system the way `polymorph add` reads its compiled sheet', () => {
    // A dark-default system and the compact and comfortable ones included: the
    // values are what the pairing renders before any scope attribute applies.
    for (const system of registry.theme.systems) {
      expect(system.tokenValues, system.name).toEqual(compiled(system.name))
    }
  })
})

describe('the tool ranges', () => {
  const root = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as {
    devDependencies: Record<string, string>
  }
  const vocabulary = JSON.parse(
    readFileSync(resolve(ROOT, 'packages/react-ui/package.json'), 'utf8'),
  ) as { peerDependencies: Record<string, string> }

  it('are the ranges this repository builds and lints with', () => {
    // A new app starts on the tools the vocabulary and the rules are tested
    // against. A bump at the root fails here until it is made in `init.ts`.
    for (const [name, range] of Object.entries({ ...APP_TOOLING, ...TEMPLATE_TOOLING })) {
      expect(range, name).toBe(root.devDependencies[name])
    }
  })

  it('take React at the vocabulary’s peer range', () => {
    expect(REACT_RANGE).toBe(vocabulary.peerDependencies['react'])
    expect(REACT_RANGE).toBe(vocabulary.peerDependencies['react-dom'])
  })
})

describe('where an app may be created', () => {
  it('accepts a directory that does not exist yet, or an empty one', () => {
    expect(refuseDirectory(resolve(scratch, 'new/deeper'), ROOT, registry)).toBeNull()
    const empty = resolve(scratch, 'empty')
    mkdirSync(empty)
    expect(refuseDirectory(empty, ROOT, registry)).toBeNull()
  })

  it('takes a directory with only `.git` as empty, because it is a fresh repository', () => {
    const fresh = resolve(scratch, 'fresh')
    mkdirSync(resolve(fresh, '.git'), { recursive: true })
    expect(refuseDirectory(fresh, ROOT, registry)).toBeNull()
  })

  it('refuses a directory with files in it', () => {
    const used = resolve(scratch, 'used')
    mkdirSync(used)
    writeFileSync(resolve(used, 'README.md'), 'mine\n')
    expect(refuseDirectory(used, ROOT, registry)).toContain('is not empty')
  })

  it('refuses the checkout and anything inside it', () => {
    expect(refuseDirectory(ROOT, ROOT, registry)).not.toBeNull()
    expect(refuseDirectory(resolve(ROOT, 'apps/new-app'), ROOT, registry)).toContain(
      'inside the polymorph checkout',
    )
  })

  it('refuses another copy of polymorph, recognised by its contents', () => {
    const copy = resolve(scratch, 'other-clone')
    mkdirSync(resolve(copy, registry.vendor.base, '..'), { recursive: true })
    writeFileSync(resolve(copy, registry.vendor.base), '')
    expect(refuseDirectory(resolve(copy, 'apps/new-app'), ROOT, registry)).toContain(
      'inside a checkout of polymorph',
    )
  })
})

describe('the command', () => {
  it('lists the plan on a dry run and writes nothing', () => {
    const { code, output } = cli(['init', 'dry', '--dry-run', '--system', 'journal'])
    expect(code).toBe(0)
    expect(output).toContain('journal + umber')
    expect(output).toContain('src/theme/journal.json')
    expect(output).toContain('.mcp.json')
    expect(output).toContain('pnpm install')
    expect(existsSync(resolve(scratch, 'dry'))).toBe(false)
  })

  it('lists the catalogue for a system it does not have, and fails', () => {
    const { code, output } = cli(['init', 'nope', '--system', 'nonesuch'])
    expect(code).toBe(1)
    expect(output).toContain('no system called "nonesuch"')
    for (const system of registry.theme.systems) expect(output).toContain(system.name)
    expect(existsSync(resolve(scratch, 'nope'))).toBe(false)
  })

  it('refuses a non-empty directory and leaves it as it was', () => {
    const { code, output } = cli(['init', 'used'])
    expect(code).toBe(1)
    expect(output).toContain('is not empty')
    expect(readFileSync(resolve(scratch, 'used/README.md'), 'utf8')).toBe('mine\n')
  })

  it('writes the app, emits its first screen, and says what to do next', () => {
    // In process, so the writer is measured here. `init.test.ts` at the
    // package root runs the bin and builds what this writes.
    const { code, output } = cli(['init', 'written', '--no-install'])
    const app = resolve(scratch, 'written')

    expect(code, output).toBe(0)
    expect(output).toContain('emitted    src/screens/Welcome.tsx')
    expect(readFileSync(resolve(app, 'src/screens/Welcome.tsx'), 'utf8')).toContain(
      'export function Welcome',
    )
    expect(output).toContain(`cd written && NODE_AUTH_TOKEN=$(gh auth token) ${INSTALL_COMMAND}`)
    expect(existsSync(resolve(app, 'node_modules'))).toBe(false)
  }, 120_000)

  it('reports an emitter that refuses the spec, instead of writing a screen', () => {
    const refusing = resolve(scratch, 'refusing-emit.mjs')
    writeFileSync(refusing, "console.error('not lawful'); process.exit(1)\n")
    const lines: string[] = []
    const outcome = run(
      {
        root: scratch,
        source: ROOT,
        registry,
        out: (line) => lines.push(line),
        programs: { ...programs, emit: { command: process.execPath, args: [refusing] } },
      },
      ['init', 'refused', '--no-install'],
    )

    expect(outcome.code).toBe(1)
    expect(lines.join('\n')).toContain('the emitter refused src/screens/welcome.json')
    expect(lines.join('\n')).toContain('not lawful')
    expect(existsSync(resolve(scratch, 'refused/src/screens/Welcome.tsx'))).toBe(false)
  })

  it('refuses a template it does not have, and the template for a page with no build', () => {
    const unknown = cli(['init', 'unknown', '--template', 'shop'])
    expect(unknown.code).toBe(1)
    expect(unknown.output).toContain('no template called "shop"')
    const elements = cli(['init', 'page', '--template', 'app', '--framework', 'elements'])
    expect(elements.code).toBe(1)
    expect(elements.output).toContain('a page with no build has no app template')
    expect(elements.output).toContain('`polymorph init page --framework elements`')
    expect(existsSync(resolve(scratch, 'unknown'))).toBe(false)
    expect(existsSync(resolve(scratch, 'page'))).toBe(false)
  })

  it('lists the template’s files on a dry run, in each framework', () => {
    const { code, output } = cli(['init', 'starter', '--template', 'app', '--dry-run'])
    expect(code).toBe(0)
    expect(output).toContain('src/pages/Settings.tsx')
    expect(output).toContain('src/App.test.tsx')
    expect(output).not.toContain('src/screens/welcome.json')
    const vue = cli(['init', 'vue-starter', '--template', 'app', '--framework', 'vue', '--dry-run'])
    expect(vue.code).toBe(0)
    expect(vue.output).toContain('src/pages/Settings.vue')
    expect(vue.output).toContain('src/App.test.ts')
    expect(vue.output).not.toContain('src/screens/welcome.json')
  })

  it('refuses the template in a framework that does not ship a member it uses', () => {
    const absent: Registry = {
      ...registry,
      components: registry.components.map((component) =>
        component.name === 'ModeSwitch'
          ? {
              ...component,
              frameworks: {
                ...component.frameworks,
                svelte: { status: 'absent', reason: 'no Svelte shell yet' },
              },
            }
          : component,
      ),
    }
    expect(() =>
      planInit(absent, { dir: '/x/app', programs, template: 'app', framework: 'svelte' }),
    ).toThrow(
      /the app template uses members @polymorph\/svelte-ui does not ship[\s\S]*ModeSwitch: no Svelte shell yet/,
    )
  })

  it('needs exactly one directory', () => {
    expect(cli(['init']).code).toBe(1)
    expect(cli(['init', 'a', 'b']).code).toBe(1)
  })

  it('refuses to run without the programs it wires the app to', () => {
    const { code, output } = cli(['init', 'orphan', '--dry-run'], { withPrograms: false })
    expect(code).toBe(1)
    expect(output).toContain('MCP server and screen emitter')
  })
})

/**
 * A brief: the app wears a system and a palette of the product's own, proposed from it, in
 * place of a house pairing. The proposal is the tool's (`propose_theme`), so these tests hand
 * the command a stand-in tool that answers with a lawful pair: a house system's axes and
 * palette under the product's name, with a font no house system names.
 */
describe('a brief', () => {
  const pop = registry.theme.systems.find((system) => system.name === 'pop')
  if (pop === undefined) throw new Error('the catalogue has no pop system')
  const document = (file: string) =>
    JSON.parse(readFileSync(resolve(ROOT, file), 'utf8')) as Record<string, unknown>
  const popPalette = registry.theme.palettes.find((entry) => entry.name === pop.defaultPalette)
  if (popPalette === undefined) throw new Error(`the catalogue has no ${pop.defaultPalette}`)

  /** The pair a stand-in proposal answers with, under `name`. */
  const proposed = (name: string): OwnTheme => ({
    system: {
      ...document(pop.file),
      name,
      defaultPalette: name,
      fonts: {
        body: { family: 'Baloo 2' },
        display: { family: 'Baloo 2' },
        mono: { family: 'JetBrains Mono Variable' },
      },
    },
    palette: { ...document(popPalette.file), name },
    unread: [],
  })

  /** A stand-in for the tools: it records each call and answers `propose_theme` with `answer`. */
  function tools(answer: (args: Record<string, unknown>) => ToolAnswer) {
    const calls: { name: string; args: Record<string, unknown> }[] = []
    const caller = (name: string, args: unknown): Promise<ToolAnswer> => {
      calls.push({ name, args: args as Record<string, unknown> })
      return Promise.resolve(answer(args as Record<string, unknown>))
    }
    return { calls, caller }
  }

  /** A lawful proposal under the name the call asks for, with `unmapped` as the words it could not place. */
  const lawful =
    (unmapped: string[] = []) =>
    (args: Record<string, unknown>): ToolAnswer => {
      const pair = proposed(String(args['name']))
      return {
        value: { ...pair, unmapped, unread: [], lawful: true, faults: [], warnings: [] },
        images: [],
        isError: false,
      }
    }

  async function init(
    argv: string[],
    options: { tools?: ReturnType<typeof tools>; prompt?: (question: string) => Promise<string> },
  ) {
    const lines: string[] = []
    const outcome = await main(
      {
        root: scratch,
        source: ROOT,
        registry,
        out: (line) => lines.push(line),
        programs,
        ...(options.tools === undefined ? {} : { tools: options.tools.caller }),
        ...(options.prompt === undefined ? {} : { prompt: options.prompt }),
      },
      argv,
    )
    return { code: outcome.code, output: lines.join('\n') }
  }

  it('writes the proposed pair under the product’s name, with its fonts and its lint values', () => {
    const own = proposed('sunny-class')
    const plan = planInit(registry, { dir: '/x/sunny', programs, own })
    expect(plan.system.name).toBe('sunny-class')
    expect(plan.palette).toBe('sunny-class')
    expect(plan.steps.filter((step) => step.kind === 'copy')).toEqual([])
    const written = (path: string) => {
      const step = plan.steps.find((entry) => entry.path === path)
      if (step?.kind !== 'write') throw new Error(`the plan writes no ${path}`)
      return step.contents
    }
    expect(JSON.parse(written('src/theme/sunny-class.system.json'))).toEqual(own.system)
    expect(JSON.parse(written('src/theme/sunny-class.palette.json'))).toEqual(own.palette)
    expect(written('vite.config.ts')).toContain("systems: ['src/theme/sunny-class.system.json']")
    expect(written('vite.config.ts')).toContain("palettes: ['src/theme/sunny-class.palette.json']")

    // A font a house system names installs at the registry's range; one no house system names
    // installs at its latest release.
    const { dependencies } = manifestOf(plan)
    expect(dependencies['@fontsource/baloo-2']).toBe('latest')
    expect(dependencies['@fontsource-variable/jetbrains-mono']).toBe(
      registry.packages['@fontsource-variable/jetbrains-mono'],
    )

    const admitted = admitTheme({ system: own.system, palette: own.palette })
    if (!admitted.lawful) throw new Error('the stand-in pair is not lawful')
    expect(written('polymorph.eslint.mjs')).toBe(
      installedEslintFragment(tokenValuesIn(admitted.css), { framework: 'react' }),
    )
  })

  it('refuses a pair the theme laws refuse, before anything is planned', () => {
    const own = proposed('broken')
    expect(() =>
      planInit(registry, {
        dir: '/x/broken',
        programs,
        own: { ...own, palette: { ...own.palette, chromaBudget: 'loud' } },
      }),
    ).toThrow(/the theme laws refuse the theme proposed from the brief/)
  })

  it('names the theme in kebab-case, as the laws take a name', () => {
    expect(themeName('Sunny Class!')).toBe('sunny-class')
    expect(themeName('3 Little Pigs')).toBe('little-pigs')
    expect(themeName('???')).toBe('app')
  })

  it('asks the tool for the pair, writes it, and says which words it could not place', async () => {
    const stand = tools(lawful(['stickers']))
    const { code, output } = await init(
      ['init', 'sunny', '--brief', 'sunny yellow and hot pink, Baloo 2, stickers', '--no-install'],
      { tools: stand },
    )
    expect(code, output).toBe(0)
    expect(stand.calls).toEqual([
      {
        name: 'propose_theme',
        args: { intent: 'sunny yellow and hot pink, Baloo 2, stickers', name: 'sunny' },
      },
    ])
    const app = resolve(scratch, 'sunny')
    expect(JSON.parse(readFileSync(resolve(app, 'src/theme/sunny.system.json'), 'utf8'))).toEqual(
      proposed('sunny').system,
    )
    expect(output).toContain('the product’s own, from its brief')
    expect(output).toContain('not read   stickers')
    expect(flat(output)).toContain('src/theme/sunny.system.json and src/theme/sunny.palette.json')
    expect(flat(output)).toContain('theme validate src/theme/sunny.system.json')
  }, 120_000)

  it('takes the product’s name and the house system to start from', async () => {
    const stand = tools(lawful())
    const { code, output } = await init(
      [
        'init',
        'named',
        '--brief',
        'calm',
        '--name',
        'Acme Tools',
        '--system',
        'journal',
        '--dry-run',
      ],
      { tools: stand },
    )
    expect(code, output).toBe(0)
    expect(stand.calls[0]?.args).toEqual({
      intent: 'calm',
      name: 'acme-tools',
      basedOn: { system: 'journal' },
    })
    expect(output).toContain('src/theme/acme-tools.system.json')
    expect(existsSync(resolve(scratch, 'named'))).toBe(false)
  })

  it('asks for the brief on a terminal, and wears a house pairing when it is left empty', async () => {
    const asked: string[] = []
    const typed = (answer: string) => (question: string) => {
      asked.push(question)
      return Promise.resolve(answer)
    }
    const stand = tools(lawful())
    const given = await init(['init', 'asked', '--dry-run'], {
      tools: stand,
      prompt: typed('warm'),
    })
    expect(given.code, given.output).toBe(0)
    expect(asked).toEqual([BRIEF_QUESTION])
    expect(stand.calls[0]?.args).toEqual({ intent: 'warm', name: 'asked' })

    const empty = await init(['init', 'empty', '--dry-run'], { tools: stand, prompt: typed('  ') })
    expect(empty.code, empty.output).toBe(0)
    expect(empty.output).toContain('plain + neutral')
    expect(stand.calls).toHaveLength(1)

    // A house system named on the command line is a choice already made, so nothing is asked.
    await init(['init', 'chosen', '--system', 'journal', '--dry-run'], { prompt: typed('warm') })
    expect(asked).toHaveLength(2)
  })

  it('wears a house pairing when nothing gives a brief, and says how to write the product’s own', async () => {
    const { code, output } = await init(['init', 'housed', '--no-install'], {})
    expect(code, output).toBe(0)
    expect(output).toContain('a house pairing')
    expect(flat(output)).toContain('every product that wears it looks the same')
    expect(flat(output)).toContain(
      `${resolve(ROOT, 'packages/cli/bin/polymorph.js')} theme propose "<brief>" --name <product> --save --dir src/theme`,
    )
  }, 120_000)

  it('reports a proposal the laws refuse, and writes nothing', async () => {
    const stand = tools(() => ({
      value: { lawful: false, faults: ['contrast: text.primary on bg.app reached Lc 40'] },
      images: [],
      isError: false,
    }))
    const { code, output } = await init(['init', 'refused-brief', '--brief', 'grey on grey'], {
      tools: stand,
    })
    expect(code).toBe(1)
    expect(output).toContain('the theme laws refuse the theme proposed from the brief')
    expect(output).toContain('contrast: text.primary on bg.app reached Lc 40')
    expect(existsSync(resolve(scratch, 'refused-brief'))).toBe(false)
  })

  it('refuses a name with no brief, and a brief where no own theme is kept', async () => {
    const named = await init(['init', 'nameless', '--name', 'Acme'], {})
    expect(named.code).toBe(1)
    expect(named.output).toContain('--name names the system and palette a brief proposes')
    const page = await init(['init', 'page', '--framework', 'elements', '--brief', 'calm'], {})
    expect(page.code).toBe(1)
    expect(page.output).toContain('a page with no build wears a house system')
    const native = await init(['init', 'phone', '--platform', 'ios', '--brief', 'calm'], {})
    expect(native.code).toBe(1)
    expect(native.output).toContain('--brief is for a web app')
    for (const dir of ['nameless', 'page', 'phone']) {
      expect(existsSync(resolve(scratch, dir)), dir).toBe(false)
    }
    // The synchronous front has no tools to propose with.
    expect(cli(['init', 'sync', '--brief', 'calm']).output).toContain('runs through `main`')
  })
})

/**
 * The install step, against stand-in programs. A real `pnpm install` would
 * reach GitHub Packages, and a real `gh` would hand over this machine's token.
 * Each test puts a directory of shell scripts on `PATH` instead, so it decides
 * which programs exist and what they answer.
 */
describe('the install', () => {
  /** A `PATH` holding only the named stand-ins. */
  function programsOnPath(scripts: Record<string, string>): string {
    const bin = mkdtempSync(resolve(scratch, 'bin-'))
    for (const [name, body] of Object.entries(scripts)) {
      writeFileSync(resolve(bin, name), `#!/bin/sh\n${body}\n`)
      chmodSync(resolve(bin, name), 0o755)
    }
    return bin
  }

  function emptyApp(): string {
    const app = mkdtempSync(resolve(scratch, 'app-'))
    writeFileSync(resolve(app, '.npmrc'), '//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}\n')
    return app
  }

  /**
   * A pnpm that records the token and the arguments it was given, in the
   * directory it ran in.
   */
  const recordingPnpm =
    'printf %s "$NODE_AUTH_TOKEN" > "$PWD/seen-token"; printf %s "$*" > "$PWD/seen-args"'

  /** A pnpm that prints what the real one prints for a failed fetch, on stdout, and fails. */
  const failingPnpm = (message: string) => `printf '%s\\n' '${message}'; exit 1`

  /** What pnpm prints when the registry has no such package, or no release in the range. */
  const NOT_FOUND =
    '[ERR_PNPM_FETCH_404] GET https://npm.pkg.github.com/@metamorph-labs%2Fpolymorph-engine: Not Found - 404'
  const NO_MATCHING_VERSION =
    '[ERR_PNPM_NO_MATCHING_VERSION] No matching version found for @metamorph-labs/polymorph-react@^1.0.0'

  function installWith(scripts: Record<string, string>, env: NodeJS.ProcessEnv = {}) {
    const app = emptyApp()
    const lines: string[] = []
    const outcome = installApp(app, { ...env, PATH: programsOnPath(scripts) }, (line) =>
      lines.push(line),
    )
    return { app, outcome, output: lines.join('\n') }
  }

  it('asks the GitHub CLI for a token, and gives it to pnpm in the environment only', () => {
    const { app, outcome } = installWith({ gh: 'echo gh-issued-token', pnpm: recordingPnpm })

    expect(outcome).toBe('installed')
    expect(readFileSync(resolve(app, 'seen-token'), 'utf8')).toBe('gh-issued-token')
    expect(readFileSync(resolve(app, '.npmrc'), 'utf8')).not.toContain('gh-issued-token')
    // The install spawns the stub programs, which a loaded machine starts slowly.
  }, 30_000)

  it('says when it used the GitHub CLI’s token, and recommends a read-only one', () => {
    const { output } = installWith({ gh: 'echo gh-issued-token', pnpm: recordingPnpm })
    const notes = output.split('\n').filter((line) => line.includes('gh auth token'))
    expect(notes).toHaveLength(1)
    expect(notes[0]).toContain('NODE_AUTH_TOKEN is unset')
    expect(notes[0]).toContain('only read:packages')
    expect(output).not.toContain('gh-issued-token')
  }, 30_000)

  it('prefers NODE_AUTH_TOKEN, without asking the GitHub CLI or saying anything about it', () => {
    const { app, outcome, output } = installWith(
      { gh: 'exit 1', pnpm: recordingPnpm },
      { NODE_AUTH_TOKEN: 'from-env' },
    )

    expect(outcome).toBe('installed')
    expect(readFileSync(resolve(app, 'seen-token'), 'utf8')).toBe('from-env')
    expect(output).not.toContain('gh auth token')
  })

  it('installs the app on its own, outside any pnpm workspace above it', () => {
    const { app } = installWith({ pnpm: recordingPnpm }, { NODE_AUTH_TOKEN: 'from-env' })
    expect(readFileSync(resolve(app, 'seen-args'), 'utf8')).toBe('install --ignore-workspace')
    expect(INSTALL_COMMAND).toBe('pnpm install --ignore-workspace')
  })

  it('replays what pnpm printed, with the token masked', () => {
    const { output } = installWith(
      { pnpm: 'echo "resolved with $NODE_AUTH_TOKEN"; echo "warned" >&2' },
      { NODE_AUTH_TOKEN: 'secret-token' },
    )
    expect(output).toContain('resolved with [token]')
    expect(output).toContain('warned')
    expect(output).not.toContain('secret-token')
  })

  it('tells a release that is not published from a token the registry refused', () => {
    const token = { NODE_AUTH_TOKEN: 'from-env' }
    expect(installWith({ pnpm: failingPnpm(NOT_FOUND) }, token).outcome).toBe('unpublished')
    expect(installWith({ pnpm: failingPnpm(NO_MATCHING_VERSION) }, token).outcome).toBe(
      'unpublished',
    )
    // npm's codes, on stderr, mean the same.
    expect(
      installWith(
        { pnpm: "echo 'npm error code ETARGET @metamorph-labs/polymorph-rules' >&2; exit 1" },
        token,
      ).outcome,
    ).toBe('unpublished')

    for (const refused of [
      '[ERR_PNPM_FETCH_401] GET https://npm.pkg.github.com/@metamorph-labs%2Fpolymorph-engine: Unauthorized - 401',
      '[ERR_PNPM_FETCH_403] GET https://npm.pkg.github.com/@metamorph-labs%2Fpolymorph-engine: Forbidden - 403',
    ]) {
      expect(installWith({ pnpm: failingPnpm(refused) }, token).outcome, refused).toBe(
        'unauthorized',
      )
    }
  })

  it('does not call a missing release of someone else’s package unpublished', () => {
    // A font range with no release is not a polymorph release to wait for.
    const font =
      '[ERR_PNPM_NO_MATCHING_VERSION] No matching version found for @fontsource-variable/geist@^99.0.0'
    expect(installWith({ pnpm: failingPnpm(font) }, { NODE_AUTH_TOKEN: 'x' }).outcome).toBe(
      'failed',
    )
  })

  it('has no token when the GitHub CLI is absent or logged out', () => {
    expect(installApp(emptyApp(), { PATH: programsOnPath({}) })).toBe('no-token')
    expect(installApp(emptyApp(), { PATH: programsOnPath({ gh: 'exit 1' }) })).toBe('no-token')
  })

  it('installs from npmjs.com with no token, with npm when npm ran the command', () => {
    const app = emptyApp()
    const lines: string[] = []
    const recordingNpm =
      'printf %s "${NODE_AUTH_TOKEN:-none}" > "$PWD/seen-token"; printf %s "$*" > "$PWD/seen-args"'
    const outcome = installApp(
      app,
      { PATH: programsOnPath({ gh: 'echo should-not-be-asked', npm: recordingNpm }) },
      (line) => lines.push(line),
      { packageRegistry: 'npmjs', manager: 'npm' },
    )
    expect(outcome).toBe('installed')
    expect(readFileSync(resolve(app, 'seen-args'), 'utf8')).toBe('install')
    expect(readFileSync(resolve(app, 'seen-token'), 'utf8')).toBe('none')
    expect(lines.join('\n')).toContain('npm install')
    expect(lines.join('\n')).not.toContain('gh auth token')
  }, 30_000)

  it('tells a missing pnpm from a failed install', () => {
    const token = { NODE_AUTH_TOKEN: 'from-env' }
    expect(installApp(emptyApp(), { ...token, PATH: programsOnPath({}) })).toBe(
      'no-package-manager',
    )
    expect(installApp(emptyApp(), { ...token, PATH: programsOnPath({ pnpm: 'exit 1' }) })).toBe(
      'failed',
    )
  })

  /**
   * `polymorph init <dir>` with the given stand-ins on `PATH` and the given
   * token. The command reads the process's own environment, so it is swapped
   * for the length of the call and put back.
   */
  function initWith(dir: string, scripts: Record<string, string>, token?: string) {
    const saved = {
      PATH: process.env['PATH'],
      NODE_AUTH_TOKEN: process.env['NODE_AUTH_TOKEN'],
      npm_config_user_agent: process.env['npm_config_user_agent'],
    }
    process.env['PATH'] = programsOnPath(scripts)
    // No package manager ran this, so the checkout's own, pnpm, installs the app.
    delete process.env['npm_config_user_agent']
    if (token === undefined) delete process.env['NODE_AUTH_TOKEN']
    else process.env['NODE_AUTH_TOKEN'] = token
    try {
      return cli(['init', dir])
    } finally {
      for (const [name, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[name]
        else process.env[name] = value
      }
    }
  }

  it('writes the app, then prints the token hint and fails when there is no token', () => {
    const { code, output } = initWith('tokenless', {})
    expect(code).toBe(1)
    expect(output).toContain('there is no token')
    expect(output).toContain('gh auth refresh -s read:packages')
    expect(output).toContain(`cd tokenless && NODE_AUTH_TOKEN=$(gh auth token) ${INSTALL_COMMAND}`)
    expect(existsSync(resolve(scratch, 'tokenless/src/App.tsx'))).toBe(true)
  }, 120_000)

  it('writes the app, then names the packages that are not published yet and the release steps', () => {
    const { code, output } = initWith('unreleased', { pnpm: failingPnpm(NOT_FOUND) }, 'from-env')
    expect(code).toBe(1)
    // pnpm's own report, then what it means.
    expect(output).toContain(NOT_FOUND)
    expect(output).toContain('not published at those versions yet')
    for (const pkg of [
      '@polymorph/engine',
      '@polymorph/react',
      '@polymorph/react-ui',
      '@polymorph/rules',
    ]) {
      expect(output).toContain(`  ${PUBLISHED_NAMES[pkg]}@${registry.packages[pkg]}\n`)
    }
    expect(output).toContain('CONTRIBUTING.md')
    expect(output).toContain('pnpm publish:packages')
    expect(output).not.toContain('gh auth refresh')
    expect(existsSync(resolve(scratch, 'unreleased/src/App.tsx'))).toBe(true)
  }, 120_000)

  it('writes the app, then prints the token hint when the registry refuses the token', () => {
    const refused =
      '[ERR_PNPM_FETCH_401] GET https://npm.pkg.github.com/@metamorph-labs%2Fpolymorph-engine: Unauthorized - 401'
    const { code, output } = initWith('refused-token', { pnpm: failingPnpm(refused) }, 'from-env')
    expect(code).toBe(1)
    expect(output).toContain('the registry refused the token')
    expect(output).toContain('gh auth refresh -s read:packages')
    expect(output).not.toContain('not published')
    expect(existsSync(resolve(scratch, 'refused-token/src/App.tsx'))).toBe(true)
  }, 120_000)
})

describe('a project a server renders', () => {
  /** A project directory in the scratch directory, with the files given. */
  function project(files: Record<string, string>): string {
    const dir = mkdtempSync(resolve(scratch, 'host-'))
    for (const [path, text] of Object.entries(files)) writeFileSync(resolve(dir, path), text)
    return dir
  }
  const manifest = (dependencies: Record<string, string>) => JSON.stringify({ dependencies })

  it('is found by its dependency or its config, from a directory inside it that is not there yet', () => {
    const astro = project({
      'package.json': manifest({ astro: '5', '@astrojs/vue': '5', '@astrojs/react': '4' }),
    })
    expect(serverHost(resolve(astro, 'site/pages'))).toEqual({
      name: 'Astro',
      root: astro,
      frameworks: ['react', 'vue'],
    })
    expect(serverHost(project({ 'astro.config.mjs': 'export default {}\n' }))).toMatchObject({
      name: 'Astro',
      frameworks: [],
    })
    expect(serverHost(project({ 'next.config.ts': '' }))?.frameworks).toEqual(['react'])
    expect(serverHost(project({ 'package.json': manifest({ nuxt: '4' }) }))?.name).toBe('Nuxt')
    expect(
      serverHost(project({ 'package.json': manifest({ '@solidjs/start': '1' }) }))?.frameworks,
    ).toEqual(['solid'])
    expect(serverHost(project({ 'package.json': manifest({ '@angular/ssr': '20' }) }))?.name).toBe(
      'Angular SSR',
    )
    expect(serverHost(project({ 'package.json': manifest({ '@sveltejs/kit': '2' }) }))?.name).toBe(
      'SvelteKit',
    )
  })

  it('is not found in a project with no such host, nor past the repository it is in', () => {
    expect(serverHost(project({ 'package.json': manifest({ vite: '7' }) }))).toBeNull()
    const outer = project({ 'package.json': manifest({ astro: '5' }) })
    mkdirSync(resolve(outer, 'repository/.git'), { recursive: true })
    expect(serverHost(resolve(outer, 'repository/site'))).toBeNull()
    expect(serverHost(resolve(outer, 'site'))?.name).toBe('Astro')
  })

  it('gives a new app the framework the host renders, when none is named', () => {
    const astro = project({ 'package.json': manifest({ astro: '5', '@astrojs/vue': '5' }) })
    const lines: string[] = []
    const outcome = run(
      { root: astro, source: ROOT, registry, out: (line) => lines.push(line), programs },
      ['init', 'site', '--dry-run'],
    )
    expect(outcome.code, lines.join('\n')).toBe(0)
    const output = lines.join('\n')
    expect(output).toContain('(Vue')
    expect(output).toContain('Astro, which renders vue on the server: vue members')
    expect(output).toContain('    src/main.ts')
  })

  it('names the members that render there when the framework named is not one the host renders', () => {
    const next = project({ 'package.json': manifest({ next: '16' }) })
    const lines: string[] = []
    run({ root: next, source: ROOT, registry, out: (line) => lines.push(line), programs }, [
      'init',
      'site',
      '--framework',
      'vue',
      '--dry-run',
    ])
    expect(lines.join('\n')).toContain(
      'Next.js, which renders react on the server: use the members it renders on the server, `@polymorph/react-ui`',
    )
  })
})
