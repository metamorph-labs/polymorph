import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'

import {
  bridgeOrigin,
  connectionCode,
  isStudioMessage,
  LIVE_LIMITS,
  LIVE_PROTOCOL,
  newSecret,
  type AgentMessage,
  type LiveAnswer,
  type LiveRequest,
  type LiveView,
} from '@polymorph/project'

import { bridgePage, bridgePolicy } from './bridge-page'

/**
 * The bridge: a web server on the designer's computer that joins their agent to Studio.
 *
 * The MCP server starts it when the agent asks to connect (`live.ts`). It listens on the loopback
 * address, `127.0.0.1`, on a port the system picks, so nothing off the computer reaches it. It
 * serves one page, the window Studio opens (`bridge-page.ts`), and answers that window's requests:
 *
 * - `POST /hello` with the code the designer typed. The secret is compared with the bridge's own
 *   in constant time, after both are hashed to one length, so how long a refusal takes says
 *   nothing about the secret. A code lasts `LIVE_LIMITS.codeLifetime` and is spent by its first
 *   use; `LIVE_LIMITS.tries` wrong codes spend it too. A right one is answered with a token, a
 *   random 256 bits, which every later request carries.
 * - `POST /stream`, which stays open and carries the agent's requests to Studio, a JSON message a
 *   line. When it closes, the window is gone, and the connection ends.
 * - `POST /send`, Studio's answers and what it shows, and `POST /bye`, Studio ending the connection.
 *
 * A request is refused before it is read unless its `Host` is the bridge's own address, which a
 * page that renamed itself to this computer (DNS rebinding) cannot send, and unless its `Origin`,
 * when it has one, is the bridge's own. A `POST` must be `application/json`, which a page on
 * another origin cannot send without asking first, and the bridge answers no such question: no
 * response carries an `Access-Control-Allow-*` header. So only the window the bridge serves, or a
 * program on this computer that holds the code, gets past `/hello`.
 *
 * The bridge writes no file, and keeps nothing once it closes. It never holds the process open on
 * its own: its server and sockets are unreferenced, and the MCP server closes it when its client
 * has gone (`stdio.ts`).
 */

export interface BridgeOptions {
  /** The agent's name, as Studio shows it (`agentName`). */
  agent: string
  /** The origins of Studio the window takes messages from. */
  origins: readonly string[]
  /** How long the code lasts, in milliseconds. */
  lifetime?: number
  /** How many wrong codes spend the code. */
  tries?: number
  /** How long Studio has to answer a request, in milliseconds. */
  answerWithin?: number
  /** The clock, in milliseconds. */
  now?: () => number
  /** The secret of the code; a fresh one when left out. */
  secret?: string
}

/** Where the connection is: the code given and not yet typed, joined, or over. */
export type BridgeStatus = 'waiting' | 'connected' | 'ended'

/** Why a request to Studio got no answer, in a sentence for the agent. */
export class BridgeError extends Error {}

export interface Bridge {
  readonly port: number
  /** The code the designer types into Studio. */
  readonly code: string
  readonly agent: string
  /** When the code stops working, in milliseconds since the epoch. */
  readonly expires: number
  status(): BridgeStatus
  /** Whether the code has expired before anyone typed it. */
  expired(): boolean
  /** Why the connection ended, in a sentence for the agent; absent while it has not. */
  ending(): string | undefined
  /** What Studio shows, as it last said; `null` before it has said. */
  view(): LiveView | null
  /** Counts the views Studio has sent. */
  views(): number
  /**
   * Waits until Studio has sent more than `seen` views, or `within` milliseconds pass, or the
   * connection ends. Resolves whether a new view came.
   */
  nextView(seen: number, within: number): Promise<boolean>
  /** Asks Studio, and resolves its answer. Rejects with a `BridgeError` when none comes. */
  ask(request: LiveRequest): Promise<LiveAnswer>
  /** Ends the connection, if it is on, and stops the server. */
  close(reason: string): Promise<void>
}

/** How much a request may carry: a little for the handshake, a project's files for an answer. */
const SMALL_BODY = 4 * 1024
const LARGE_BODY = 32 * 1024 * 1024

/** How often the stream sends an empty line, so a socket that died is found. */
const HEARTBEAT = 15_000

/** Why a hello is refused, as the window tells Studio. */
type Refusal = 'code' | 'expired' | 'spent' | 'connected' | 'origin'

const digest = (text: string) => createHash('sha256').update(text, 'utf8').digest()

/** Whether two texts are the same, in a time that does not depend on where they differ. */
export function sameSecret(given: string, held: string): boolean {
  return timingSafeEqual(digest(given), digest(held))
}

/** Starts a bridge on a free port of the loopback address. */
export async function startBridge(options: BridgeOptions): Promise<Bridge> {
  const now = options.now ?? Date.now
  const lifetime = options.lifetime ?? LIVE_LIMITS.codeLifetime
  const allowed = options.tries ?? LIVE_LIMITS.tries
  const answerWithin = options.answerWithin ?? 30_000
  const secret = options.secret ?? newSecret()
  const expires = now() + lifetime

  let port = 0
  let status: BridgeStatus = 'waiting'
  let ending: string | undefined
  let wrong = 0
  let token: string | null = null
  let stream: ServerResponse | null = null
  let heartbeat: ReturnType<typeof setInterval> | undefined
  let view: LiveView | null = null
  let views = 0
  let asked = 0
  const queued: string[] = []
  const pending = new Map<
    string,
    { resolve: (answer: LiveAnswer) => void; reject: (error: Error) => void; timer: NodeJS.Timeout }
  >()
  const waiters = new Set<() => void>()
  const sockets = new Set<Socket>()
  /** Resolves once the stream has sent its last line, after the connection ends. */
  let finished: Promise<void> = Promise.resolve()

  const wake = () => {
    for (const waiter of [...waiters]) waiter()
  }

  /** Sends a message down the stream, or keeps it until the stream opens. */
  const deliver = (message: AgentMessage) => {
    const line = `${JSON.stringify(message)}\n`
    if (stream === null) queued.push(line)
    else stream.write(line)
  }

  function end(reason: string) {
    if (status === 'ended') return
    status = 'ended'
    ending = reason
    if (heartbeat !== undefined) clearInterval(heartbeat)
    if (stream !== null) {
      const last = stream
      // The last line is written before the socket is cut, unless the window's side is gone: a
      // stream whose socket closed never finishes, so its close ends the wait too, and a socket
      // that neither finishes nor closes is cut after `BYE_WITHIN`.
      finished = new Promise((resolve) => {
        const done = () => resolve()
        last.once('close', done)
        setTimeout(done, BYE_WITHIN).unref()
        last.end(`${JSON.stringify({ kind: 'bye', reason } satisfies AgentMessage)}\n`, done)
      })
      stream = null
    }
    for (const [id, waiting] of pending) {
      clearTimeout(waiting.timer)
      waiting.reject(new BridgeError(reason))
      pending.delete(id)
    }
    wake()
  }

  const server = createServer((request, response) => {
    void handle(request, response).catch(() => {
      if (!response.headersSent) send(response, 400, { refused: 'request' })
      else response.end()
    })
  })

  async function handle(request: IncomingMessage, response: ServerResponse) {
    const own = bridgeOrigin(port)
    if (request.headers.host !== own.slice('http://'.length)) return send(response, 403, {})
    const origin = request.headers.origin
    if (origin !== undefined && origin !== own) return send(response, 403, {})

    if (request.method === 'GET' && request.url === '/') return page(response)
    if (request.method !== 'POST') return send(response, 405, {})
    if (!/^application\/json\b/.test(request.headers['content-type'] ?? '')) {
      return send(response, 415, {})
    }

    const body = await read(request, request.url === '/send' ? LARGE_BODY : SMALL_BODY)
    if (body === undefined) return send(response, 413, {})
    let parsed: Record<string, unknown>
    try {
      const value: unknown = JSON.parse(body)
      if (typeof value !== 'object' || value === null) return send(response, 400, {})
      parsed = value as Record<string, unknown>
    } catch {
      return send(response, 400, {})
    }

    if (request.url === '/hello') return hello(response, parsed)
    // Every other route carries the token the hello answered.
    if (
      token === null ||
      typeof parsed['token'] !== 'string' ||
      !sameSecret(parsed['token'], token)
    ) {
      return send(response, 403, {})
    }
    if (status !== 'connected') return send(response, 403, {})
    switch (request.url) {
      case '/stream':
        return open(response)
      case '/send':
        return received(response, parsed['message'])
      case '/bye':
        end('The designer ended the connection in Studio.')
        return send(response, 204)
      default:
        return send(response, 404, {})
    }
  }

  function hello(response: ServerResponse, body: Record<string, unknown>) {
    const refuse = (refused: Refusal) => send(response, 403, { refused })
    if (status === 'connected') return refuse('connected')
    if (status === 'ended') return refuse('spent')
    if (now() > expires) return refuse('expired')
    const code = typeof body['code'] === 'string' ? body['code'] : ''
    const origin = typeof body['origin'] === 'string' ? body['origin'] : ''
    // The window sends Studio's origin, which it checked; a request that names another did not
    // come from the window, and counts as a wrong code.
    const right = sameSecret(code, secret) && options.origins.includes(origin)
    if (!right) {
      wrong += 1
      if (wrong >= allowed) {
        end(
          `A wrong code was typed ${allowed} times, so the code is spent. Call connect_studio ` +
            'for a new one.',
        )
        return refuse('spent')
      }
      return refuse(options.origins.includes(origin) ? 'code' : 'origin')
    }
    token = randomBytes(32).toString('base64url')
    status = 'connected'
    return send(response, 200, { token, agent: options.agent })
  }

  function open(response: ServerResponse) {
    // One stream at a time: a second one replaces the first.
    if (stream !== null) stream.end()
    stream = response
    response.writeHead(200, {
      ...HEADERS,
      'Content-Type': 'application/x-ndjson; charset=utf-8',
    })
    response.flushHeaders()
    for (const line of queued.splice(0)) response.write(line)
    if (heartbeat === undefined) {
      heartbeat = setInterval(() => stream?.write('\n'), HEARTBEAT)
      heartbeat.unref()
    }
    // The response closes when the window's request is cut off: the window is gone.
    response.on('close', () => {
      if (stream === response) {
        stream = null
        end('The designer closed the window that joins Studio to you, so the connection ended.')
      }
    })
  }

  function received(response: ServerResponse, message: unknown) {
    if (!isStudioMessage(message)) return send(response, 400, {})
    if (message.kind === 'view') {
      view = message.view
      views += 1
      wake()
    } else {
      const waiting = pending.get(message.id)
      if (waiting !== undefined) {
        clearTimeout(waiting.timer)
        pending.delete(message.id)
        waiting.resolve(message.answer)
      }
    }
    return send(response, 204)
  }

  function page(response: ServerResponse) {
    const nonce = randomBytes(16).toString('base64')
    response.writeHead(200, {
      ...HEADERS,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': bridgePolicy(nonce),
    })
    response.end(
      bridgePage({
        agent: options.agent,
        origins: options.origins,
        protocol: LIVE_PROTOCOL,
        nonce,
      }),
    )
  }

  server.on('connection', (socket) => {
    sockets.add(socket)
    socket.unref()
    socket.on('close', () => sockets.delete(socket))
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject)
      resolve()
    })
  })
  server.unref()
  port = (server.address() as AddressInfo).port

  return {
    port,
    code: connectionCode(port, secret),
    agent: options.agent,
    expires,
    status: () => status,
    expired: () => status === 'waiting' && now() > expires,
    ending: () => ending,
    view: () => view,
    views: () => views,
    nextView(seen, within) {
      if (views > seen) return Promise.resolve(true)
      if (status === 'ended') return Promise.resolve(false)
      return new Promise((resolve) => {
        const timer = setTimeout(done, within)
        function done() {
          clearTimeout(timer)
          waiters.delete(done)
          resolve(views > seen)
        }
        waiters.add(done)
      })
    },
    ask(request) {
      if (status !== 'connected') {
        return Promise.reject(new BridgeError(ending ?? 'Studio is not connected yet.'))
      }
      asked += 1
      const id = `r${asked}`
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id)
          reject(
            new BridgeError(
              `Studio did not answer within ${Math.round(answerWithin / 1000)} seconds. Its tab ` +
                'may be closed or asleep.',
            ),
          )
        }, answerWithin)
        timer.unref()
        pending.set(id, { resolve, reject, timer })
        deliver({ kind: 'request', id, request })
      })
    },
    async close(reason) {
      end(reason)
      // The window reads the last line before its socket is cut.
      await finished
      await new Promise<void>((resolve) => {
        server.close(() => resolve())
        for (const socket of sockets) socket.destroy()
      })
    },
  }
}

/** How long closing the bridge waits for the window to take its last line, in milliseconds. */
const BYE_WITHIN = 1000

/** The headers every answer carries: never kept, never read as another type, never sent on. */
const HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
} as const

function send(response: ServerResponse, code: number, body?: Record<string, unknown>) {
  response.writeHead(
    code,
    body === undefined ? HEADERS : { ...HEADERS, 'Content-Type': 'application/json' },
  )
  response.end(body === undefined ? undefined : JSON.stringify(body))
}

/**
 * A request's body as text, or `undefined` when it runs past `limit` bytes. What is past the limit
 * is read and dropped, so the answer that refuses it reaches the sender.
 */
function read(request: IncomingMessage, limit: number): Promise<string | undefined> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    request.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size <= limit) chunks.push(chunk)
    })
    request.on('end', () =>
      resolve(size > limit ? undefined : Buffer.concat(chunks).toString('utf8')),
    )
    request.on('error', reject)
  })
}
