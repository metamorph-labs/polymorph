import { request as httpRequest } from 'node:http'

import { LIVE_PROTOCOL, readConnectionCode, type LiveView } from '@polymorph/project'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BridgeError, sameSecret, startBridge, type Bridge, type BridgeOptions } from './bridge'

/**
 * The bridge's own laws, over real HTTP on the loopback address: the page it serves and the
 * headers it carries, the handshake and each of its refusals, the stream that carries the agent's
 * requests, Studio's answers and views, and how the connection ends. Each test stops the bridges
 * it starts.
 */

const STUDIO = 'https://studio.test'
const SECRET = 'K7QM3XRP'

const started: Bridge[] = []
afterEach(async () => {
  for (const bridge of started.splice(0)) await bridge.close('The test is over.')
})

async function bridge(options: Partial<BridgeOptions> = {}): Promise<Bridge> {
  const made = await startBridge({ agent: 'Claude', origins: [STUDIO], secret: SECRET, ...options })
  started.push(made)
  return made
}

interface Reply {
  status: number
  headers: Record<string, string | string[] | undefined>
  text: string
}

/** One request to the bridge, with every header as given: a browser's, or another program's. */
function call(
  port: number,
  path: string,
  options: { method?: string; headers?: Record<string, string>; body?: unknown } = {},
): Promise<Reply> {
  const body =
    options.body === undefined
      ? undefined
      : typeof options.body === 'string'
        ? options.body
        : JSON.stringify(options.body)
  return new Promise((resolve, reject) => {
    const sent = httpRequest(
      {
        host: '127.0.0.1',
        port,
        path,
        method: options.method ?? (body === undefined ? 'GET' : 'POST'),
        headers: {
          host: `127.0.0.1:${port}`,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...options.headers,
        },
      },
      (response) => {
        let text = ''
        response.setEncoding('utf8')
        response.on('data', (chunk: string) => (text += chunk))
        response.on('end', () =>
          resolve({ status: response.statusCode ?? 0, headers: response.headers, text }),
        )
      },
    )
    sent.on('error', reject)
    sent.end(body)
  })
}

/** The hello the window sends with the code the designer typed. */
const hello = (port: number, code = SECRET, origin = STUDIO) =>
  call(port, '/hello', { body: { code, origin } })

/** A connected bridge and its token. */
async function connected(options: Partial<BridgeOptions> = {}) {
  const made = await bridge(options)
  const reply = await hello(made.port)
  expect(reply.status).toBe(200)
  const { token } = JSON.parse(reply.text) as { token: string }
  return { bridge: made, token }
}

/** The stream the window opens, read line by line as the bridge writes it. */
function openStream(port: number, token: string) {
  const lines: unknown[] = []
  let closed = false
  let notify = () => {}
  let opened = () => {}
  const open = new Promise<void>((resolve) => (opened = resolve))
  const sent = httpRequest(
    {
      host: '127.0.0.1',
      port,
      path: '/stream',
      method: 'POST',
      headers: { host: `127.0.0.1:${port}`, 'content-type': 'application/json' },
    },
    (response) => {
      opened()
      let buffered = ''
      response.setEncoding('utf8')
      response.on('data', (chunk: string) => {
        buffered += chunk
        const parts = buffered.split('\n')
        buffered = parts.pop() ?? ''
        for (const part of parts) if (part !== '') lines.push(JSON.parse(part))
        notify()
      })
      response.on('end', () => {
        closed = true
        notify()
      })
    },
  )
  // A stream cut off by the test, or by the bridge as it stops, is not a fault of the test.
  sent.on('error', () => undefined)
  sent.end(JSON.stringify({ token }))
  return {
    /** Resolves once the bridge has opened the stream. */
    open,
    lines,
    closed: () => closed,
    /** Resolves once a line arrives that `found` accepts. */
    async next(found: (line: unknown) => boolean) {
      while (!lines.some(found)) {
        await new Promise<void>((resolve) => (notify = resolve))
      }
      return lines.find(found)
    },
    cut: () => sent.destroy(),
  }
}

const VIEW: LiveView = {
  project: 'Ledger',
  revision: 1,
  writable: true,
  area: 'screens',
  screen: { id: 'scr_aaaaaaaa', name: 'SignIn', file: 'screens/sign-in.json' },
  state: null,
  selection: [{ id: 'n_bbbbbbbb', member: 'Button', props: { label: 'Sign in' } }],
  canvas: [],
}

describe('the page the window opens', () => {
  it('is served on the loopback address with a code that names its port', async () => {
    const made = await bridge()
    expect(readConnectionCode(made.code)).toEqual({ port: made.port, secret: SECRET })
    const reply = await call(made.port, '/')
    expect(reply.status).toBe(200)
    expect(reply.headers['content-type']).toBe('text/html; charset=utf-8')
    expect(reply.text).toContain('Connecting Studio to your agent')
    expect(reply.text).toContain(
      JSON.stringify({ agent: 'Claude', origins: [STUDIO], protocol: LIVE_PROTOCOL }),
    )
  })

  it('runs only its own script and style, under a fresh nonce, in no frame', async () => {
    const made = await bridge()
    const [first, second] = [await call(made.port, '/'), await call(made.port, '/')]
    const policy = String(first.headers['content-security-policy'])
    const nonce = /'nonce-([^']+)'/.exec(policy)?.[1]
    expect(nonce).toBeDefined()
    expect(policy).toContain("default-src 'none'")
    expect(policy).toContain("connect-src 'self'")
    expect(policy).toContain("frame-ancestors 'none'")
    expect(first.text).toContain(`<script nonce="${nonce}">`)
    expect(second.headers['content-security-policy']).not.toBe(policy)
    expect(first.headers['cache-control']).toBe('no-store')
    // The window needs its opener, which this header would cut off.
    expect(first.headers['cross-origin-opener-policy']).toBeUndefined()
  })

  it('keeps a name that could end its script inside the script', async () => {
    const made = await bridge({ agent: '</script><script>alert(1)</script>' })
    const reply = await call(made.port, '/')
    expect(reply.text.match(/<\/script>/g)).toHaveLength(2)
  })
})

describe('the handshake', () => {
  it('answers the right code from Studio’s origin with a token and the agent’s name', async () => {
    const made = await bridge()
    expect(made.status()).toBe('waiting')
    const reply = await hello(made.port, SECRET)
    expect(reply.status).toBe(200)
    const answer = JSON.parse(reply.text) as { token: string; agent: string }
    expect(answer.agent).toBe('Claude')
    expect(answer.token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(made.status()).toBe('connected')
  })

  it('refuses a wrong code, and spends the code after five', async () => {
    const made = await bridge()
    for (let attempt = 1; attempt < 5; attempt += 1) {
      const reply = await hello(made.port, 'AAAAAAAA')
      expect(reply.status).toBe(403)
      expect(JSON.parse(reply.text)).toEqual({ refused: 'code' })
    }
    expect(JSON.parse((await hello(made.port, 'AAAAAAAA')).text)).toEqual({ refused: 'spent' })
    expect(made.status()).toBe('ended')
    expect(made.ending()).toContain('code is spent')
    // The right code no longer works.
    expect(JSON.parse((await hello(made.port, SECRET)).text)).toEqual({ refused: 'spent' })
  })

  it('refuses a code once it has expired', async () => {
    let clock = 1_000
    const made = await bridge({ now: () => clock, lifetime: 60_000 })
    clock += 60_001
    expect(made.expired()).toBe(true)
    const reply = await hello(made.port, SECRET)
    expect(reply.status).toBe(403)
    expect(JSON.parse(reply.text)).toEqual({ refused: 'expired' })
    expect(made.status()).toBe('waiting')
  })

  it('refuses a code sent for an origin that is not Studio’s, and counts it', async () => {
    const made = await bridge({ tries: 2 })
    const reply = await hello(made.port, SECRET, 'https://elsewhere.test')
    expect(reply.status).toBe(403)
    expect(JSON.parse(reply.text)).toEqual({ refused: 'origin' })
    expect(made.status()).toBe('waiting')
    await hello(made.port, SECRET, 'https://elsewhere.test')
    expect(made.status()).toBe('ended')
  })

  it('refuses a second hello once connected', async () => {
    const { bridge: made } = await connected()
    expect(JSON.parse((await hello(made.port)).text)).toEqual({ refused: 'connected' })
  })

  it('compares secrets of any length, in a time that does not depend on them', () => {
    expect(sameSecret(SECRET, SECRET)).toBe(true)
    expect(sameSecret('K7QM3XRQ', SECRET)).toBe(false)
    expect(sameSecret('', SECRET)).toBe(false)
    expect(sameSecret('K7QM3XRPK7QM3XRP', SECRET)).toBe(false)
  })
})

describe('what the bridge refuses before it reads a request', () => {
  it('refuses a request whose host is not the bridge’s address, as a renamed page sends', async () => {
    const made = await bridge()
    for (const host of [`localhost:${made.port}`, `studio.test:${made.port}`, '127.0.0.1']) {
      expect((await call(made.port, '/', { headers: { host } })).status, host).toBe(403)
      const reply = await call(made.port, '/hello', {
        headers: { host },
        body: { code: SECRET, origin: STUDIO },
      })
      expect(reply.status, host).toBe(403)
    }
    expect(made.status()).toBe('waiting')
  })

  it('refuses a request a page of another origin sends, with the right code', async () => {
    const made = await bridge()
    for (const origin of [STUDIO, 'https://elsewhere.test', 'null']) {
      const reply = await call(made.port, '/hello', {
        headers: { origin },
        body: { code: SECRET, origin: STUDIO },
      })
      expect(reply.status, origin).toBe(403)
      expect(reply.headers['access-control-allow-origin']).toBeUndefined()
    }
    expect(made.status()).toBe('waiting')
  })

  it('answers no preflight, so a page elsewhere cannot send JSON at all', async () => {
    const made = await bridge()
    const reply = await call(made.port, '/hello', {
      method: 'OPTIONS',
      headers: {
        origin: 'https://elsewhere.test',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type',
      },
    })
    expect(reply.status).toBe(403)
    expect(reply.headers['access-control-allow-origin']).toBeUndefined()
    expect(reply.headers['access-control-allow-headers']).toBeUndefined()
  })

  it('refuses a body that is not JSON, as a form or a beacon of text sends it', async () => {
    const made = await bridge()
    const reply = await call(made.port, '/hello', {
      headers: { 'content-type': 'text/plain' },
      body: JSON.stringify({ code: SECRET, origin: STUDIO }),
    })
    expect(reply.status).toBe(415)
    expect((await call(made.port, '/hello', { body: 'not json' })).status).toBe(400)
    expect(made.status()).toBe('waiting')
  })

  it('refuses a handshake too large to be one', async () => {
    const made = await bridge()
    const reply = await call(made.port, '/hello', {
      body: { code: SECRET, origin: STUDIO, padding: 'x'.repeat(8 * 1024) },
    })
    expect(reply.status).toBe(413)
    expect(made.status()).toBe('waiting')
  })

  it('refuses every other route without the token the handshake gave', async () => {
    const { bridge: made, token } = await connected()
    for (const path of ['/stream', '/send', '/bye']) {
      expect((await call(made.port, path, { body: {} })).status, path).toBe(403)
      expect((await call(made.port, path, { body: { token: `${token}x` } })).status, path).toBe(403)
    }
    expect(made.status()).toBe('connected')
  })
})

describe('the connection', () => {
  it('carries a request to Studio and Studio’s answer back', async () => {
    const { bridge: made, token } = await connected()
    const stream = openStream(made.port, token)
    const asked = made.ask({ kind: 'project' })
    const line = (await stream.next(() => true)) as { kind: string; id: string; request: unknown }
    expect(line).toEqual({ kind: 'request', id: 'r1', request: { kind: 'project' } })

    const reply = await call(made.port, '/send', {
      body: {
        token,
        message: {
          kind: 'answer',
          id: line.id,
          answer: { kind: 'project', revision: 1, files: { 'project.json': {} }, assets: [] },
        },
      },
    })
    expect(reply.status).toBe(204)
    expect(await asked).toEqual({
      kind: 'project',
      revision: 1,
      files: { 'project.json': {} },
      assets: [],
    })
  })

  it('keeps a request sent before the stream opens until it does', async () => {
    const { bridge: made, token } = await connected()
    void made.ask({ kind: 'project' }).catch(() => undefined)
    const stream = openStream(made.port, token)
    expect(await stream.next(() => true)).toMatchObject({ kind: 'request', id: 'r1' })
  })

  it('refuses a message from Studio that is not one', async () => {
    const { bridge: made, token } = await connected()
    const reply = await call(made.port, '/send', {
      body: { token, message: { kind: 'run', code: 'alert(1)' } },
    })
    expect(reply.status).toBe(400)
  })

  it('keeps the view Studio sends, and wakes a reader waiting for the next', async () => {
    const { bridge: made, token } = await connected()
    expect(made.view()).toBeNull()
    const waiting = made.nextView(made.views(), 5_000)
    await call(made.port, '/send', { body: { token, message: { kind: 'view', view: VIEW } } })
    expect(await waiting).toBe(true)
    expect(made.view()).toEqual(VIEW)
    expect(await made.nextView(made.views(), 10)).toBe(false)
  })

  it('says when Studio does not answer in time', async () => {
    const { bridge: made, token } = await connected({ answerWithin: 50 })
    openStream(made.port, token)
    await expect(made.ask({ kind: 'project' })).rejects.toThrow(/did not answer within/)
  })

  it('ends when the window closes, and refuses what was still asked', async () => {
    const { bridge: made, token } = await connected()
    const stream = openStream(made.port, token)
    const asked = made.ask({ kind: 'project' })
    await stream.next(() => true)
    stream.cut()
    await expect(asked).rejects.toBeInstanceOf(BridgeError)
    expect(made.status()).toBe('ended')
    expect(made.ending()).toContain('closed the window')
    await expect(made.ask({ kind: 'project' })).rejects.toThrow(/closed the window/)
  })

  it('closes at once after the window has gone', async () => {
    const { bridge: made, token } = await connected()
    const stream = openStream(made.port, token)
    await stream.open
    stream.cut()
    await vi.waitFor(() => expect(made.status()).toBe('ended'))
    const started = performance.now()
    await made.close('The agent stopped.')
    expect(performance.now() - started).toBeLessThan(500)
  })

  it('ends when Studio says goodbye', async () => {
    const { bridge: made, token } = await connected()
    const stream = openStream(made.port, token)
    await stream.open
    expect((await call(made.port, '/bye', { body: { token } })).status).toBe(204)
    expect(made.status()).toBe('ended')
    expect(made.ending()).toContain('ended the connection in Studio')
    await stream.next((line) => (line as { kind: string }).kind === 'bye')
  })

  it('tells the window when the agent’s end closes, and stops listening', async () => {
    const { bridge: made, token } = await connected()
    const stream = openStream(made.port, token)
    await stream.open
    await made.close('The agent ended the connection.')
    await stream.next((line) => (line as { kind: string }).kind === 'bye')
    expect(stream.lines.at(-1)).toEqual({ kind: 'bye', reason: 'The agent ended the connection.' })
    await expect(call(made.port, '/')).rejects.toThrow()
  })

  it('refuses to ask before Studio has connected', async () => {
    const made = await bridge()
    await expect(made.ask({ kind: 'project' })).rejects.toThrow('Studio is not connected yet.')
  })
})
