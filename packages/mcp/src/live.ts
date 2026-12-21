import { agentName, STUDIO_ORIGINS, type LiveFault, type LiveView } from '@polymorph/project'

import { BridgeError, startBridge, type Bridge } from './bridge'
import { STUDIO_URL } from './studio-link'

/**
 * The live tools: the agent's end of the connection to Studio (`@polymorph/project`'s `live.ts`).
 *
 * `connect_studio` starts the bridge (`bridge.ts`) and gives the agent the code the designer types
 * into Studio. Once the designer has, `get_studio_selection` reads what Studio shows and what the
 * designer selected, `get_studio_project` reads the project's files, and `apply_in_studio` sends a
 * group of operations, which Studio checks and applies as one step under the agent's name, as it
 * applies a designer's. Studio is the only writer: these tools write no file, and nothing reaches
 * the project but through Studio's checker.
 *
 * A server holds one connection. It is kept by the context the server was started with, so two
 * servers in one process, as the tests start, hold one each. The MCP server closes it when its
 * client has gone (`closeLive` in `server.ts`).
 *
 * Each answer that reads says what changed since the agent last read it (`changed`): `project`
 * when Studio's project has a revision the agent has not read, and `selection` when the screen on
 * show or what is selected is not what the agent last read. An agent that waits for the designer
 * to point at something asks `get_studio_selection` with `wait`, which answers when the selection
 * changes.
 */

/** What the live tools read of the server's context. */
export interface LiveContext {
  /** The origins of Studio the window takes messages from; Studio's own when left out. */
  studioOrigins?: readonly string[]
}

/** A live tool's request that cannot be answered now, in a sentence an agent acts on. */
export class StudioLiveError extends Error {}

/** How long `get_studio_selection` with `wait` waits for the designer, in milliseconds. */
export const SELECTION_WAIT = 50_000

/** What the agent has read of one connection. */
interface Known {
  revision?: number
  selection?: string
}

const bridges = new WeakMap<LiveContext, Bridge>()
const known = new WeakMap<Bridge, Known>()

export interface ConnectStudioArgs {
  /** The agent's name, as Studio shows it in its history. */
  agent?: string
  /** End the connection instead. */
  end?: boolean
}

export type ConnectStudioAnswer =
  | { status: 'waiting'; code: string; expires: string; studio: string; next: string }
  | { status: 'connected'; agent: string; project: string | null; next: string }
  | { status: 'ended'; next: string }

export interface StudioSelectionArgs {
  /** Answer when the designer next changes what is selected or on show. */
  wait?: boolean
}

export interface StudioSelectionAnswer extends LiveView {
  changed: ('project' | 'selection')[]
}

export interface StudioProjectArgs {
  /** Only these files of the project, by their paths in it. */
  paths?: string[]
}

export interface StudioProjectAnswer {
  project: string | null
  revision: number
  /** Each file's JSON, by its path in the project. */
  files: Record<string, unknown>
  /** The asset files, by path; their bytes are left out. */
  assets: string[]
  changed: ('project' | 'selection')[]
}

export interface ApplyInStudioArgs {
  operations: Record<string, unknown>[]
  /** What the step does, in a few words; Studio's history shows it after the agent's name. */
  label: string
}

export type ApplyInStudioAnswer =
  { ok: true; step: string; revision: number } | { ok: false; faults: LiveFault[] }

/** The key of what Studio shows: the screen, its state, the area and what is selected. */
const shownKey = (view: LiveView) =>
  JSON.stringify([
    view.area,
    view.screen?.id ?? null,
    view.state?.id ?? null,
    view.selection.map((item) => item.id),
    view.canvas.map((item) => item.id),
  ])

const time = (at: number) => new Date(at).toISOString()

function waiting(bridge: Bridge): ConnectStudioAnswer {
  return {
    status: 'waiting',
    code: bridge.code,
    expires: time(bridge.expires),
    studio: STUDIO_URL,
    next:
      'Give the designer this code, and ask them to choose “Connect an agent” in Studio and type ' +
      'it there. A small window opens, which they keep open while you work. Then call ' +
      'get_studio_selection.',
  }
}

/**
 * Starts the connection and answers the code for the designer, or says the connection is already
 * on. A code not yet typed is given again while it lasts; a new one replaces an expired or spent
 * one. With `end`, the connection ends.
 */
export async function connectStudio(
  context: LiveContext,
  args: ConnectStudioArgs,
): Promise<ConnectStudioAnswer> {
  const current = bridges.get(context)
  if (args.end === true) {
    if (current !== undefined) {
      await current.close('Your agent ended the connection.')
      bridges.delete(context)
    }
    return {
      status: 'ended',
      next: 'The connection is closed. Call connect_studio again for a new code.',
    }
  }
  if (current?.status() === 'connected') {
    return {
      status: 'connected',
      agent: current.agent,
      project: current.view()?.project ?? null,
      next: 'Studio is connected. Call get_studio_selection to see what the designer has selected.',
    }
  }
  const name = agentName(args.agent)
  if (current?.status() === 'waiting' && !current.expired() && current.agent === name) {
    return waiting(current)
  }
  if (current !== undefined) await current.close('A new code replaced this one.')
  const bridge = await startBridge({
    agent: name,
    origins: context.studioOrigins ?? STUDIO_ORIGINS,
  })
  bridges.set(context, bridge)
  known.set(bridge, {})
  return waiting(bridge)
}

/** The connected bridge, or the reason there is none, as a refusal. */
function connected(context: LiveContext): Bridge {
  const bridge = bridges.get(context)
  if (bridge === undefined) {
    throw new StudioLiveError(
      'Studio is not connected. Call connect_studio and give the designer the code it answers.',
    )
  }
  if (bridge.status() === 'waiting') {
    throw new StudioLiveError(
      bridge.expired()
        ? 'The code expired before the designer typed it. Call connect_studio for a new one.'
        : `The designer has not typed the code ${bridge.code} into Studio yet. It works until ` +
            `${time(bridge.expires)}.`,
    )
  }
  if (bridge.status() === 'ended') {
    throw new StudioLiveError(
      `${bridge.ending() ?? 'The connection ended.'} Call connect_studio for a new code.`,
    )
  }
  return bridge
}

/** What changed since the agent last read it. */
function changes(bridge: Bridge, view: LiveView): ('project' | 'selection')[] {
  const read = known.get(bridge) ?? {}
  return [
    ...(read.revision === view.revision ? [] : (['project'] as const)),
    ...(read.selection === shownKey(view) ? [] : (['selection'] as const)),
  ]
}

/** Studio's latest view, waiting a little for the first one after the designer connects. */
async function latest(bridge: Bridge): Promise<LiveView> {
  if (bridge.view() === null) await bridge.nextView(0, 5_000)
  const view = bridge.view()
  if (view === null) {
    throw new StudioLiveError('Studio has not said what it shows yet. Call this again.')
  }
  return view
}

/** A refusal in the agent's words when the bridge could not get an answer. */
async function asking<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (error) {
    if (error instanceof BridgeError) throw new StudioLiveError(error.message)
    throw error
  }
}

/** What Studio shows and what the designer selected, now or at their next change with `wait`. */
export async function getStudioSelection(
  context: LiveContext,
  args: StudioSelectionArgs,
  within = SELECTION_WAIT,
): Promise<StudioSelectionAnswer> {
  const bridge = connected(context)
  let view = await latest(bridge)
  if (args.wait === true) {
    const start = shownKey(view)
    const deadline = Date.now() + within
    while (shownKey(view) === start && Date.now() < deadline) {
      if (!(await bridge.nextView(bridge.views(), deadline - Date.now()))) break
      view = bridge.view() ?? view
    }
    connected(context)
  }
  const answer = { ...view, changed: changes(bridge, view) }
  known.set(bridge, { ...known.get(bridge), selection: shownKey(view) })
  return answer
}

/** The project's files as Studio holds them now. */
export async function getStudioProject(
  context: LiveContext,
  args: StudioProjectArgs,
): Promise<StudioProjectAnswer> {
  const bridge = connected(context)
  const answer = await asking(() =>
    bridge.ask({ kind: 'project', ...(args.paths === undefined ? {} : { paths: args.paths }) }),
  )
  if (answer.kind !== 'project') {
    throw new StudioLiveError(
      answer.kind === 'refused'
        ? answer.faults.map((fault) => fault.message).join(' ')
        : 'Studio answered with something other than the project.',
    )
  }
  const view = await latest(bridge)
  const changed = changes(bridge, { ...view, revision: answer.revision }).filter(
    (part) => part !== 'project',
  )
  known.set(bridge, { ...known.get(bridge), revision: answer.revision })
  return {
    project: view.project,
    revision: answer.revision,
    files: answer.files,
    assets: answer.assets,
    changed,
  }
}

/** Sends a group of operations, which Studio checks and applies as one step, or refuses. */
export async function applyInStudio(
  context: LiveContext,
  args: ApplyInStudioArgs,
): Promise<ApplyInStudioAnswer> {
  const bridge = connected(context)
  const answer = await asking(() =>
    bridge.ask({ kind: 'apply', operations: args.operations, label: args.label }),
  )
  if (answer.kind === 'refused') return { ok: false, faults: answer.faults }
  if (answer.kind !== 'applied') {
    throw new StudioLiveError('Studio answered with something other than the step it made.')
  }
  // The agent knows its own change: a project it had read whole stays read.
  const read = known.get(bridge) ?? {}
  if (read.revision !== undefined && read.revision === answer.before) {
    known.set(bridge, { ...read, revision: answer.revision })
  }
  return { ok: true, step: answer.step, revision: answer.revision }
}

/** Ends the server's connection, if it has one, and stops its bridge. */
export async function endConnection(context: LiveContext): Promise<void> {
  const bridge = bridges.get(context)
  if (bridge === undefined) return
  bridges.delete(context)
  await bridge.close('Your agent has stopped.')
}
