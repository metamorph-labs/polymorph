import {
  agentName,
  bridgeOrigin,
  isAgentMessage,
  LIVE_PROTOCOL,
  readConnectionCode,
  type AgentMessage,
  type StudioMessage,
} from '@polymorph/project'

/**
 * Studio's end of the live connection to a designer's agent, with no React in it.
 *
 * The agent's MCP server listens on the designer's computer, on the loopback address, and gives
 * the agent a code: the server's port and a secret (`connectionCode` in `@polymorph/project`).
 * Studio opens the server's page in a small window, from the designer's own press, and the two
 * talk with `postMessage`. A page on a public site cannot reach a server on the designer's
 * computer in every browser, and the window, whose page that computer serves, can.
 *
 * What Studio checks, in the order a message meets it:
 * - It takes a message only from the window it opened (`event.source`), and only when that
 *   window's origin is the bridge's own address, `http://127.0.0.1:<port>`.
 * - It sends the secret only to that origin, so a window that has been sent elsewhere receives
 *   nothing.
 * - It takes a request from the agent only once the bridge has accepted the secret, and only a
 *   request the project core reads as one (`isAgentMessage`).
 *
 * The connection ends when the window closes, when the agent ends it, when the designer ends it
 * in Studio, and when Studio's page goes away; each side tells the other.
 */

/** Why a connection could not be made, as the dialog explains it to the designer. */
export type ConnectFailure =
  /** The code is not one an agent gives. */
  | 'format'
  /** The browser blocked the window. */
  | 'blocked'
  /** The window did not answer: no server listens at the code's port, or it is not the bridge. */
  | 'unreachable'
  /** The agent's server speaks another version of the connection: its tools are on another release. */
  | 'version'
  /** The designer closed the window before the connection was made. */
  | 'closed'
  /** The bridge refused the secret. */
  | 'code'
  /** The code is older than its lifetime. */
  | 'expired'
  /** The code was typed wrong too many times, or used already. */
  | 'spent'
  /** Another Studio is already connected to the agent. */
  | 'connected'
  /** The bridge does not take this Studio's origin. */
  | 'origin'

/** Who ended a connection that was made. */
export type EndedBy = 'agent' | 'studio' | 'window'

/** What a connection tells Studio as it goes. */
export interface ConnectionEvents {
  connected(agent: string): void
  request(message: Extract<AgentMessage, { kind: 'request' }>): void
  failed(reason: ConnectFailure): void
  ended(by: EndedBy): void
}

export interface LiveConnection {
  /** The port of the agent's server, from the code. */
  readonly port: number
  /** Sends Studio's view, or its answer to a request. */
  send(message: StudioMessage): void
  /** Ends the connection from Studio's side and closes the window. */
  close(): void
}

export interface ConnectOptions {
  /** The page's window, which opens the bridge's; the test's own by default. */
  host?: Window
  /** How long the window has to load and announce itself, in milliseconds. */
  readyWithin?: number
  /** How long the bridge has to answer the secret, in milliseconds. */
  helloWithin?: number
  /** How often Studio checks that the window is still open, in milliseconds. */
  watchEvery?: number
}

const REFUSALS: readonly ConnectFailure[] = ['code', 'expired', 'spent', 'connected', 'origin']

/** The window's name, with the port after it, so each connection has a window of its own. */
const WINDOW_NAME = 'polymorph-agent'
const WINDOW_FEATURES = 'popup,width=440,height=280'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Opens the window to the agent's server named by `code` and connects through it, or answers why
 * it cannot start. It must run in the handler of the designer's press, because a browser opens a
 * window only then.
 */
export function connect(
  code: string,
  events: ConnectionEvents,
  options: ConnectOptions = {},
): LiveConnection | ConnectFailure {
  const read = readConnectionCode(code)
  if (read === null) return 'format'
  const host = options.host ?? window
  const origin = bridgeOrigin(read.port)
  const opened = host.open(`${origin}/`, `${WINDOW_NAME}-${read.port}`, WINDOW_FEATURES)
  if (opened === null) return 'blocked'
  const popup: Window = opened

  let phase: 'opening' | 'greeting' | 'connected' | 'over' = 'opening'
  let timer = host.setTimeout(() => fail('unreachable'), options.readyWithin ?? 15_000)

  const post = (kind: string, fields: Record<string, unknown> = {}) => {
    if (!popup.closed) popup.postMessage({ polymorph: 'live', kind, ...fields }, origin)
  }

  function finish() {
    phase = 'over'
    host.clearTimeout(timer)
    host.clearInterval(watch)
    host.removeEventListener('message', onMessage)
    host.removeEventListener('pagehide', onLeave)
  }

  function fail(reason: ConnectFailure) {
    if (phase === 'over') return
    finish()
    popup.close()
    events.failed(reason)
  }

  function end(by: EndedBy) {
    if (phase === 'over') return
    finish()
    events.ended(by)
  }

  function onMessage(event: MessageEvent) {
    if (event.source !== popup || event.origin !== origin) return
    const data: unknown = event.data
    if (!isRecord(data) || data['polymorph'] !== 'live') return
    switch (data['kind']) {
      case 'ready':
        if (phase !== 'opening') return
        if (data['protocol'] !== LIVE_PROTOCOL) {
          fail('version')
          return
        }
        phase = 'greeting'
        host.clearTimeout(timer)
        timer = host.setTimeout(() => fail('unreachable'), options.helloWithin ?? 10_000)
        post('hello', { code: read?.secret })
        return
      case 'refused': {
        if (phase !== 'greeting') return
        const reason = REFUSALS.find((known) => known === data['reason'])
        fail(reason ?? 'unreachable')
        return
      }
      case 'connected':
        if (phase !== 'greeting') return
        phase = 'connected'
        host.clearTimeout(timer)
        events.connected(agentName(typeof data['agent'] === 'string' ? data['agent'] : undefined))
        return
      case 'message': {
        const message = data['message']
        if (phase === 'connected' && isAgentMessage(message) && message.kind === 'request') {
          events.request(message)
        }
        return
      }
      case 'closed': {
        if (phase === 'connected') {
          end(data['by'] === 'agent' ? 'agent' : data['by'] === 'studio' ? 'studio' : 'window')
        } else fail('unreachable')
        return
      }
    }
  }

  /** Studio's page is going away: the connection ends with it, and so does the window. */
  function onLeave() {
    if (phase === 'connected') post('bye')
    finish()
    popup.close()
  }

  const watch = host.setInterval(() => {
    if (!popup.closed) return
    if (phase === 'connected') end('window')
    else fail('closed')
  }, options.watchEvery ?? 500)

  host.addEventListener('message', onMessage)
  host.addEventListener('pagehide', onLeave)

  return {
    port: read.port,
    send(message) {
      if (phase === 'connected') post('send', { message })
    },
    close() {
      if (phase === 'over') return
      const connected = phase === 'connected'
      if (connected) post('bye')
      finish()
      popup.close()
      if (connected) events.ended('studio')
    },
  }
}
