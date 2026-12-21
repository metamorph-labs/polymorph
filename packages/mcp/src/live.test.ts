import { request as httpRequest } from 'node:http'
import { resolve } from 'node:path'

import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import {
  createHistory,
  OPERATION_TYPES,
  perform,
  readConnectionCode,
  toFiles,
  type History,
  type LiveAnswer,
  type LiveRequest,
  type LiveView,
  type Operation,
  type Project,
} from '@polymorph/project'
import { pluginFiles } from '@polymorph/cli'
import { loadRegistry, type Registry } from '@polymorph/registry'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { starter } from '../../project/src/project.fixture'
import { getStudioSelection } from './live'
import { closeLive, createServer, LIVE_TOOL_NAMES, READ_TOOL_NAMES, TOOL_NAMES } from './server'
import type { ToolContext } from './tools'

/**
 * The live tools over the protocol, with Studio's end played by a stand-in window over real HTTP:
 * it types the code, opens the stream, answers each request as Studio does, with the project
 * core's checker applying each group, and sends what it shows. The browser test in Studio
 * (`apps/docs/src/studio/live/LiveConnection.test.tsx`) plays the same part with the real page
 * and the real window.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const STUDIO = 'https://studio.test'

let registry: Registry
beforeAll(() => {
  registry = loadRegistry(ROOT)
})

/** What each test started, stopped when it ends. */
const stops: (() => Promise<void> | void)[] = []
afterEach(async () => {
  for (const stop of stops.splice(0).reverse()) await stop()
})

interface Answer {
  isError: boolean
  text: string
}

/** A client of a server started as `serveStdio` starts it, with the live tools. */
async function connect(options: { live?: boolean; project?: string } = {}) {
  const context: ToolContext = {
    registry,
    root: ROOT,
    studioOrigins: [STUDIO],
    ...(options.project === undefined ? {} : { project: options.project }),
  }
  const [near, far] = InMemoryTransport.createLinkedPair()
  const server = createServer(context, { live: options.live ?? true })
  const client = new Client({ name: 'live', version: '0' })
  await Promise.all([server.connect(far), client.connect(near)])
  stops.push(async () => {
    await client.close()
    await closeLive(context)
  })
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
  return { client, context, call, json }
}

/** A request to the bridge, as its window sends it. */
function post(
  port: number,
  path: string,
  body: unknown,
): Promise<{ status: number; text: string }> {
  return new Promise((done, fail) => {
    const sent = httpRequest(
      {
        host: '127.0.0.1',
        port,
        path,
        method: 'POST',
        headers: { host: `127.0.0.1:${port}`, 'content-type': 'application/json' },
      },
      (response) => {
        let text = ''
        response.setEncoding('utf8')
        response.on('data', (chunk: string) => (text += chunk))
        response.on('end', () => done({ status: response.statusCode ?? 0, text }))
      },
    )
    sent.on('error', fail)
    sent.end(JSON.stringify(body))
  })
}

/** Studio's part, as the stand-in plays it: the starter project, its history and its view. */
class StandInStudio {
  project: Project = starter()
  history: History = createHistory()
  revision = 1
  readonly asked: LiveRequest[] = []

  answer(request: LiveRequest): LiveAnswer {
    this.asked.push(request)
    if (request.kind === 'project') {
      const files: Record<string, unknown> = {}
      const assets: string[] = []
      for (const [path, contents] of toFiles(this.project)) {
        if (typeof contents === 'string' && path.endsWith('.json')) {
          if (request.paths === undefined || request.paths.includes(path)) {
            files[path] = JSON.parse(contents)
          }
        } else assets.push(path)
      }
      return { kind: 'project', revision: this.revision, files, assets }
    }
    const before = this.revision
    const result = perform(
      this.project,
      this.history,
      request.operations as Operation[],
      { label: `Claude: ${request.label}` },
      { registry },
    )
    if (!result.ok) return { kind: 'refused', faults: result.faults }
    this.project = result.project
    this.history = result.history
    this.revision += 1
    return { kind: 'applied', step: result.entry.id, before, revision: this.revision }
  }

  view(selection: string[] = []): LiveView {
    const screen = this.project.screens['scr_welcome0']
    return {
      project: this.project.manifest.name,
      revision: this.revision,
      writable: true,
      area: 'screens',
      screen: { id: 'scr_welcome0', name: screen?.name ?? '', file: 'screens/welcome-view.json' },
      state: null,
      selection: selection.map((id) => ({ id, member: 'Button' })),
      canvas: [],
    }
  }
}

/** The window Studio opens, played over HTTP: the hello, the stream, Studio's answers. */
async function studioWindow(code: string, studio: StandInStudio, origin = STUDIO) {
  const read = readConnectionCode(code)
  if (read === null) throw new Error(`${code} is not a code`)
  const hello = await post(read.port, '/hello', { code: read.secret, origin })
  if (hello.status !== 200) return { refused: JSON.parse(hello.text) as { refused: string } }
  const { token } = JSON.parse(hello.text) as { token: string }
  const send = (message: unknown) => post(read.port, '/send', { token, message })

  let opened = () => {}
  const open = new Promise<void>((done) => (opened = done))
  const stream = httpRequest(
    {
      host: '127.0.0.1',
      port: read.port,
      path: '/stream',
      method: 'POST',
      headers: { host: `127.0.0.1:${read.port}`, 'content-type': 'application/json' },
    },
    (response) => {
      opened()
      let buffered = ''
      response.setEncoding('utf8')
      response.on('data', (chunk: string) => {
        buffered += chunk
        const lines = buffered.split('\n')
        buffered = lines.pop() ?? ''
        for (const line of lines) {
          if (line === '') continue
          const message = JSON.parse(line) as { kind: string; id: string; request: LiveRequest }
          if (message.kind !== 'request') continue
          void send({ kind: 'answer', id: message.id, answer: studio.answer(message.request) })
        }
      })
    },
  )
  stream.on('error', () => undefined)
  stream.end(JSON.stringify({ token }))
  await open
  stops.push(() => void stream.destroy())
  return {
    token,
    show: (selection: string[] = []) => send({ kind: 'view', view: studio.view(selection) }),
    close: () => stream.destroy(),
  }
}

/** A server whose agent has connected, with the stand-in window joined to it. */
async function joined() {
  const server = await connect()
  const studio = new StandInStudio()
  const { code } = await server.json<{ code: string }>('connect_studio', { agent: 'Claude' })
  const window = await studioWindow(code, studio)
  if ('refused' in window) throw new Error(`refused: ${window.refused?.refused}`)
  await window.show()
  return { ...server, studio, window, code }
}

describe('which servers offer the live tools', () => {
  it('a server over stdio offers them, with a project and without', async () => {
    for (const project of [undefined, ROOT]) {
      const { client } = await connect(project === undefined ? {} : { project })
      const { tools } = await client.listTools()
      const names = tools.map((tool) => tool.name)
      expect(names).toEqual([
        ...(project === undefined ? READ_TOOL_NAMES : TOOL_NAMES),
        ...LIVE_TOOL_NAMES,
      ])
      expect(client.getInstructions()).toContain('call `connect_studio` and give them its code')
    }
  })

  it('a server started without them, as the tests and the one-shot caller are, does not', async () => {
    const { client } = await connect({ live: false })
    const { tools } = await client.listTools()
    for (const name of LIVE_TOOL_NAMES) expect(tools.map((tool) => tool.name)).not.toContain(name)
    expect(client.getInstructions()).not.toContain('connect_studio')
  })

  it('declares what each changes: the reads read, and the rest write no file', async () => {
    const { client } = await connect()
    const { tools } = await client.listTools()
    const annotations = new Map(tools.map((tool) => [tool.name, tool.annotations]))
    expect(annotations.get('get_studio_selection')?.readOnlyHint).toBe(true)
    expect(annotations.get('get_studio_project')?.readOnlyHint).toBe(true)
    expect(annotations.get('connect_studio')).toMatchObject({
      readOnlyHint: false,
      openWorldHint: false,
    })
    expect(annotations.get('apply_in_studio')).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    })
  })
})

describe('connecting', () => {
  it('answers a code for the designer, and the same code while it waits', async () => {
    const { json } = await connect()
    const first = await json<{ status: string; code: string; expires: string; next: string }>(
      'connect_studio',
      { agent: 'Claude' },
    )
    expect(first.status).toBe('waiting')
    expect(readConnectionCode(first.code)).not.toBeNull()
    expect(Date.parse(first.expires)).toBeGreaterThan(Date.now())
    expect(first.next).toContain('Connect an agent')
    const again = await json<{ code: string }>('connect_studio', { agent: 'Claude' })
    expect(again.code).toBe(first.code)
  })

  it('refuses to read or change anything before the designer types the code', async () => {
    const { call, json } = await connect()
    const none = await call('get_studio_selection')
    expect(none.isError).toBe(true)
    expect(none.text).toContain('Call connect_studio')

    const { code } = await json<{ code: string }>('connect_studio', { agent: 'Claude' })
    for (const [name, args] of [
      ['get_studio_selection', {}],
      ['get_studio_project', {}],
      ['apply_in_studio', { operations: [{ type: 'project.rename', name: 'X' }], label: 'Rename' }],
    ] as const) {
      const refused = await call(name, args)
      expect(refused.isError, name).toBe(true)
      expect(refused.text, name).toContain(`has not typed the code ${code}`)
    }
  })

  it('takes no window that answers with a wrong code', async () => {
    const { json, call } = await connect()
    const { code } = await json<{ code: string }>('connect_studio', { agent: 'Claude' })
    const wrong = code.slice(0, -1) + (code.endsWith('0') ? '1' : '0')
    const window = await studioWindow(wrong, new StandInStudio())
    expect(window).toEqual({ refused: { refused: 'code' } })
    expect((await call('get_studio_selection')).text).toContain('has not typed the code')
  })

  it('takes no window that speaks for another origin than Studio’s', async () => {
    const { json, call } = await connect()
    const { code } = await json<{ code: string }>('connect_studio', { agent: 'Claude' })
    const window = await studioWindow(code, new StandInStudio(), 'https://elsewhere.test')
    expect(window).toEqual({ refused: { refused: 'origin' } })
    expect((await call('get_studio_selection')).text).toContain('has not typed the code')
  })

  it('says the connection is on, rather than giving another code', async () => {
    const { json } = await joined()
    const answer = await json<{ status: string; agent: string; project: string }>(
      'connect_studio',
      { agent: 'Claude' },
    )
    expect(answer).toMatchObject({ status: 'connected', agent: 'Claude', project: 'Relay' })
  })
})

describe('reading what the designer points at', () => {
  it('reads the screen on show and the selection, and what changed since the last read', async () => {
    const { json, window } = await joined()
    const first = await json<LiveView & { changed: string[] }>('get_studio_selection')
    expect(first.screen?.id).toBe('scr_welcome0')
    expect(first.selection).toEqual([])
    expect(first.changed).toEqual(['project', 'selection'])

    await window.show(['n_start000'])
    await new Promise((done) => setTimeout(done, 20))
    const second = await json<LiveView & { changed: string[] }>('get_studio_selection')
    expect(second.selection).toEqual([{ id: 'n_start000', member: 'Button' }])
    expect(second.changed).toEqual(['project', 'selection'])
    const third = await json<{ changed: string[] }>('get_studio_selection')
    expect(third.changed).toEqual(['project'])
  })

  it('waits for the designer’s next selection when asked to', async () => {
    const { json, window } = await joined()
    await json('get_studio_selection')
    const waiting = json<LiveView>('get_studio_selection', { wait: true })
    await new Promise((done) => setTimeout(done, 30))
    await window.show(['n_hello000'])
    expect((await waiting).selection.map((item) => item.id)).toEqual(['n_hello000'])
  })

  it('stops waiting when the time is up, with the selection as it is', async () => {
    const { context } = await joined()
    const answer = await getStudioSelection(context, { wait: true }, 30)
    expect(answer.selection).toEqual([])
  })

  it('reads the project’s files, all or some, and counts the project read', async () => {
    const { json, studio } = await joined()
    const all = await json<{ project: string; revision: number; files: Record<string, unknown> }>(
      'get_studio_project',
    )
    expect(all.project).toBe('Relay')
    expect(all.revision).toBe(1)
    expect(Object.keys(all.files)).toContain('project.json')
    expect(Object.keys(all.files)).toContain('screens/welcome-view.json')
    const some = await json<{ files: Record<string, unknown> }>('get_studio_project', {
      paths: ['project.json'],
    })
    expect(Object.keys(some.files)).toEqual(['project.json'])
    expect(studio.asked.at(-1)).toEqual({ kind: 'project', paths: ['project.json'] })
    const selection = await json<{ changed: string[] }>('get_studio_selection')
    expect(selection.changed).toEqual(['selection'])
  })
})

describe('changing the project through Studio', () => {
  it('applies a lawful group as one step under the agent’s name', async () => {
    const { json, studio, window } = await joined()
    await json('get_studio_project')
    const answer = await json<{ ok: boolean; step: string; revision: number }>('apply_in_studio', {
      operations: [
        {
          type: 'element.setProp',
          screen: 'scr_welcome0',
          id: 'n_start000',
          name: 'label',
          value: 'Begin',
        },
      ],
      label: 'Rename the start button',
    })
    expect(answer).toMatchObject({ ok: true, revision: 2 })
    expect(answer.step).toMatch(/^hst_/)
    expect(studio.history.past.at(-1)?.label).toBe('Claude: Rename the start button')
    // The agent made the change, so the project it read stays read.
    await window.show()
    await new Promise((done) => setTimeout(done, 20))
    const read = await json<{ changed: string[] }>('get_studio_selection')
    expect(read.changed).toEqual(['selection'])
  })

  it('refuses a group the checker refuses, whole, with each fault', async () => {
    const { json, studio } = await joined()
    const answer = await json<{ ok: boolean; faults: { path: string; message: string }[] }>(
      'apply_in_studio',
      {
        operations: [
          {
            type: 'element.setProp',
            screen: 'scr_welcome0',
            id: 'n_start000',
            name: 'label',
            value: 'Begin',
          },
          {
            type: 'element.setProp',
            screen: 'scr_welcome0',
            id: 'n_start000',
            name: 'tone',
            value: 'purple',
          },
        ],
        label: 'Make the start button purple',
      },
    )
    expect(answer.ok).toBe(false)
    expect(answer.faults.length).toBeGreaterThan(0)
    expect(studio.history.past).toEqual([])
    expect(studio.revision).toBe(1)
  })

  it('refuses an operation that is not one before it reaches the project', async () => {
    const { json } = await joined()
    const answer = await json<{ ok: boolean; faults: { message: string }[] }>('apply_in_studio', {
      operations: [{ type: 'element.paint', colour: '#ff0000' }],
      label: 'Paint it red',
    })
    expect(answer.ok).toBe(false)
    expect(answer.faults[0]?.message).toContain('is not an operation')
  })

  it('refuses a group with no operations, or no label, at the schema', async () => {
    const { call } = await joined()
    expect((await call('apply_in_studio', { operations: [], label: 'Nothing' })).isError).toBe(true)
    expect(
      (await call('apply_in_studio', { operations: [{ type: 'project.rename' }], label: '' }))
        .isError,
    ).toBe(true)
  })
})

describe('ending', () => {
  it('ends when the designer closes the window, and says how to start again', async () => {
    const { call, window } = await joined()
    window.close()
    await new Promise((done) => setTimeout(done, 50))
    const answer = await call('get_studio_selection')
    expect(answer.isError).toBe(true)
    expect(answer.text).toContain('closed the window')
    expect(answer.text).toContain('Call connect_studio for a new code')
  })

  it('ends when the agent asks, and stops the bridge', async () => {
    const { json, call, code } = await joined()
    expect(await json('connect_studio', { end: true })).toMatchObject({ status: 'ended' })
    expect((await call('get_studio_selection')).text).toContain('Call connect_studio')
    const port = readConnectionCode(code)?.port ?? 0
    await expect(post(port, '/hello', {})).rejects.toThrow()
  })

  it('ends with the server', async () => {
    const { context, code } = await joined()
    await closeLive(context)
    const port = readConnectionCode(code)?.port ?? 0
    await expect(post(port, '/hello', {})).rejects.toThrow()
  })
})

describe('what the skill tells an agent', () => {
  it('lists every operation Studio takes, each once, and no other', () => {
    const reference = pluginFiles(registry).find((file) =>
      file.path.endsWith('/polymorph-screen/references/studio-live.md'),
    )
    expect(reference).toBeDefined()
    const listed = [...(reference?.contents ?? '').matchAll(/^\| `([a-z]+\.[a-zA-Z]+)` \|/gm)].map(
      ([, type]) => type,
    )
    expect([...listed].sort()).toEqual([...OPERATION_TYPES].sort())
  })
})
