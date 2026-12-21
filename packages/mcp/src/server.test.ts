import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { PassThrough } from 'node:stream'

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { loadRegistry, type Registry } from '@polymorph/registry'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createServer, READ_TOOL_NAMES, TOOL_NAMES } from './server'
import { serveStdio } from './stdio'

/**
 * The protocol wiring, checked in this process.
 *
 * `tools.test.ts` and `write.test.ts` check what each tool answers, as
 * functions. `transcript.test.ts` checks the real server over stdio, as a
 * client uses it. Between them is `server.ts` itself: which name is bound to
 * which function, under which argument schema, and what a refusal looks like
 * once the protocol has wrapped it. This file tests that over an in-memory
 * transport, with the same server object, the SDK's own client, and no
 * subprocess.
 *
 * Every tool is called once. A name bound to the wrong function, or a handler
 * that throws where it should answer, fails here in milliseconds instead of
 * after the transcript's process boot.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = loadRegistry(ROOT)

const PROJECT = mkdtempSync(resolve(tmpdir(), 'polymorph-server-'))

interface Answer {
  isError: boolean
  text: string
}

/** The page `render_screen` draws in is built by the docs site, as the entry point says. */
const SCREEN_BUILDER = resolve(ROOT, 'apps/docs/screen.build.mjs')

async function connect(project?: string, screenBuilder?: string, live = false): Promise<Client> {
  const [near, far] = InMemoryTransport.createLinkedPair()
  const server = createServer(
    {
      registry,
      root: ROOT,
      ...(project ? { project } : {}),
      ...(screenBuilder ? { screenBuilder } : {}),
    },
    { live },
  )
  const client = new Client({ name: 'wiring', version: '0' })
  await Promise.all([server.connect(far), client.connect(near)])
  return client
}

let client: Client

const call = async (name: string, args: Record<string, unknown> = {}): Promise<Answer> => {
  const result = (await client.callTool({ name, arguments: args })) as {
    isError?: boolean
    content: { text: string }[]
  }
  return { isError: result.isError === true, text: result.content[0]?.text ?? '' }
}

const json = async <T>(name: string, args: Record<string, unknown> = {}): Promise<T> => {
  const answer = await call(name, args)
  expect(answer.isError, `${name}: ${answer.text}`).toBe(false)
  return JSON.parse(answer.text) as T
}

beforeAll(async () => {
  writeFileSync(
    resolve(PROJECT, 'package.json'),
    JSON.stringify({ name: 'wired', dependencies: { '@polymorph/react-ui': '^1.0.0' } }),
  )
  client = await connect(PROJECT, SCREEN_BUILDER)
})

afterAll(async () => {
  await client.close()
  rmSync(PROJECT, { recursive: true, force: true })
})

describe('a server with a project', () => {
  it('registers every tool, and no other', async () => {
    const { tools } = await client.listTools()
    expect(tools.map((tool) => tool.name).sort()).toEqual([...TOOL_NAMES].sort())
  })

  it('binds each read tool to the function of its name', async () => {
    expect(
      (await json<{ name: string }[]>('search_components', { query: 'dialog' }))[0]?.name,
    ).toBe('Dialog')
    expect(
      (await json<{ component: { name: string } }>('get_component', { name: 'button' })).component
        .name,
    ).toBe('Button')
    expect(
      (await json<{ requested: string[] }>('get_install_plan', { items: ['button'] })).requested,
    ).toEqual(['Button'])
    expect((await call('get_system_card')).text).toContain('exception ladder')
    expect((await json<{ axes: unknown[] }>('get_theme_axes')).axes).toHaveLength(8)
    expect((await json<{ kind: string }>('validate', { code: 'export const a = 1' })).kind).toBe(
      'code',
    )
    expect((await json<{ changed: boolean }>('fix', { code: 'export const a = 1' })).changed).toBe(
      false,
    )
    expect(
      (await json<{ unmapped: string[] }>('propose_theme', { intent: 'calmer zesty' })).unmapped,
    ).toEqual(['zesty'])
  })

  it('answers `render_screen` with its measurements as text, then one PNG for each view', async () => {
    const spec = JSON.stringify({
      spec: 'polymorph-screen/1',
      name: 'Wired',
      purpose: 'A probe.',
      inputs: [{ name: 'title', type: 'string' }],
      root: {
        component: 'Stack',
        props: { p: 6 },
        children: [{ component: 'Text', children: [{ $: 'title' }] }],
      },
    })
    const result = (await client.callTool({
      name: 'render_screen',
      arguments: { spec, system: 'plain', data: { title: 'Drawn' } },
    })) as {
      isError?: boolean
      content: { type: string; text?: string; data?: string; mimeType?: string }[]
    }

    expect(result.isError).not.toBe(true)
    // The text is first, so a client that shows only the first part shows the faults.
    expect(result.content.map((part) => part.type)).toEqual(['text', 'image', 'image'])
    const answer = JSON.parse(result.content[0]?.text ?? '{}') as {
      ok: boolean
      states: { views: { viewport: string; image: number }[] }[]
    }
    expect(answer.ok).toBe(true)
    expect(answer.states[0]?.views).toMatchObject([
      { viewport: 'phone', image: 1 },
      { viewport: 'desktop', image: 2 },
    ])
    for (const picture of result.content.slice(1)) {
      expect(picture.mimeType).toBe('image/png')
      expect(
        Buffer.from(picture.data ?? '', 'base64')
          .subarray(1, 4)
          .toString(),
      ).toBe('PNG')
    }

    // An unlawful spec is an answer to read, not a failed tool.
    const unlawful = await json<{ ok: boolean; specFaults: unknown[] }>('render_screen', {
      spec: spec.replace('"Text"', '"Txt"'),
      system: 'plain',
    })
    expect(unlawful.ok).toBe(false)
    expect(unlawful.specFaults.length).toBeGreaterThan(0)
  }, 120_000)

  it('passes a platform to the card and the search, and refuses one it does not map', async () => {
    expect((await call('get_system_card', { platform: 'ios' })).text).toContain(
      'Rendered for **ios**',
    )
    const hits = await json<{ name: string }[]>('search_components', {
      query: 'tooltip',
      platform: 'ios',
    })
    expect(hits.map((hit) => hit.name)).not.toContain('Tooltip')
    expect((await call('get_system_card', { platform: 'watchos' })).isError).toBe(true)
  })

  it('binds each write tool to the function of its name', async () => {
    const spec = JSON.stringify({
      spec: 'polymorph-screen/1',
      name: 'Wired',
      purpose: 'A probe.',
      inputs: [],
      root: { component: 'Stack', props: { gap: 4 }, children: [] },
    })
    expect(
      (await json<{ outcome: string }>('emit_screen', { spec, path: 'src/Wired.tsx' })).outcome,
    ).toBe('written')
    expect(readFileSync(resolve(PROJECT, 'src/Wired.tsx'), 'utf8')).toContain(
      'export function Wired',
    )

    mkdirSync(resolve(PROJECT, 'src'), { recursive: true })
    writeFileSync(
      resolve(PROJECT, 'src/Bar.tsx'),
      'import { Button } from \'@polymorph/react-ui\'\nexport const Bar = () => <Button className="x" label="Go" />\n',
    )
    expect((await json<{ changed: boolean }>('fix_file', { path: 'src/Bar.tsx' })).changed).toBe(
      true,
    )

    const proposal = await json<{ system: { name: string }; palette: unknown }>('propose_theme', {
      intent: 'calmer',
    })
    expect(
      (
        await json<{ saved: boolean }>('save_theme', {
          system: proposal.system,
          palette: proposal.palette,
        })
      ).saved,
    ).toBe(true)

    expect(
      (await json<{ requested: string[] }>('install', { items: ['bespoke'] })).requested,
    ).toEqual(['Bespoke'])

    expect((await json<{ created: boolean }>('new_project', { path: 'studio' })).created).toBe(true)
    expect(existsSync(resolve(PROJECT, 'studio/project.json'))).toBe(true)
    // The read tool that checks what it wrote.
    expect((await json<{ ok: boolean }>('check_project', { path: 'studio' })).ok).toBe(true)
  })

  it('answers an expected failure as a tool error with a message', async () => {
    // Each of these throws inside its function. The client receives a result
    // marked as an error, with the message written for an agent to act on, never
    // a protocol failure.
    for (const [name, args, sentence] of [
      ['get_component', { name: 'Modal' }, 'did you mean'],
      ['get_install_plan', { items: ['pastel'] }, '"theme:pastel"'],
      ['emit_screen', { spec: '{}', path: '../Out.tsx' }, 'must stay inside your repository'],
      ['install', { items: ['nothing-called-this'] }, 'nothing in the registry'],
      ['save_theme', { system: {}, palette: {}, dir: '/elsewhere' }, 'must stay inside'],
      ['fix_file', { path: 'src/Missing.tsx' }, 'does not exist'],
      ['new_project', { path: '../studio' }, 'must stay inside'],
      ['new_project', { path: 'other', system: 'nothing-called-this' }, 'no system called'],
      ['check_project', { path: 'missing' }, 'there is no folder missing'],
    ] as const) {
      const answer = await call(name, args)
      expect(answer.isError, name).toBe(true)
      expect(answer.text, name).toContain(sentence)
    }
  })

  it('tells an agent about the write tools it has', () => {
    expect(client.getInstructions()).toContain('`fix_file`')
  })
})

describe('a server with no project', () => {
  it('registers only the read tools', async () => {
    const reader = await connect()
    const { tools } = await reader.listTools()

    expect(tools.map((tool) => tool.name).sort()).toEqual([...READ_TOOL_NAMES].sort())
    expect(reader.getInstructions()).not.toContain('write into the project')
    // `fix` is a read: code in, code out. It is there without a project.
    expect(tools.map((tool) => tool.name)).toContain('fix')
    await reader.close()
  })

  it('checks a design project named by its absolute path, and refuses a relative one', async () => {
    const reader = await connect()
    const relative = (await reader.callTool({
      name: 'check_project',
      arguments: { path: 'design' },
    })) as { isError?: boolean; content: { text: string }[] }
    expect(relative.isError).toBe(true)
    expect(relative.content[0]?.text).toContain('by its absolute path')

    const missing = resolve(PROJECT, 'no-such-folder')
    const absolute = (await reader.callTool({
      name: 'check_project',
      arguments: { path: missing },
    })) as { isError?: boolean; content: { text: string }[] }
    expect(absolute.content[0]?.text).toContain(`there is no folder ${missing}`)
    await reader.close()
  })

  it('answers `render_screen` as a tool error when it has no page to draw in', async () => {
    // This server was created with no builder, as a host other than the entry
    // point might create one. The tool is listed, and says what it lacks.
    const reader = await connect()
    const result = (await reader.callTool({
      name: 'render_screen',
      arguments: {
        spec: JSON.stringify({
          spec: 'polymorph-screen/1',
          name: 'Wired',
          purpose: 'A probe.',
          inputs: [],
          root: { component: 'Stack', props: { gap: 4 }, children: [] },
        }),
        system: 'plain',
      },
    })) as { isError?: boolean; content: { text: string }[] }

    expect(result.isError).toBe(true)
    expect(result.content[0]?.text).toContain('was not given a builder')
    await reader.close()
  })
})

/**
 * Every client reads the instructions and the whole tool list before its first
 * call, in every session, so each word of them is paid for whether or not a
 * tool is used. Each ceiling is the size the list had when it was set, with
 * five per cent to spare, so a description can gain a sentence but the list
 * cannot grow back into repeating itself.
 */
describe('what a client reads before its first call', () => {
  /** The instructions and the `tools/list` answer, in characters, as a client receives them. */
  async function size(project?: string, live = false): Promise<number> {
    const reader = await connect(project, undefined, live)
    const { tools } = await reader.listTools()
    const characters = (reader.getInstructions() ?? '').length + JSON.stringify(tools).length
    await reader.close()
    return characters
  }

  const advice =
    'Shorten a description, or say the fact once: the framework paragraph is in the ' +
    'instructions, and an argument several tools take has one description in `server.ts`. ' +
    'Raise the ceiling here only with the reason in the same commit.'

  it.each([
    ['a server with no project', undefined, false, 19_300],
    ['a server with a project', PROJECT, false, 26_800],
    // A server over stdio adds the four live tools to either, about 2,700 characters: half of it
    // is the schema and annotations each tool carries.
    ['a server over stdio with no project', undefined, true, 22_500],
    ['a server over stdio with a project', PROJECT, true, 29_700],
  ])('keeps %s under its ceiling', async (_, project, live, ceiling) => {
    const characters = await size(project, live)
    expect(
      characters,
      `${characters} characters (about ${Math.round(characters / 4)} tokens), over ${ceiling}. ${advice}`,
    ).toBeLessThanOrEqual(ceiling)
  })

  it('states the framework paragraph once, in the instructions', async () => {
    const reader = await connect(PROJECT)
    const { tools } = await reader.listTools()
    const sentence = 'in Vue `onFoo` is the event `@foo`'
    expect(reader.getInstructions()).toContain(sentence)
    for (const tool of tools) expect(JSON.stringify(tool), tool.name).not.toContain(sentence)
    await reader.close()
  })
})

describe('a server started over stdio for a project on another release', () => {
  it('ends its instructions with the line that says so', async () => {
    const project = mkdtempSync(resolve(tmpdir(), 'polymorph-release-'))
    try {
      const installed = resolve(project, 'node_modules/@polymorph/react-ui')
      mkdirSync(installed, { recursive: true })
      writeFileSync(
        resolve(installed, 'package.json'),
        JSON.stringify({ name: '@polymorph/react-ui', version: '0.0.1' }),
      )
      writeFileSync(
        resolve(project, 'package.json'),
        JSON.stringify({ dependencies: { '@polymorph/react-ui': '^0.0.1' } }),
      )

      const stdin = new PassThrough()
      const stdout = new PassThrough()
      const served = serveStdio({ registry, root: ROOT, project }, { stdin, stdout })
      const first = new Promise<string>((done) => {
        let text = ''
        stdout.on('data', (chunk: Buffer) => {
          text += chunk.toString()
          if (text.includes('\n')) done(text.slice(0, text.indexOf('\n')))
        })
      })
      stdin.write(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-06-18',
            capabilities: {},
            clientInfo: { name: 'probe', version: '0' },
          },
        }) + '\n',
      )
      const response = JSON.parse(await first) as { result: { instructions: string } }
      expect(response.result.instructions).toContain(
        `this project is on polymorph 0.0.1 (node_modules/@polymorph/react-ui), and these tools are ${registry.version}`,
      )
      stdin.end()
      await served
    } finally {
      rmSync(project, { recursive: true, force: true })
    }
  })
})
