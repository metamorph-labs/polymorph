import type { LiveAnswer, LiveView } from '@polymorph/project'
import { toast, Toaster } from '@polymorph/react-ui'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { commands, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../registry'
import { installThemes } from '../../themes'
import { StudioProvider } from '../state/context'
import { createProjectStore } from '../state/project-store'
import type { Session } from '../state/session'
import { createViewStore } from '../state/view-store'
import { smallProject } from '../storage/project.fixture'
import { AgentIndicator } from './AgentIndicator'
import { AgentStepMark } from './AgentStepMark'
import { ConnectAgentDialog } from './ConnectAgentDialog'
import { liveSnapshot, openConnectDialog, resetLive } from './store'
import { useLiveAgent } from './useLiveAgent'

/**
 * The live connection end to end, in a browser: the MCP server's bridge, started in the test
 * runner's process (`bridge.commands.ts`), its page in a real window Studio opens, Studio's
 * checks of every message, and the answers the agent's tools read. The test plays the designer,
 * who types the code, and the agent, whose tools ask through the bridge.
 */

declare module 'vitest/browser' {
  interface BrowserCommands {
    liveBridgeStart(agent: string, origins: string[]): Promise<{ port: number; code: string }>
    liveBridgeStatus(
      port: number,
    ): Promise<{ status: 'waiting' | 'connected' | 'ended'; ending: string | null; views: number }>
    liveBridgeView(
      port: number,
      seen: number,
      within?: number,
    ): Promise<{ view: LiveView | null; views: number }>
    liveBridgeAsk(port: number, request: unknown): Promise<{ answer?: LiveAnswer; error?: string }>
    liveBridgeClose(port: number): Promise<void>
    liveBridgeCloseAll(): Promise<void>
  }
}

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(() => {
  installThemes()
})

afterEach(async () => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
  resetLive()
  toast.dismiss()
  await commands.liveBridgeCloseAll()
})

/** What Studio's page draws of the connection: its hook, the bar's mark and the dialog. */
function Live() {
  useLiveAgent()
  return (
    <>
      <AgentIndicator />
      <ConnectAgentDialog />
      <Toaster />
    </>
  )
}

/**
 * Studio with the small project open, and the connection's parts. The parts read only the
 * session's two stores, so the test hands in those and keeps no project in the browser's storage.
 */
function draw(): Pick<Session, 'store' | 'view'> {
  const store = createProjectStore({ registry: REGISTRY })
  store.open({ project: smallProject(), place: { kind: 'none' }, placeHolds: false })
  const session = { store, view: createViewStore() }
  host = document.createElement('main')
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => {
    drawn.render(
      <StudioProvider session={session as Session} registry={REGISTRY}>
        <Live />
      </StudioProvider>,
    )
  })
  return session
}

/** A button anywhere in the document, by its name. */
const button = (name: string) =>
  [...document.querySelectorAll('button')].find(
    (candidate) => candidate.textContent === name || candidate.getAttribute('aria-label') === name,
  )

/** The designer opens the dialog, types the code and presses Connect. */
async function typeCode(code: string) {
  flushSync(() => openConnectDialog())
  const field = await vi.waitFor(() => {
    const input = document.querySelector<HTMLInputElement>('[role="dialog"] input')
    if (input === null) throw new Error('The dialog has no field yet.')
    return input
  })
  await userEvent.type(field, code)
  await userEvent.click(button('Connect')!)
}

/** A bridge for an agent called Claude, which takes this page's origin. */
const start = () => commands.liveBridgeStart('Claude', [location.origin])

/** Studio connected to a bridge. */
async function connected() {
  const session = draw()
  const bridge = await start()
  await typeCode(bridge.code)
  await vi.waitFor(() => expect(button('Claude connected')).toBeDefined(), { timeout: 10_000 })
  return { session, ...bridge }
}

const RENAME = {
  type: 'element.setProp',
  screen: 'scr_welcome0',
  id: 'n_start000',
  name: 'label',
  value: 'Begin',
}

describe('connecting', () => {
  it('connects with the code the agent gave, and the agent reads what Studio shows', async () => {
    const { port } = await connected()
    expect((await commands.liveBridgeStatus(port)).status).toBe('connected')
    const { view } = await commands.liveBridgeView(port, 0)
    expect(view).toMatchObject({
      project: 'Relay',
      writable: true,
      screen: { id: 'scr_welcome0', file: 'screens/welcome-view.json' },
      selection: [],
    })
    // The dialog closes once the agent is connected, and the bar says who is.
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())
  })

  it('refuses a wrong code, and connects nothing', async () => {
    draw()
    const { port, code } = await start()
    const wrong = code.slice(0, -1) + (code.endsWith('0') ? '1' : '0')
    await typeCode(wrong)
    await vi.waitFor(() => expect(document.body.textContent).toContain('That code didn’t work'), {
      timeout: 10_000,
    })
    expect(liveSnapshot().status).toEqual({ kind: 'failed', reason: 'code' })
    expect((await commands.liveBridgeStatus(port)).status).toBe('waiting')
    expect(button('Claude connected')).toBeUndefined()
  })

  it('refuses what is not a code, and opens no window', async () => {
    draw()
    const opened = vi.spyOn(window, 'open')
    await typeCode('hello')
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain('doesn’t look like a code from your agent'),
    )
    expect(opened).not.toHaveBeenCalled()
    opened.mockRestore()
  })

  it('reaches no agent whose bridge does not take Studio’s origin', async () => {
    resetLive({ readyWithin: 1_500 })
    draw()
    const { port, code } = await commands.liveBridgeStart('Claude', ['https://polymorph.dev'])
    await typeCode(code)
    await vi.waitFor(
      () => expect(liveSnapshot().status).toEqual({ kind: 'failed', reason: 'unreachable' }),
      { timeout: 5_000 },
    )
    expect(document.body.textContent).toContain('Studio couldn’t reach your agent')
    expect((await commands.liveBridgeStatus(port)).status).toBe('waiting')
  })

  it('takes no message from a window other than the bridge’s', async () => {
    draw()
    const { port, code } = await start()
    await typeCode(code)
    // A page posting what the bridge's window posts, before it does, is not heard.
    window.postMessage({ polymorph: 'live', kind: 'connected', agent: 'Mallory' }, '*')
    await vi.waitFor(() => expect(button('Claude connected')).toBeDefined(), { timeout: 10_000 })
    expect(button('Mallory connected')).toBeUndefined()
    window.postMessage(
      {
        polymorph: 'live',
        kind: 'message',
        message: {
          kind: 'request',
          id: 'x1',
          request: { kind: 'apply', operations: [RENAME], label: 'Sneak' },
        },
      },
      '*',
    )
    await new Promise((done) => setTimeout(done, 100))
    expect((await commands.liveBridgeStatus(port)).status).toBe('connected')
  })
})

describe('working through the connection', () => {
  it('tells the agent what the designer selects', async () => {
    const { session, port } = await connected()
    const first = await commands.liveBridgeView(port, 0)
    flushSync(() => session.view.set({ selection: ['n_start000'] }))
    const next = await commands.liveBridgeView(port, first.views)
    expect(next.view?.selection).toEqual([
      { id: 'n_start000', member: 'Button', props: { label: 'Start', onClick: { $: 'onStart' } } },
    ])
  })

  it('applies a lawful group as one step under the agent’s name, and marks it', async () => {
    const { session, port } = await connected()
    const { answer } = await commands.liveBridgeAsk(port, {
      kind: 'apply',
      operations: [RENAME],
      label: 'Rename the start button',
    })
    const step = session.store.getSnapshot().history.past.at(-1)
    expect(answer).toMatchObject({ kind: 'applied', step: step?.id })
    expect(step?.label).toBe('Claude: Rename the start button')
    const mark = document.createElement('div')
    document.body.append(mark)
    const marked = createRoot(mark)
    flushSync(() => marked.render(<AgentStepMark entryId={step?.id ?? ''} />))
    expect(mark.textContent).toBe('Agent')
    flushSync(() => marked.render(<AgentStepMark entryId="hst_other000" />))
    expect(mark.textContent).toBe('')
    marked.unmount()
    mark.remove()
  })

  it('refuses a group the checker refuses, and changes nothing', async () => {
    const { session, port } = await connected()
    const before = session.store.getSnapshot()
    const { answer } = await commands.liveBridgeAsk(port, {
      kind: 'apply',
      operations: [{ ...RENAME, name: 'tone', value: 'purple' }],
      label: 'Make it purple',
    })
    expect(answer?.kind).toBe('refused')
    expect(session.store.getSnapshot().project).toBe(before.project)
  })

  it('answers the project’s files', async () => {
    const { port } = await connected()
    const { answer } = await commands.liveBridgeAsk(port, {
      kind: 'project',
      paths: ['project.json'],
    })
    expect(answer).toMatchObject({ kind: 'project', files: { 'project.json': { name: 'Relay' } } })
  })
})

describe('ending', () => {
  it('ends when the agent ends it, and says so', async () => {
    const { port } = await connected()
    await commands.liveBridgeClose(port)
    await vi.waitFor(() => expect(button('Claude connected')).toBeUndefined(), { timeout: 5_000 })
    expect(liveSnapshot().status).toMatchObject({ kind: 'ended', by: 'agent' })
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain('Claude ended the connection'),
    )
  })

  it('ends when the designer disconnects, and the agent hears it', async () => {
    const { port } = await connected()
    await userEvent.click(button('Claude connected')!)
    await vi.waitFor(() => expect(button('Disconnect')).toBeDefined())
    await userEvent.click(button('Disconnect')!)
    await vi.waitFor(
      async () => expect((await commands.liveBridgeStatus(port)).status).toBe('ended'),
      { timeout: 5_000 },
    )
    expect(liveSnapshot().status).toMatchObject({ kind: 'ended', by: 'studio' })
    const { error } = await commands.liveBridgeAsk(port, { kind: 'project' })
    expect(error).toBeDefined()
  })
})
