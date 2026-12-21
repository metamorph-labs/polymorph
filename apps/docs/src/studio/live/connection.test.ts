import { LIVE_PROTOCOL } from '@polymorph/project'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { connect, type ConnectionEvents, type ConnectFailure, type EndedBy } from './connection'

/**
 * Studio's checks of what reaches it, with a stand-in for the page's window and the bridge's: which
 * window and origin it hears, what it sends and to whom, and how the connection fails or ends. The
 * browser test (`LiveConnection.test.tsx`) runs the same connection with the bridge's real window.
 */

const CODE = '52814-K7QM-3XRP'
const BRIDGE = 'http://127.0.0.1:52814'

interface Sent {
  message: Record<string, unknown>
  to: string
}

/** A stand-in for the window the bridge serves. */
function popupWindow() {
  const sent: Sent[] = []
  return {
    closed: false,
    sent,
    postMessage(message: Record<string, unknown>, to: string) {
      sent.push({ message, to })
    },
    close() {
      this.closed = true
    },
  }
}

/** A stand-in for Studio's own window: it opens the popup and hears the messages sent to it. */
function hostWindow(popup: ReturnType<typeof popupWindow> | null) {
  const listeners = new Map<string, Set<(event: unknown) => void>>()
  const opened: string[] = []
  return {
    opened,
    open(url: string) {
      opened.push(url)
      return popup
    },
    addEventListener(type: string, listener: (event: unknown) => void) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type)?.add(listener)
    },
    removeEventListener(type: string, listener: (event: unknown) => void) {
      listeners.get(type)?.delete(listener)
    },
    setTimeout: (run: () => void, ms: number) => setTimeout(run, ms),
    clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
    setInterval: (run: () => void, ms: number) => setInterval(run, ms),
    clearInterval: (id: ReturnType<typeof setInterval>) => clearInterval(id),
    /** A message as the browser delivers it, from `source` at `origin`. */
    deliver(source: unknown, origin: string, data: unknown) {
      for (const listener of listeners.get('message') ?? []) listener({ source, origin, data })
    },
    leave() {
      for (const listener of listeners.get('pagehide') ?? []) listener({})
    },
    listening: () => listeners.get('message')?.size ?? 0,
  }
}

/** What the connection told Studio. */
function heard() {
  const told = {
    connected: [] as string[],
    requests: [] as unknown[],
    failed: [] as ConnectFailure[],
    ended: [] as EndedBy[],
  }
  const events: ConnectionEvents = {
    connected: (agent) => told.connected.push(agent),
    request: (message) => told.requests.push(message),
    failed: (reason) => told.failed.push(reason),
    ended: (by) => told.ended.push(by),
  }
  return { told, events }
}

const live = (kind: string, fields: Record<string, unknown> = {}) => ({
  polymorph: 'live',
  kind,
  ...fields,
})

afterEach(() => {
  vi.useRealTimers()
})

function started(options: { readyWithin?: number; helloWithin?: number } = {}) {
  const popup = popupWindow()
  const host = hostWindow(popup)
  const { told, events } = heard()
  const connection = connect(CODE, events, {
    host: host as unknown as Window,
    watchEvery: 10,
    ...options,
  })
  if (typeof connection === 'string') throw new Error(connection)
  return { popup, host, told, connection }
}

/** A connection the bridge accepted. */
function joined() {
  const made = started()
  made.host.deliver(made.popup, BRIDGE, live('ready', { protocol: LIVE_PROTOCOL }))
  made.host.deliver(made.popup, BRIDGE, live('connected', { agent: 'Claude' }))
  return made
}

describe('opening', () => {
  it('opens the bridge’s page at the code’s port', () => {
    const { host, connection } = started()
    expect(host.opened).toEqual([`${BRIDGE}/`])
    expect(connection.port).toBe(52814)
    connection.close()
  })

  it('opens nothing for what is not a code', () => {
    const host = hostWindow(popupWindow())
    const { events } = heard()
    expect(connect('hello', events, { host: host as unknown as Window })).toBe('format')
    expect(host.opened).toEqual([])
  })

  it('says so when the browser blocks the window', () => {
    const { events } = heard()
    expect(connect(CODE, events, { host: hostWindow(null) as unknown as Window })).toBe('blocked')
  })
})

describe('the handshake', () => {
  it('sends the secret, and only to the bridge’s origin, once its window is ready', () => {
    const { popup, host, told, connection } = started()
    host.deliver(popup, BRIDGE, live('ready', { protocol: LIVE_PROTOCOL }))
    expect(popup.sent).toEqual([{ message: live('hello', { code: 'K7QM3XRP' }), to: BRIDGE }])
    host.deliver(popup, BRIDGE, live('connected', { agent: 'Claude' }))
    expect(told.connected).toEqual(['Claude'])
    connection.close()
  })

  it('hears no window but the one it opened, and no origin but the bridge’s', () => {
    const { popup, host, told, connection } = started()
    host.deliver({}, BRIDGE, live('ready', { protocol: LIVE_PROTOCOL }))
    host.deliver(popup, 'https://elsewhere.test', live('ready', { protocol: LIVE_PROTOCOL }))
    host.deliver(popup, 'http://127.0.0.1:52815', live('ready', { protocol: LIVE_PROTOCOL }))
    expect(popup.sent).toEqual([])
    host.deliver(popup, BRIDGE, live('ready', { protocol: LIVE_PROTOCOL }))
    host.deliver({}, BRIDGE, live('connected', { agent: 'Mallory' }))
    host.deliver(popup, 'https://elsewhere.test', live('connected', { agent: 'Mallory' }))
    expect(told.connected).toEqual([])
    connection.close()
  })

  it('refuses a bridge that speaks another version of the connection', () => {
    const { popup, host, told } = started()
    host.deliver(popup, BRIDGE, live('ready', { protocol: 'polymorph-live/0' }))
    expect(told.failed).toEqual(['version'])
    expect(popup.sent).toEqual([])
    expect(popup.closed).toBe(true)
  })

  it('says why the bridge refused the code, and closes its window', () => {
    for (const reason of ['code', 'expired', 'spent', 'connected', 'origin'] as const) {
      const { popup, host, told } = started()
      host.deliver(popup, BRIDGE, live('ready', { protocol: LIVE_PROTOCOL }))
      host.deliver(popup, BRIDGE, live('refused', { reason }))
      expect(told.failed).toEqual([reason])
      expect(popup.closed).toBe(true)
      expect(host.listening()).toBe(0)
    }
  })

  it('gives up on a window that never announces itself', async () => {
    const { popup, told } = started({ readyWithin: 20 })
    await vi.waitFor(() => expect(told.failed).toEqual(['unreachable']))
    expect(popup.closed).toBe(true)
  })

  it('gives up on a bridge that never answers the secret', async () => {
    const { popup, host, told } = started({ helloWithin: 20 })
    host.deliver(popup, BRIDGE, live('ready', { protocol: LIVE_PROTOCOL }))
    await vi.waitFor(() => expect(told.failed).toEqual(['unreachable']))
  })

  it('says the designer closed the window before it connected', async () => {
    const { popup, told } = started()
    popup.closed = true
    await vi.waitFor(() => expect(told.failed).toEqual(['closed']))
  })
})

describe('the connection', () => {
  it('passes on the agent’s requests, and nothing before it is connected', () => {
    const made = started()
    const request = { kind: 'request', id: 'r1', request: { kind: 'project' } }
    made.host.deliver(made.popup, BRIDGE, live('message', { message: request }))
    made.host.deliver(made.popup, BRIDGE, live('ready', { protocol: LIVE_PROTOCOL }))
    made.host.deliver(made.popup, BRIDGE, live('message', { message: request }))
    expect(made.told.requests).toEqual([])
    made.host.deliver(made.popup, BRIDGE, live('connected', { agent: 'Claude' }))
    made.host.deliver(made.popup, BRIDGE, live('message', { message: request }))
    made.host.deliver(made.popup, BRIDGE, live('message', { message: { kind: 'run', code: 'x' } }))
    expect(made.told.requests).toEqual([request])
    made.connection.close()
  })

  it('sends Studio’s messages to the bridge’s origin only once connected', () => {
    const made = started()
    const view = { kind: 'view', view: {} } as never
    made.connection.send(view)
    expect(made.popup.sent).toEqual([])
    made.host.deliver(made.popup, BRIDGE, live('ready', { protocol: LIVE_PROTOCOL }))
    made.host.deliver(made.popup, BRIDGE, live('connected', { agent: 'Claude' }))
    made.connection.send(view)
    expect(made.popup.sent.at(-1)).toEqual({ message: live('send', { message: view }), to: BRIDGE })
    made.connection.close()
  })

  it('ends when the agent ends it', () => {
    const { popup, host, told } = joined()
    host.deliver(popup, BRIDGE, live('closed', { by: 'agent' }))
    expect(told.ended).toEqual(['agent'])
    expect(host.listening()).toBe(0)
  })

  it('ends when the designer closes the window', async () => {
    const { popup, told } = joined()
    popup.closed = true
    await vi.waitFor(() => expect(told.ended).toEqual(['window']))
  })

  it('says goodbye and closes the window when Studio ends it', () => {
    const { popup, told, connection } = joined()
    connection.close()
    expect(popup.sent.at(-1)).toEqual({ message: live('bye'), to: BRIDGE })
    expect(popup.closed).toBe(true)
    expect(told.ended).toEqual(['studio'])
  })

  it('says goodbye and closes the window when Studio’s page goes away', () => {
    const { popup, host } = joined()
    host.leave()
    expect(popup.sent.at(-1)).toEqual({ message: live('bye'), to: BRIDGE })
    expect(popup.closed).toBe(true)
    expect(host.listening()).toBe(0)
  })
})
