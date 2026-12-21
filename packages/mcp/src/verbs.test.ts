import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { LIVE_TOOLS, main, VERBS, type Cli, type ToolCaller } from '@polymorph/cli'
import { loadRegistry, type Registry } from '@polymorph/registry'
import { afterAll, beforeAll, describe, expect, expectTypeOf, it } from 'vitest'

// The run-time core by path: this package does not depend on it, and its card is held to it here.
import { runtimeCard } from '../../screen/src/card'
import { toolCaller } from './oneshot'
import {
  createServer,
  encoded,
  LIVE_TOOL_NAMES,
  LIVE_TOOLS as LIVE_TOOL_TABLE,
  TOOL_NAMES,
  TOOLS,
  WRITE_TOOL_NAMES,
} from './server'
import type {
  CheckProjectAnswer,
  ComponentAnswer,
  ComponentsAnswer,
  EmitScreenAnswer,
  FixAnswer,
  FixFileAnswer,
  NewProjectAnswer,
  OpenInStudioAnswer,
  ProposeAnswer,
  RenderScreenAnswer,
  SaveThemeAnswer,
  ValidateAnswer,
} from './tools'

/**
 * The CLI's verbs, run with the real tools.
 *
 * Every verb that asks a tool goes through `main` with the caller an entry
 * point supplies (`toolCaller`), in a scratch project outside the workspace.
 * The checks are the promises the verbs make: `--json` prints exactly the
 * tool's answer; the plain reading of `validate` has one line for each
 * violation; the exit code says whether the answer was clean; `emit` writes
 * the bytes `emit_screen` writes. `polymorph mcp` is spoken to over stdio by a
 * client written by hand, as the bin runs it.
 *
 * The first block is the law between the two lists: every tool the server
 * registers is the job of a verb, and every tool a verb names is registered.
 * It is here because this package depends on the CLI and the CLI may not
 * depend on this one.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const BIN = resolve(ROOT, 'packages/cli/bin/polymorph.js')
const SCREEN_BUILDER = resolve(ROOT, 'apps/docs/screen.build.mjs')

let registry: Registry

const temporaries: string[] = []
afterAll(() => {
  for (const path of temporaries) rmSync(path, { recursive: true, force: true })
})

/** A repository for the verbs to work in: a manifest that depends on the React vocabulary, and `files`. */
function project(files: Record<string, string> = {}): string {
  const root = mkdtempSync(resolve(tmpdir(), 'polymorph-verbs-'))
  temporaries.push(root)
  const all = {
    'package.json': JSON.stringify({
      name: 'scratch',
      private: true,
      dependencies: { '@polymorph/react-ui': '^1.0.0' },
    }),
    ...files,
  }
  for (const [path, text] of Object.entries(all)) {
    mkdirSync(dirname(resolve(root, path)), { recursive: true })
    writeFileSync(resolve(root, path), text)
  }
  return root
}

/** The caller an entry point builds for a project. */
const callerFor = (root: string): ToolCaller =>
  toolCaller({ registry, root: ROOT, project: root, screenBuilder: SCREEN_BUILDER })

/** A run of the CLI in `root`, with the real caller, stdout and stderr kept apart. */
async function polymorph(root: string, argv: string[], extra: Partial<Cli> = {}) {
  const out: string[] = []
  const err: string[] = []
  const { code } = await main(
    {
      root,
      source: ROOT,
      registry,
      out: (line) => out.push(line),
      err: (line) => err.push(line),
      tools: callerFor(root),
      ...extra,
    },
    argv,
  )
  return { code, out: out.join('\n'), err: err.join('\n') }
}

/** What the tool answers for the same call, made directly. */
async function asked(root: string, name: string, args: Record<string, unknown>) {
  const answer = await callerFor(root)(name, args)
  expect(answer.isError, `${name}: ${String(answer.value)}`).toBe(false)
  return answer.value
}

const RAW_BUTTON =
  'export function App() {\n  return (\n    <div>\n      <button>Save</button>\n' +
  '      <div style={{ padding: 12 }} />\n    </div>\n  )\n}\n'

const LAWFUL =
  'import { Button } from \'@polymorph/react-ui\'\n\nexport const A = () => <Button label="Go" />\n'

/** A zone whose `style` animates with a literal duration: lawful, with a warning. */
const ZONE_MOTION =
  "import { Bespoke } from '@polymorph/react-ui'\n\n" +
  'export const A = () => (\n  <Bespoke reason="launch sweep">\n' +
  "    <div style={{ transitionDuration: '300ms' }} />\n  </Bespoke>\n)\n"

const SPEC = {
  spec: 'polymorph-screen/1',
  name: 'Inbox',
  purpose: 'A title and an action.',
  inputs: [
    { name: 'title', type: 'string' },
    { name: 'onNew', type: '() => void' },
  ],
  root: {
    component: 'Stack',
    props: { gap: 4, p: 4 },
    children: [
      { component: 'Text', children: [{ $: 'title' }] },
      { component: 'Button', props: { label: 'New ticket', onClick: { $: 'onNew' } } },
    ],
  },
}

const UNLAWFUL_SPEC = { ...SPEC, name: 'Broken', root: { component: 'Modal', props: {} } }

beforeAll(() => {
  registry = loadRegistry(ROOT)
}, 120_000)

/** What the CLI's reading of a member reads of it (`componentLines`). */
interface MemberFields {
  name: string
  purpose: string
  props: { name: string; type: string }[]
  frameworks: Partial<Record<string, { status: string; reason?: string }>>
  dependencies: { components: string[]; packages: string[] }
  anatomy: string | null
  find?: { part: string; role: string; when: string | null; query: string }[]
}

/* -------------------------------------------------------------------------- */
/* The two lists                                                              */
/* -------------------------------------------------------------------------- */

describe('every tool is a verb, and every verb names a tool that exists', () => {
  it('registers from one table: the names the server lists, and the writes it declares', () => {
    expect(TOOLS.map((entry) => entry.name)).toEqual([...TOOL_NAMES])
    expect(TOOLS.filter((entry) => entry.writes).map((entry) => entry.name)).toEqual([
      ...WRITE_TOOL_NAMES,
    ])
  })

  it('gives each tool a verb that does its job', () => {
    const named = new Set(VERBS.flatMap((verb) => verb.tools))
    const missing = TOOL_NAMES.filter((tool) => !named.has(tool))
    expect(missing, 'a tool with no verb: add one to `VERBS` in packages/cli/src/verbs.ts').toEqual(
      [],
    )
  })

  it('names the live tools as the server does, and gives none of them a verb', () => {
    // A live tool holds a connection to Studio between calls; a verb runs once and ends.
    expect(LIVE_TOOL_TABLE.map((entry) => entry.name)).toEqual([...LIVE_TOOL_NAMES])
    expect(LIVE_TOOL_TABLE.filter((entry) => entry.writes)).toEqual([])
    expect([...LIVE_TOOLS]).toEqual([...LIVE_TOOL_NAMES])
    const live: readonly string[] = LIVE_TOOL_NAMES
    expect(VERBS.flatMap((verb) => verb.tools).filter((tool) => live.includes(tool))).toEqual([])
  })

  it('names only tools the server registers', () => {
    const tools: readonly string[] = TOOL_NAMES
    for (const verb of VERBS) {
      for (const tool of verb.tools) expect(tools, `${verb.name} names ${tool}`).toContain(tool)
    }
  })

  it('reads each answer as the tool declares it', () => {
    // The CLI types what its readings read, because it may not import these.
    // Each answer must fit the reading, so a field a reading relies on cannot
    // be renamed in the tool alone.
    expectTypeOf<ValidateAnswer>().toMatchTypeOf<{
      ok: boolean
      fatal: string | null
      violations?: { rule: string; line: number; column: number; message: string }[]
      faults?: { path: string; message: string }[]
    }>()
    expectTypeOf<FixAnswer>().toMatchTypeOf<{ changed: boolean; code: string; fixed: object }>()
    expectTypeOf<FixFileAnswer>().toMatchTypeOf<{ changed: boolean; notes: string[] }>()
    expectTypeOf<EmitScreenAnswer>().toMatchTypeOf<{ ok: boolean; faults: object[] }>()
    expectTypeOf<RenderScreenAnswer>().toMatchTypeOf<{ ok: boolean; fatal: string | null }>()
    expectTypeOf<ProposeAnswer>().toMatchTypeOf<{
      lawful: boolean
      unmapped: string[]
      unread: { word: string; why: string }[]
    }>()
    expectTypeOf<SaveThemeAnswer>().toMatchTypeOf<{ saved: boolean; written: string[] }>()
    expectTypeOf<CheckProjectAnswer>().toMatchTypeOf<{
      ok: boolean
      folder: string
      previous: string | null
      holds: Record<
        'screens' | 'blocks' | 'systems' | 'palettes' | 'assets' | 'frames' | 'threads',
        number
      > | null
      faults: { file: string; path: string; message: string }[]
      warnings: { file: string; path: string; message: string }[]
      ids: { file: string; kept: number; new: number; paths: string[] }[]
      notes: string[]
    }>()
    expectTypeOf<NewProjectAnswer>().toMatchTypeOf<{
      created: boolean
      folder: string
      system: string
      palette: string
      written: string[]
      kept: string[]
      faults: { file: string; path: string; message: string }[]
      next: string
    }>()
    expectTypeOf<OpenInStudioAnswer>().toMatchTypeOf<{
      url: string
      system: string
      palette: string
      size: number
      limit: number
      notes: string[]
      next: string
    }>()
    expectTypeOf<ValidateAnswer>().toMatchTypeOf<{
      violations?: { climb: { rung: number; name: string }[] }[]
    }>()
    expectTypeOf<ComponentAnswer>().toMatchTypeOf<{
      component: MemberFields
      types: { name: string }[]
    }>()
    expectTypeOf<ComponentsAnswer>().toMatchTypeOf<{
      components: MemberFields[]
      types: { name: string }[]
      unknown?: string[]
    }>()
  })
})

/* -------------------------------------------------------------------------- */
/* The caller and the server answer alike                                     */
/* -------------------------------------------------------------------------- */

describe('the one-shot caller answers as the server does', () => {
  let client: Client
  let readOnly: Client
  const root = project()

  async function connect(withProject: boolean): Promise<Client> {
    const [near, far] = InMemoryTransport.createLinkedPair()
    const server = createServer({
      registry,
      root: ROOT,
      ...(withProject ? { project: root } : {}),
      screenBuilder: SCREEN_BUILDER,
    })
    const connected = new Client({ name: 'parity', version: '0' })
    await Promise.all([server.connect(far), connected.connect(near)])
    return connected
  }

  beforeAll(async () => {
    client = await connect(true)
    readOnly = await connect(false)
  })
  afterAll(async () => {
    await client.close()
    await readOnly.close()
  })

  const calls: [string, Record<string, unknown>][] = [
    ['get_system_card', { framework: 'vue' }],
    ['get_system_card', { runtime: true, members: ['Stack', 'Card'], addresses: 'refused' }],
    ['get_system_card', { runtime: true, framework: 'vue' }],
    ['search_components', { query: 'dialog', limit: 3 }],
    ['get_component', { name: 'Modal' }],
    ['validate', { code: RAW_BUTTON, filename: 'src/App.tsx' }],
    ['validate', { spec: UNLAWFUL_SPEC }],
    ['search_components', { limit: 'ten' }],
    ['get_install_plan', { items: [] }],
    ['no_such_tool', {}],
  ]

  it('gives the same text, error flag and content for the same call', async () => {
    const call = callerFor(root)
    for (const [name, args] of calls) {
      const overProtocol = await client.callTool({ name, arguments: args })
      expect(encoded(await call(name, args)), name).toEqual({
        ...(overProtocol.isError === true ? { isError: true } : {}),
        content: overProtocol.content,
      })
    }
  })

  it('has no write tool without a project, as a read-only server has none', async () => {
    const call = toolCaller({ registry, root: ROOT })
    for (const name of WRITE_TOOL_NAMES) {
      const overProtocol = await readOnly.callTool({ name, arguments: {} })
      const answer = await call(name, {})
      expect(answer.isError, name).toBe(true)
      expect(encoded(answer), name).toEqual({ isError: true, content: overProtocol.content })
    }
  })
})

/* -------------------------------------------------------------------------- */
/* Each verb, with the real tools                                             */
/* -------------------------------------------------------------------------- */

describe('`--json` prints exactly the tool’s answer', () => {
  const root = project({ 'src/App.tsx': RAW_BUTTON, 'screens/inbox.json': JSON.stringify(SPEC) })

  const cases: [string[], string, Record<string, unknown>][] = [
    [['card', '--framework', 'svelte'], 'get_system_card', { framework: 'svelte' }],
    [
      ['card', '--runtime', '--members', 'Stack,Card', '--addresses', 'refused'],
      'get_system_card',
      { runtime: true, members: ['Stack', 'Card'], addresses: 'refused' },
    ],
    [
      ['search', 'date', 'picker', '--limit', '2'],
      'search_components',
      { query: 'date picker', limit: 2 },
    ],
    [['component', 'Button', '--source'], 'get_component', { name: 'Button', source: true }],
    [
      ['component', 'Button', 'Dialog', '--framework', 'vue'],
      'get_component',
      { names: ['Button', 'Dialog'], framework: 'vue' },
    ],
    [['component', 'Button', '--full'], 'get_component', { name: 'Button', full: true }],
    [['axes', '--values'], 'get_theme_axes', { tokenValues: true }],
    [['plan', 'button', 'theme:pastel'], 'get_install_plan', { items: ['button', 'theme:pastel'] }],
    [['validate', 'src/App.tsx'], 'validate', { code: RAW_BUTTON, filename: 'src/App.tsx' }],
    [['validate', 'screens/inbox.json'], 'validate', { spec: JSON.stringify(SPEC) }],
    [['fix', 'src/App.tsx', '--dry-run'], 'fix', { code: RAW_BUTTON, filename: 'src/App.tsx' }],
    [['theme', 'propose', 'calm', 'editorial'], 'propose_theme', { intent: 'calm editorial' }],
    [
      ['theme', 'propose', 'calm', '--name', 'Classmates'],
      'propose_theme',
      { intent: 'calm', name: 'Classmates' },
    ],
    [['theme', 'link', 'journal'], 'open_in_studio', { system: 'journal' }],
  ]

  it('for each verb that reads', async () => {
    for (const [argv, tool, args] of cases) {
      const { out } = await polymorph(root, [...argv, '--json'])
      expect(JSON.parse(out), argv.join(' ')).toEqual(await asked(root, tool, args))
    }
  }, 120_000)

  it('prints the fields of each data type a prop names under the props', async () => {
    const { code, out } = await polymorph(root, ['component', 'PromptInput'])
    expect(code).toBe(0)
    expect(out).toContain('\n## Types\n')
    expect(out).toContain('\n### PromptTrigger\n\n')
    expect(out).toMatch(/\n- `char`: `string` — /)
    // A member whose props name no data type has no such section.
    expect((await polymorph(root, ['component', 'Separator'])).out).not.toContain('## Types')
  })

  it('prints the query that finds each part in a test, from the behaviour contract', async () => {
    const { code, out } = await polymorph(root, ['component', 'Dialog'])
    expect(code).toBe(0)
    expect(out).toContain('\n## Find it in a test\n')
    expect(out).toContain(
      "\n- `getByRole('dialog', { name: title })` finds its panel in the “open md” state.\n",
    )
  })

  it('prints several members, and the data types they name once', async () => {
    const { code, out } = await polymorph(root, ['component', 'PromptInput', 'Button'])
    expect(code).toBe(0)
    expect(out).toContain('# PromptInput\n')
    expect(out).toContain('\n# Button\n')
    expect(out.match(/\n### PromptTrigger\n/g)).toHaveLength(1)
    // The project depends on the React vocabulary, so the reading is React's.
    expect(out).toContain('\n- react: ')
    expect(out).not.toContain('\n- vue: ')
  })

  it('says a search matched nothing, and prints the nearest names', async () => {
    const { code, out } = await polymorph(root, ['search', 'Datpicker'])
    expect(code).toBe(0)
    expect(out).toMatch(/^No member matches "Datpicker"\. The nearest names:\n\nDatePicker /)
    expect(out).toContain('matched nearest name')
  })

  it('for a refusal, as `{ "error" }`, with exit code 1', async () => {
    const { code, out } = await polymorph(root, ['component', 'Modal', '--json'])
    expect(code).toBe(1)
    expect(JSON.parse(out)).toEqual({ error: expect.stringContaining('did you mean') as string })
  })
})

/**
 * What an agent reads over the protocol, beside what a person reads from the
 * CLI. Both are the same answer: the server's is JSON, and the CLI's is its
 * plain reading. JSON adds its field names and quotes, and `validate`'s adds
 * each fix's replacement text and the ladder's summaries, which the reading
 * leaves out. More than that is an answer carrying what its reader does not
 * use: another framework's files, a path of this repository, a rung described
 * once per report.
 */
describe('an answer over the protocol costs about what its reading costs', () => {
  const root = project({ 'src/App.tsx': RAW_BUTTON })

  /** The text the server answers with, beside the text the verb prints. */
  async function both(argv: string[], name: string, args: Record<string, unknown>) {
    const text = encoded(await callerFor(root)(name, args)).content[0]
    const { out } = await polymorph(root, argv)
    return { mcp: text?.type === 'text' ? text.text.length : 0, cli: out.length }
  }

  it.each(['Button', 'DataTable', 'ListPage'])(
    'answers `get_component` for %s in at most twice its reading',
    async (member) => {
      const { mcp, cli } = await both(['component', member], 'get_component', { name: member })
      expect(cli).toBeGreaterThan(1000)
      expect(mcp, `${member}: ${mcp} characters over the protocol, ${cli} printed`).toBeLessThan(
        2 * cli,
      )
    },
  )

  it('answers `validate` in at most three and a half times its reading', async () => {
    const { mcp, cli } = await both(['validate', 'src/App.tsx'], 'validate', {
      code: RAW_BUTTON,
      filename: 'src/App.tsx',
    })
    expect(cli).toBeGreaterThan(200)
    expect(mcp, `${mcp} characters over the protocol, ${cli} printed`).toBeLessThan(3.5 * cli)
  })
})

describe('polymorph card --runtime', () => {
  const root = project()

  /** Each command line, and the options `runtimeCard` is given for it. */
  const cases: [string[], Parameters<typeof runtimeCard>[0]][] = [
    [[], {}],
    [['--framework', 'elements'], { framework: 'elements' }],
    [['--members', 'Stack,Card,Text,Button'], { members: ['Stack', 'Card', 'Text', 'Button'] }],
    [['--addresses', 'refused'], { addresses: 'refused' }],
    [
      [
        '--framework',
        'elements',
        '--members',
        'Stack, Card, Link, Markdown',
        '--addresses',
        'refused',
      ],
      {
        framework: 'elements',
        members: ['Stack', 'Card', 'Link', 'Markdown'],
        addresses: 'refused',
      },
    ],
  ]

  it('prints the text `runtimeCard` returns for the same options, and its length on stderr', async () => {
    for (const [flags, options] of cases) {
      const { code, out, err } = await polymorph(root, ['card', '--runtime', ...flags])
      const card = runtimeCard(options)
      expect(code, flags.join(' ')).toBe(0)
      expect(out === card, flags.join(' ')).toBe(true)
      expect(err).toBe(`The run-time card is ${card.length} characters.`)
    }
  }, 60_000)

  it('prints the card alone on stdout under `--json`, as a JSON string', async () => {
    const { out, err } = await polymorph(root, ['card', '--runtime', '--members', 'Text', '--json'])
    expect(JSON.parse(out)).toBe(runtimeCard({ members: ['Text'] }))
    expect(err).toMatch(/^The run-time card is \d+ characters\.$/)
  })

  it('refuses a framework or a platform no run-time renderer draws in, and a member it does not have', async () => {
    for (const flags of [
      ['--framework', 'vue'],
      ['--platform', 'ios'],
      ['--members', 'Stack,Modal'],
      ['--addresses', 'none'],
    ]) {
      const { code, out } = await polymorph(root, ['card', '--runtime', ...flags])
      expect(code, flags.join(' ')).toBe(1)
      expect(out, flags.join(' ')).not.toContain('# Writing a screen')
    }
    const { out } = await polymorph(root, ['card', '--runtime', '--members', 'Stack,Modal'])
    expect(out).toContain('no member called "Modal"')
  })

  it('reads `--members` and `--addresses` only with `--runtime`, and asks no tool without it', async () => {
    let asked = 0
    const { code, out } = await polymorph(root, ['card', '--members', 'Stack'], {
      tools: () => {
        asked += 1
        return Promise.resolve({ value: '', images: [], isError: false })
      },
    })
    expect(code).toBe(2)
    expect(out).toContain('add `--runtime`')
    expect(asked).toBe(0)
  })
})

describe('polymorph validate', () => {
  const root = project({
    'src/App.tsx': RAW_BUTTON,
    'src/Lawful.tsx': LAWFUL,
    'src/Zone.tsx': ZONE_MOTION,
    'screens/inbox.json': JSON.stringify(SPEC, null, 2),
    'screens/broken.json': JSON.stringify(UNLAWFUL_SPEC, null, 2),
    'screens/not-json.json': '{ "spec": ',
  })

  it('prints one line for each violation, with its answer under it, and exits 1', async () => {
    const { code, out } = await polymorph(root, ['validate', 'src/App.tsx'])
    const answer = (await asked(root, 'validate', {
      code: RAW_BUTTON,
      filename: 'src/App.tsx',
    })) as ValidateAnswer
    expect(answer.violations?.length).toBeGreaterThan(1)

    const reported = out.split('\n').filter((line) => /^src\/App\.tsx:\d+:\d+ {2}/.test(line))
    expect(reported).toHaveLength(answer.violations?.length ?? 0)
    for (const violation of answer.violations ?? []) {
      expect(out).toContain(
        `src/App.tsx:${violation.line}:${violation.column}  ${violation.rule}  ${violation.message}`,
      )
    }
    expect(out).toContain('    climb  rung 1')
    expect(out).toContain('    use    <Button label> (rung 1)')
    expect(code).toBe(1)
  })

  it('exits 0 on a clean file, and reads several', async () => {
    expect(await polymorph(root, ['validate', 'src/Lawful.tsx'])).toMatchObject({
      code: 0,
      out: 'No violations.',
    })
    const { code, out } = await polymorph(root, ['validate', 'src/Lawful.tsx', 'src/App.tsx'])
    expect(code).toBe(1)
    expect(out).toContain('src/App.tsx:4:7')

    const { out: json } = await polymorph(root, [
      'validate',
      'src/Lawful.tsx',
      'src/App.tsx',
      '--json',
    ])
    expect((JSON.parse(json) as ValidateAnswer[]).map((answer) => answer.ok)).toEqual([true, false])
  })

  it('prints literal motion in a zone as a warning with the token, and exits 0', async () => {
    const { code, out } = await polymorph(root, ['validate', 'src/Zone.tsx'])
    expect(out).toContain(
      'src/Zone.tsx:5:10  polymorph/bespoke-motion-tokens (warning)  Unexpected duration `300ms` ' +
        'in `transitionDuration`. Nearest is `var(--pm-motion-duration-overlay)` (260ms).',
    )
    expect(out).toContain('    use    --pm-motion-duration-overlay\n')
    expect(out).toContain('    climb  no rung: fix the code')
    expect(out.endsWith('No violations. 1 warning.')).toBe(true)
    expect(code).toBe(0)
  })

  it('checks a `.json` file as a screen spec', async () => {
    expect(await polymorph(root, ['validate', 'screens/inbox.json'])).toMatchObject({
      code: 0,
      out: 'No violations.',
    })
    const broken = await polymorph(root, ['validate', 'screens/broken.json'])
    expect(broken.code).toBe(1)
    expect(broken.out).toContain('screens/broken.json  $.root  no component called `Modal`')

    const unread = await polymorph(root, ['validate', 'screens/not-json.json'])
    expect(unread.code).toBe(1)
    expect(unread.out).toContain('screens/not-json.json  not read: the spec is not JSON')
  })

  it('reads stdin for `-`, under `--filename`', async () => {
    const input = async () => RAW_BUTTON
    const { code, out } = await polymorph(root, ['validate', '-', '--filename', 'src/Typed.tsx'], {
      input,
    })
    expect(code).toBe(1)
    expect(out).toContain('src/Typed.tsx:4:7  polymorph/no-raw-interactive')

    const spec = await polymorph(root, ['validate', '-', '--filename', 'x.json'], {
      input: async () => JSON.stringify(SPEC),
    })
    expect(spec).toMatchObject({ code: 0, out: 'No violations.' })
  })
})

describe('polymorph fix', () => {
  it('prints the fixed code alone on stdout with `--dry-run`, and writes nothing', async () => {
    const root = project({ 'src/App.tsx': RAW_BUTTON })
    const { code, out, err } = await polymorph(root, ['fix', 'src/App.tsx', '--dry-run'])
    const answer = (await asked(root, 'fix', {
      code: RAW_BUTTON,
      filename: 'src/App.tsx',
    })) as FixAnswer
    expect(`${out}\n`).toBe(answer.code)
    expect(err).toContain('src/App.tsx  fixed: polymorph/no-raw-interactive ×1')
    expect(err).toContain('polymorph/no-raw-styles')
    expect(code).toBe(1)
    expect(readFileSync(resolve(root, 'src/App.tsx'), 'utf8')).toBe(RAW_BUTTON)
  })

  it('rewrites the file as `fix_file` does, and reports what is left', async () => {
    const root = project({ 'src/App.tsx': RAW_BUTTON })
    const twin = project({ 'src/App.tsx': RAW_BUTTON })

    const { code, out } = await polymorph(root, ['fix', 'src/App.tsx', '--json'])
    const answer = (await asked(twin, 'fix_file', { path: 'src/App.tsx' })) as FixFileAnswer
    expect(JSON.parse(out)).toEqual(answer)
    expect(code).toBe(1)
    expect(readFileSync(resolve(root, 'src/App.tsx'), 'utf8')).toBe(
      readFileSync(resolve(twin, 'src/App.tsx'), 'utf8'),
    )
    expect(readFileSync(resolve(root, 'src/App.tsx'), 'utf8')).toContain('<Button label="Save"')

    const again = await polymorph(root, ['fix', 'src/App.tsx'])
    expect(again.out).toContain('src/App.tsx  nothing to fix')
  })
})

describe('polymorph emit', () => {
  it('writes the bytes `emit_screen` writes', async () => {
    const root = project({ 'screens/inbox.json': JSON.stringify(SPEC) })
    const twin = project()

    const { code, out } = await polymorph(root, ['emit', 'screens/inbox.json', 'src/Inbox.tsx'])
    expect(code).toBe(0)
    expect(out).toContain('written    src/Inbox.tsx (Inbox, tsx)')
    await asked(twin, 'emit_screen', { spec: SPEC, path: 'src/Inbox.tsx' })
    expect(readFileSync(resolve(root, 'src/Inbox.tsx'))).toEqual(
      readFileSync(resolve(twin, 'src/Inbox.tsx')),
    )
  })

  it('writes nothing for an unlawful spec, and refuses a path outside the project', async () => {
    const root = project({ 'screens/broken.json': JSON.stringify(UNLAWFUL_SPEC) })
    const unlawful = await polymorph(root, ['emit', 'screens/broken.json', 'src/Broken.tsx'])
    expect(unlawful.code).toBe(1)
    expect(unlawful.out).toContain('no component called `Modal`')
    expect(existsSync(resolve(root, 'src/Broken.tsx'))).toBe(false)

    const outside = await polymorph(root, ['emit', 'screens/broken.json', '../Elsewhere.tsx'])
    expect(outside.code).toBe(1)
    expect(outside.out).toContain('must stay inside your repository')
  })

  it('writes a SwiftUI screen in a Swift package, which has no package.json', async () => {
    const root = mkdtempSync(resolve(tmpdir(), 'polymorph-verbs-swift-'))
    temporaries.push(root)
    writeFileSync(resolve(root, 'Package.swift'), '// swift-tools-version: 5.9\n')
    mkdirSync(resolve(root, 'screens'))
    const spec = readFileSync(resolve(ROOT, 'platforms/ios/Examples/Relay/Screens/settings.json'))
    writeFileSync(resolve(root, 'screens/settings.json'), spec)

    const out = 'Sources/App/SettingsView.swift'
    const written = await polymorph(root, ['emit', 'screens/settings.json', out])
    expect(written.code).toBe(0)
    expect(written.out).toContain(`written    ${out} (SettingsView, swift)`)

    writeFileSync(resolve(root, 'screens/inbox.json'), JSON.stringify(SPEC))
    const web = await polymorph(root, ['emit', 'screens/inbox.json', 'src/Inbox.tsx'])
    expect(web.code).toBe(1)
    expect(web.out).toContain('so it takes only a screen emitted for `ios` — a web screen')
    expect(existsSync(resolve(root, 'src'))).toBe(false)
  })
})

describe('polymorph plan', () => {
  it('prints what `add --dry-run` prints for the same items', async () => {
    const root = project()
    const planned = await polymorph(root, ['plan', 'dialog', 'palette:orchid'])
    const dry = await polymorph(root, ['add', 'dialog', 'palette:orchid', '--dry-run'])
    expect(planned.code).toBe(0)
    expect(planned.out).toBe(dry.out)
    expect(planned.out).toContain('came along')
  })
})

describe('polymorph theme propose', () => {
  it('saves the proposal with `--save`, and prints both answers under `--json`', async () => {
    const root = project()
    const { code, out } = await polymorph(root, [
      'theme',
      'propose',
      'calm',
      '--based-on',
      'journal/umber',
      '--save',
      '--json',
    ])
    expect(code).toBe(0)
    const both = JSON.parse(out) as { propose_theme: ProposeAnswer; save_theme: SaveThemeAnswer }
    expect(both.propose_theme).toEqual(
      await asked(root, 'propose_theme', {
        intent: 'calm',
        basedOn: { system: 'journal', palette: 'umber' },
      }),
    )
    expect(both.save_theme.saved).toBe(true)
    for (const path of both.save_theme.written) expect(existsSync(resolve(root, path))).toBe(true)
  })

  it('prints each word that moved nothing, and why when the table read it', async () => {
    const { code, out } = await polymorph(project(), [
      'theme',
      'propose',
      'slightly rounded geometry=softer zesty',
      '--based-on',
      'plain',
    ])
    expect(code).toBe(0)
    const lines = out.split('\n')
    // Where the proposal starts, and why there.
    expect(lines.slice(0, 2)).toEqual([
      'plain-rounded + plain-rounded, from plain + neutral',
      '  The system named.',
    ])
    expect(lines).toContain('  not in the table: zesty')
    expect(lines.find((line) => line.startsWith('  not read: slightly — a degree'))).toBeDefined()
    expect(lines).toContain(
      '  not read: geometry=softer — geometry takes sharp, crisp, soft, round',
    )
  })
})

describe('polymorph theme link', () => {
  it('prints the link for a proposal `theme propose --json` printed, on a line of its own', async () => {
    const root = project()
    const proposed = await polymorph(root, [
      'theme',
      'propose',
      'calm',
      '--name',
      'Harbour',
      '--json',
    ])
    writeFileSync(resolve(root, 'proposal.json'), proposed.out)
    const { code, out } = await polymorph(root, ['theme', 'link', '--proposal', 'proposal.json'])
    expect(code).toBe(0)
    const answer = (await asked(root, 'open_in_studio', {
      proposal: JSON.parse(proposed.out) as Record<string, unknown>,
    })) as OpenInStudioAnswer
    expect(out.split('\n').slice(0, 2)).toEqual(['harbour / harbour in Studio:', answer.url])
  })

  it('reads a system and a palette by path, and refuses an unlawful pair with exit code 1', async () => {
    const root = project({
      'design/systems/plain.json': readFileSync(resolve(ROOT, 'design/systems/plain.json'), 'utf8'),
      'design/palettes/neutral.json': JSON.stringify({ name: 'neutral', accentHue: 'blue' }),
    })
    const { code, out } = await polymorph(root, [
      'theme',
      'link',
      'design/systems/plain.json',
      'design/palettes/neutral.json',
    ])
    expect(code).toBe(1)
    expect(out).toContain('the theme is not lawful, so no link was made')
  })
})

describe('polymorph screen link', () => {
  it('prints the link for a screen’s file in the system named, as the tool answers', async () => {
    const root = project({ 'screens/inbox.json': JSON.stringify(SPEC) })
    const { code, out } = await polymorph(root, [
      'screen',
      'link',
      'screens/inbox.json',
      '--system',
      'journal',
    ])
    expect(code).toBe(0)
    const answer = (await asked(root, 'open_in_studio', {
      screen: 'screens/inbox.json',
      system: 'journal',
    })) as OpenInStudioAnswer
    expect(out.split('\n').slice(0, 2)).toEqual([
      `Inbox, in journal / ${answer.palette}, in Studio:`,
      answer.url,
    ])
  })

  it('refuses a screen with no pairing to draw it in, and a command line with no screen', async () => {
    const root = project({ 'screens/inbox.json': JSON.stringify(SPEC) })
    const refused = await polymorph(root, ['screen', 'link', 'screens/inbox.json'])
    expect(refused.code).toBe(1)
    expect(refused.out).toContain('name the system the screen is drawn in')
    const unread = await polymorph(root, ['screen', 'link'])
    expect(unread.code).toBe(2)
    expect(unread.out).toContain('usage: polymorph screen link <spec.json>')
  })
})

describe('polymorph render', () => {
  it('writes each picture beside the spec and prints its faults and paths', async (context) => {
    const root = project({ 'screens/inbox.json': JSON.stringify(SPEC) })
    const { code, out } = await polymorph(root, [
      'render',
      'screens/inbox.json',
      '--system',
      'plain',
      '--viewports',
      'phone',
    ])
    // The tool says when Playwright's Chromium is missing (`browserAdvice`);
    // the gate's machines have it, and a machine without it cannot draw.
    context.skip(out.includes('playwright install'), `no browser to draw in: ${out}`)

    expect(code).toBe(0)
    expect(out).toContain('plain + neutral, light')
    expect(out).toContain('sampled phone  375×812')
    expect(out).toContain('screens/inbox.render/sampled-phone.png')
    expect(out).toContain('No layout faults.')
    const png = readFileSync(resolve(root, 'screens/inbox.render/sampled-phone.png'))
    expect(png.subarray(1, 4).toString()).toBe('PNG')

    const json = await polymorph(root, [
      'render',
      'screens/inbox.json',
      '--system',
      'plain',
      '--viewports',
      'phone',
      '--out',
      'shots',
      '--json',
    ])
    const answer = JSON.parse(json.out) as RenderScreenAnswer
    expect(answer.states?.[0]?.views[0]?.image).toBe(1)
    expect(existsSync(resolve(root, 'shots/sampled-phone.png'))).toBe(true)
  }, 240_000)

  it('answers an unlawful spec with its faults, drawing nothing', async () => {
    const root = project({ 'screens/broken.json': JSON.stringify(UNLAWFUL_SPEC) })
    const { code, out } = await polymorph(root, [
      'render',
      'screens/broken.json',
      '--system',
      'plain',
    ])
    expect(code).toBe(1)
    expect(out).toContain('screens/broken.json  not drawn: the spec is not lawful')
    expect(out).toContain('screens/broken.json  $.root  no component called `Modal`')
    expect(existsSync(resolve(root, 'screens/broken.render'))).toBe(false)
  })
})

/* -------------------------------------------------------------------------- */
/* polymorph mcp, as a client starts it                                       */
/* -------------------------------------------------------------------------- */

/**
 * Starts `polymorph mcp` the way a client does, writes `messages` to its stdin
 * one line each, closes stdin, and collects every line of stdout until the
 * process exits.
 */
function session(argv: string[], messages: object[], cwd: string) {
  return new Promise<{ code: number | null; replies: Record<string, unknown>[]; err: string }>(
    (resolveSession, reject) => {
      const child = spawn(process.execPath, [BIN, 'mcp', ...argv], { cwd })
      let out = ''
      let err = ''
      child.stdout.on('data', (chunk: Buffer) => (out += chunk.toString()))
      child.stderr.on('data', (chunk: Buffer) => (err += chunk.toString()))
      child.on('error', reject)
      child.on('exit', (code) =>
        resolveSession({
          code,
          err,
          replies: out
            .split('\n')
            .filter(Boolean)
            .map((line) => JSON.parse(line) as Record<string, unknown>),
        }),
      )
      child.stdin.end(messages.map((message) => `${JSON.stringify(message)}\n`).join(''))
    },
  )
}

const HANDSHAKE = [
  {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'by-hand', version: '0' },
    },
  },
  { jsonrpc: '2.0', method: 'notifications/initialized' },
  { jsonrpc: '2.0', id: 2, method: 'tools/list' },
]

describe('polymorph mcp', () => {
  it('answers every request a client sent before it closed stdin, then exits 0', async () => {
    const root = project()
    const { code, replies, err } = await session(
      [],
      [
        ...HANDSHAKE,
        {
          jsonrpc: '2.0',
          id: 3,
          method: 'tools/call',
          params: { name: 'validate', arguments: { code: RAW_BUTTON } },
        },
      ],
      root,
    )

    expect(err).toBe('')
    expect(code).toBe(0)
    expect(replies.map((reply) => reply['id'])).toEqual([1, 2, 3])
    const [hello, listed, validated] = replies as {
      result: {
        serverInfo?: { name: string }
        tools?: { name: string }[]
        content?: { text: string }[]
      }
    }[]
    expect(hello?.result.serverInfo?.name).toBe('polymorph')
    expect(listed?.result.tools?.map((tool) => tool.name).sort()).toEqual(
      [...TOOL_NAMES, ...LIVE_TOOL_NAMES].sort(),
    )
    expect(JSON.parse(validated?.result.content?.[0]?.text ?? '{}')).toMatchObject({ ok: false })
  }, 120_000)

  it('offers no write tool with `--read-only`', async () => {
    const { code, replies } = await session(['--read-only'], HANDSHAKE, project())
    expect(code).toBe(0)
    const listed = replies[1] as { result: { tools: { name: string }[] } }
    const writes: readonly string[] = WRITE_TOOL_NAMES
    expect(
      listed.result.tools.map((tool) => tool.name).filter((name) => writes.includes(name)),
    ).toEqual([])
  }, 120_000)
})
