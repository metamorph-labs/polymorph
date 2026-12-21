/**
 * The live connection between Studio and a designer's own agent: what both ends say.
 *
 * The agent works through the MCP server on the designer's computer. The server starts a small
 * web server on this computer's loopback address, the bridge, and gives the agent a connection
 * code: the bridge's port and a secret of eight characters. The designer types the code into
 * Studio, which opens the bridge's page as a small window. The window talks to Studio with
 * `postMessage` and to the bridge with `fetch`, because a page on a public site cannot reach a
 * server on the designer's computer in every browser, while a window served by that server can.
 *
 * Studio stays the only writer. The agent sends operations (`ops.ts`), and Studio checks and
 * applies each group as one step of history, as it applies a designer's. Studio tells the agent
 * what it shows (`LiveView`): the project's name, the screen on show and what the designer has
 * selected, by lasting id. The agent reads the project's files on request.
 *
 * This module holds the code's format, the messages and their limits, and the list of Studio's
 * origins the window accepts. It imports nothing, so the bridge, Studio and a test read one copy.
 */

import type { RandomBytes } from './ids'

/** The version of the messages the two ends send each other. */
export const LIVE_PROTOCOL = 'polymorph-live/1'

/**
 * The origins Studio is served from: the site, and the docs site's development and preview
 * servers on the designer's own computer. The bridge's window takes a message from these origins
 * and from no other, and sends to them only.
 */
export const STUDIO_ORIGINS: readonly string[] = [
  'https://polymorph.dev',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]

/** The limits both ends hold a message to. */
export const LIVE_LIMITS = {
  /** The most operations one step holds. */
  operations: 200,
  /** The longest label of a step, in characters. */
  label: 80,
  /** The longest name of an agent, in characters. */
  agent: 40,
  /** How long a connection code lasts once it is given, in milliseconds. */
  codeLifetime: 10 * 60_000,
  /** How many wrong codes the bridge takes before its code is spent. */
  tries: 5,
} as const

/**
 * The characters of a code's secret: Crockford's base 32, which leaves out I, L, O and U, so a
 * code read aloud or copied by hand has no two characters that look alike.
 */
export const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/** How many characters a code's secret has. Each carries five bits, so the secret carries 40. */
export const SECRET_LENGTH = 8

const platformRandom: RandomBytes = (bytes) => crypto.getRandomValues(bytes)

/** A new secret for a code. Every character is equally likely, since 32 divides 256. */
export function newSecret(random: RandomBytes = platformRandom): string {
  let secret = ''
  for (const byte of random(new Uint8Array(SECRET_LENGTH))) secret += CODE_ALPHABET[byte % 32]
  return secret
}

/** The code a designer types into Studio: the bridge's port and the secret in two groups. */
export function connectionCode(port: number, secret: string): string {
  return `${port}-${secret.slice(0, 4)}-${secret.slice(4)}`
}

/** A code as read: the port of the bridge and the secret it gave. */
export interface ReadCode {
  port: number
  secret: string
}

/**
 * A code as a person typed it, or `null` when it is not one. Lower case is read as upper case,
 * and O, I and L are read as 0, 1 and 1, as Crockford's base 32 reads them. Typed in groups, the
 * port comes first and the secret after it, in one group or two of four. Typed as one run, the
 * secret is the last eight characters and the port the digits before them.
 */
export function readConnectionCode(text: string): ReadCode | null {
  const groups = text
    .toUpperCase()
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .split(/[\s-]+/)
    .filter((group) => group !== '')
  const secretShape = /^[0-9A-HJKMNP-TV-Z]{8}$/
  let port: string
  let secret: string
  if (groups.length === 1) {
    const whole = groups[0] as string
    port = whole.slice(0, -SECRET_LENGTH)
    secret = whole.slice(-SECRET_LENGTH)
  } else if (groups.length === 2 || (groups.length === 3 && groups[1]?.length === 4)) {
    port = groups[0] as string
    secret = groups.slice(1).join('')
  } else {
    return null
  }
  if (!/^\d{1,5}$/.test(port) || !secretShape.test(secret)) return null
  const number = Number(port)
  if (number < 1 || number > 65_535) return null
  return { port: number, secret }
}

/** The origin of the bridge at a port: the loopback address, never a name a resolver answers. */
export const bridgeOrigin = (port: number): string => `http://127.0.0.1:${port}`

/**
 * An agent's name as Studio shows it: the letters, digits, spaces and plain punctuation of the
 * name it gave, at most `LIVE_LIMITS.agent` characters, or "Your agent" when none is left.
 */
export function agentName(given: unknown): string {
  const kept = typeof given === 'string' ? given.replace(/[^\p{L}\p{N} .'()_-]/gu, '') : ''
  const name = kept.replace(/\s+/g, ' ').trim().slice(0, LIVE_LIMITS.agent).trim()
  return name === '' ? 'Your agent' : name
}

/* -------------------------------------------------------------------------- */
/* What Studio shows                                                          */
/* -------------------------------------------------------------------------- */

/** An element or a placed block the designer selected on the screen on show. */
export interface LiveSelected {
  /** Its lasting id; an element inside a placed block is `<placement id>/<element id>`. */
  id: string
  /** The member it is, when it is an element. */
  member?: string
  /** The block it places, when it is a placed block, by id. */
  block?: string
  /** The element's own props, without its children. */
  props?: Record<string, unknown>
  /** The text it holds, when its children are text. */
  text?: string
}

/** A frame, group, note or arrow the designer selected on the canvas. */
export interface LiveCanvasSelected {
  id: string
  kind: 'frame' | 'group' | 'note' | 'arrow'
  /** The screen a frame draws, by id. */
  screen?: string
}

/** What Studio shows, as it tells the agent after each change. */
export interface LiveView {
  /** The open project's name, or `null` while none is open. */
  project: string | null
  /** Counts the changes to the project since it was opened. */
  revision: number
  /** Whether this tab writes the project; a tab that only reads it takes no operations. */
  writable: boolean
  /** What the space under Studio's bar shows: the canvas, one screen or the system sheet. */
  area: 'canvas' | 'screens' | 'sheet'
  /** The screen on show, with the path of its file in the project. */
  screen: { id: string; name: string; file: string } | null
  /** The state of the screen on show. */
  state: { id: string; name: string } | null
  /** What is selected on the screen on show, in the order it was selected. */
  selection: LiveSelected[]
  /** What is selected on the canvas, in the order it was selected. */
  canvas: LiveCanvasSelected[]
}

/* -------------------------------------------------------------------------- */
/* Requests and answers                                                       */
/* -------------------------------------------------------------------------- */

/** What the agent asks of Studio. */
export type LiveRequest =
  /** The project's files, or only those at `paths`. */
  | { kind: 'project'; paths?: string[] }
  /** A group of operations, applied as one step labelled with the agent's name. */
  | { kind: 'apply'; operations: unknown[]; label: string }

/** A fault in what the agent sent, or in the project an operation would make. */
export interface LiveFault {
  path: string
  message: string
  file?: string
  id?: string
}

/** What Studio answers. */
export type LiveAnswer =
  /**
   * Each file as its JSON, by path, as the project is at `revision`; an asset's bytes are left out
   * and its path listed.
   */
  | { kind: 'project'; revision: number; files: Record<string, unknown>; assets: string[] }
  /** The step the operations made, by its id in the history, and the revisions it went between. */
  | { kind: 'applied'; step: string; before: number; revision: number }
  /** Nothing was applied, and why. */
  | { kind: 'refused'; faults: LiveFault[] }

/** A message from the agent's end to Studio, as the bridge sends it to the window. */
export type AgentMessage =
  | { kind: 'request'; id: string; request: LiveRequest }
  /** The agent's end has ended the connection. */
  | { kind: 'bye'; reason: string }

/** A message from Studio to the agent's end, as the window sends it to the bridge. */
export type StudioMessage =
  { kind: 'view'; view: LiveView } | { kind: 'answer'; id: string; answer: LiveAnswer }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isText = (value: unknown, longest: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= longest

/** Whether a value is a request Studio can answer: its kind, and fields of the right kinds. */
export function isLiveRequest(value: unknown): value is LiveRequest {
  if (!isRecord(value)) return false
  if (value['kind'] === 'project') {
    const paths = value['paths']
    return (
      paths === undefined ||
      (Array.isArray(paths) && paths.every((path) => isText(path, 200)) && paths.length <= 1000)
    )
  }
  if (value['kind'] === 'apply') {
    const operations = value['operations']
    return (
      Array.isArray(operations) &&
      operations.length > 0 &&
      operations.length <= LIVE_LIMITS.operations &&
      isText(value['label'], LIVE_LIMITS.label)
    )
  }
  return false
}

/** Whether a value is a message from the agent's end that Studio reads. */
export function isAgentMessage(value: unknown): value is AgentMessage {
  if (!isRecord(value)) return false
  if (value['kind'] === 'bye') return typeof value['reason'] === 'string'
  return value['kind'] === 'request' && isText(value['id'], 64) && isLiveRequest(value['request'])
}

/** Whether a value is a view as Studio sends it. */
export function isLiveView(value: unknown): value is LiveView {
  if (!isRecord(value)) return false
  const screen = value['screen']
  const state = value['state']
  return (
    (value['project'] === null || typeof value['project'] === 'string') &&
    typeof value['revision'] === 'number' &&
    typeof value['writable'] === 'boolean' &&
    (value['area'] === 'canvas' || value['area'] === 'screens' || value['area'] === 'sheet') &&
    (screen === null || (isRecord(screen) && typeof screen['id'] === 'string')) &&
    (state === null || (isRecord(state) && typeof state['id'] === 'string')) &&
    Array.isArray(value['selection']) &&
    value['selection'].every((item) => isRecord(item) && typeof item['id'] === 'string') &&
    Array.isArray(value['canvas']) &&
    value['canvas'].every((item) => isRecord(item) && typeof item['id'] === 'string')
  )
}

/** Whether a value is an answer as Studio sends it. */
export function isLiveAnswer(value: unknown): value is LiveAnswer {
  if (!isRecord(value)) return false
  switch (value['kind']) {
    case 'project':
      return (
        typeof value['revision'] === 'number' &&
        isRecord(value['files']) &&
        Array.isArray(value['assets'])
      )
    case 'applied':
      return (
        typeof value['step'] === 'string' &&
        typeof value['before'] === 'number' &&
        typeof value['revision'] === 'number'
      )
    case 'refused':
      return (
        Array.isArray(value['faults']) &&
        value['faults'].every(
          (fault) =>
            isRecord(fault) &&
            typeof fault['path'] === 'string' &&
            typeof fault['message'] === 'string',
        )
      )
    default:
      return false
  }
}

/** Whether a value is a message from Studio that the agent's end reads. */
export function isStudioMessage(value: unknown): value is StudioMessage {
  if (!isRecord(value)) return false
  if (value['kind'] === 'view') return isLiveView(value['view'])
  return value['kind'] === 'answer' && isText(value['id'], 64) && isLiveAnswer(value['answer'])
}
