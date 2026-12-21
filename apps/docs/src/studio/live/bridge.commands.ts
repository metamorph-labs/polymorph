import { createJiti } from 'jiti'

/**
 * Browser commands that start and drive the MCP server's bridge (`packages/mcp/src/bridge.ts`)
 * for Studio's live connection test, from the test runner's own process. A test in the browser
 * starts a bridge, types its code into Studio, and asks it what the agent asks, as the agent's
 * tools do; the bridge's page, its window and its checks are the ones the server serves.
 *
 * The bridge is loaded on the first command, through jiti, because the runner's configuration
 * imports this module before any TypeScript of the workspace can be loaded. Every bridge a test
 * starts is stopped by `liveBridgeCloseAll`, which the test calls after each case.
 */

/** What the test reads of a bridge. */
interface Bridge {
  port: number
  code: string
  status(): 'waiting' | 'connected' | 'ended'
  ending(): string | null
  view(): unknown
  views(): number
  nextView(seen: number, within: number): Promise<boolean>
  ask(request: unknown): Promise<unknown>
  close(reason: string): Promise<void>
}

interface BridgeModule {
  startBridge(options: {
    agent: string
    origins: readonly string[]
    answerWithin?: number
  }): Promise<Bridge>
}

const BRIDGE = new URL('../../../../../packages/mcp/src/bridge.ts', import.meta.url)

let loaded: Promise<BridgeModule> | undefined
const bridges = new Map<number, Bridge>()

function bridgeModule(): Promise<BridgeModule> {
  loaded ??= createJiti(import.meta.url).import<BridgeModule>(BRIDGE.href)
  return loaded
}

function bridgeAt(port: number): Bridge {
  const bridge = bridges.get(port)
  if (bridge === undefined) throw new Error(`No bridge the test started listens on ${port}.`)
  return bridge
}

export const liveBridgeCommands = {
  /** Starts a bridge for the agent `agent` that takes Studio's window from `origins`. */
  async liveBridgeStart(_context: unknown, agent: string, origins: string[]) {
    const { startBridge } = await bridgeModule()
    const bridge = await startBridge({ agent, origins, answerWithin: 5_000 })
    bridges.set(bridge.port, bridge)
    return { port: bridge.port, code: bridge.code }
  },

  /** Where the connection stands, and why it ended. */
  liveBridgeStatus(_context: unknown, port: number) {
    const bridge = bridgeAt(port)
    return { status: bridge.status(), ending: bridge.ending(), views: bridge.views() }
  },

  /** The view Studio sent after the first `seen`, once it has, or the last within `within`. */
  async liveBridgeView(_context: unknown, port: number, seen: number, within = 5_000) {
    const bridge = bridgeAt(port)
    if (bridge.views() <= seen) await bridge.nextView(seen, within)
    return { view: bridge.view(), views: bridge.views() }
  },

  /** Asks Studio what the agent's tools ask, and answers Studio's answer or the bridge's refusal. */
  async liveBridgeAsk(_context: unknown, port: number, request: unknown) {
    try {
      return { answer: await bridgeAt(port).ask(request) }
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) }
    }
  },

  /** Ends the connection from the agent's side; the bridge's status stays readable. */
  async liveBridgeClose(_context: unknown, port: number) {
    await bridgeAt(port).close('Your agent ended the connection.')
  },

  /** Stops every bridge a test started. */
  async liveBridgeCloseAll() {
    const all = [...bridges.values()]
    bridges.clear()
    await Promise.all(all.map((bridge) => bridge.close('The test is over.')))
  },
}
