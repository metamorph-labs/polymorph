import type { LiveAnswer, LiveRequest, LiveView, StudioMessage } from '@polymorph/project'
import { toast } from '@polymorph/react-ui'
import { useSyncExternalStore } from 'react'

import {
  connect,
  type ConnectFailure,
  type ConnectOptions,
  type EndedBy,
  type LiveConnection,
} from './connection'

/**
 * The live connection as Studio's parts read it: whether the Connect dialog is open, the state of
 * the connection, and which steps of the history an agent made. It lives beside the project's
 * stores, not in them: it belongs to this tab and this visit, and no file keeps it.
 *
 * One connection at a time. A new one ends the one before.
 */

export type LiveStatus =
  | { kind: 'off' }
  | { kind: 'connecting' }
  | { kind: 'connected'; agent: string }
  | { kind: 'failed'; reason: ConnectFailure }
  | { kind: 'ended'; agent: string; by: EndedBy }

export interface LiveSnapshot {
  /** Whether the Connect dialog is open. */
  dialog: boolean
  status: LiveStatus
  /** The steps an agent made, by the id of their history entry, with the agent's name. */
  steps: ReadonlyMap<string, string>
}

/** Answers a request from the agent; `useLiveAgent` sets it while Studio's page is drawn. */
export type Responder = (agent: string, request: LiveRequest) => LiveAnswer

const START: LiveSnapshot = { dialog: false, status: { kind: 'off' }, steps: new Map() }

let snapshot: LiveSnapshot = START
let connection: LiveConnection | null = null
let responder: Responder | null = null
let options: ConnectOptions = {}
const listeners = new Set<() => void>()

function set(change: Partial<LiveSnapshot>) {
  snapshot = { ...snapshot, ...change }
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The connection's state, read again when it changes. */
export function useLive(): LiveSnapshot {
  return useSyncExternalStore(subscribe, liveSnapshot, liveSnapshot)
}

export const liveSnapshot = (): LiveSnapshot => snapshot

export function openConnectDialog(): void {
  set({ dialog: true })
}

export function closeConnectDialog(): void {
  // A failure is said in the dialog; closing it forgets the failure.
  set({ dialog: false, ...(snapshot.status.kind === 'failed' ? { status: { kind: 'off' } } : {}) })
}

/** Forgets the last failure, once the designer starts again. */
export function clearFailure(): void {
  if (snapshot.status.kind === 'failed') set({ status: { kind: 'off' } })
}

/** Sets what answers the agent's requests, or `null` when nothing can. */
export function setResponder(next: Responder | null): void {
  responder = next
}

/** What Studio answers when no part of the page can. */
const UNREADY: LiveAnswer = {
  kind: 'refused',
  faults: [{ path: 'request', message: 'Studio is not ready to answer. Try again in a moment.' }],
}

/**
 * Connects to the agent whose code the designer typed. It opens the window at once, so it runs in
 * the handler of the designer's press.
 */
export function connectAgent(code: string): void {
  connection?.close()
  connection = null
  let agent = ''
  const made = connect(
    code,
    {
      connected(name) {
        agent = name
        set({ status: { kind: 'connected', agent: name }, dialog: false })
      },
      request(message) {
        let answer: LiveAnswer
        try {
          answer = responder?.(agent, message.request) ?? UNREADY
        } catch (error) {
          answer = {
            kind: 'refused',
            faults: [{ path: 'request', message: `Studio could not answer: ${String(error)}` }],
          }
        }
        if (answer.kind === 'applied') {
          set({ steps: new Map(snapshot.steps).set(answer.step, agent) })
        }
        sending({ kind: 'answer', id: message.id, answer })
      },
      failed(reason) {
        connection = null
        set({ status: { kind: 'failed', reason } })
      },
      ended(by) {
        connection = null
        set({ status: { kind: 'ended', agent, by } })
        // The designer ended it in Studio and knows; otherwise the bar's mark goes, and this says why.
        if (by !== 'studio') {
          toast({
            tone: 'info',
            title: by === 'agent' ? `${agent} ended the connection` : `${agent} is disconnected`,
            description:
              by === 'agent'
                ? 'Its changes stay in History, where you can undo them.'
                : 'The window that connects Studio to your agent was closed.',
          })
        }
      },
    },
    options,
  )
  if (typeof made === 'string') {
    set({ status: { kind: 'failed', reason: made } })
    return
  }
  connection = made
  set({ status: { kind: 'connecting' } })
}

function sending(message: StudioMessage) {
  connection?.send(message)
}

/** Sends what Studio shows to the connected agent. */
export function sendView(view: LiveView): void {
  if (snapshot.status.kind === 'connected') sending({ kind: 'view', view })
}

/** Ends the connection from Studio. */
export function disconnectAgent(): void {
  if (connection === null) {
    if (snapshot.status.kind === 'connecting') set({ status: { kind: 'off' } })
    return
  }
  const ending = connection
  connection = null
  if (snapshot.status.kind !== 'connected') set({ status: { kind: 'off' } })
  ending.close()
}

/** Ends any connection and forgets everything; for tests, and a page that leaves Studio. */
export function resetLive(next: ConnectOptions = {}): void {
  const ending = connection
  connection = null
  ending?.close()
  responder = null
  options = next
  snapshot = START
  for (const listener of listeners) listener()
}
