import { describe, expect, it } from 'vitest'

import {
  agentName,
  bridgeOrigin,
  CODE_ALPHABET,
  connectionCode,
  isAgentMessage,
  isLiveAnswer,
  isLiveRequest,
  isStudioMessage,
  LIVE_LIMITS,
  newSecret,
  readConnectionCode,
  SECRET_LENGTH,
  STUDIO_ORIGINS,
  type LiveView,
} from './live'

/** A random source that hands out the bytes it is given, in turn. */
const bytes =
  (...values: number[]) =>
  (array: Uint8Array) => {
    array.forEach((_, index) => (array[index] = values[index % values.length] as number))
    return array
  }

const VIEW: LiveView = {
  project: 'Ledger',
  revision: 3,
  writable: true,
  area: 'screens',
  screen: { id: 'scr_aaaaaaaa', name: 'SignIn', file: 'screens/sign-in.json' },
  state: null,
  selection: [{ id: 'n_bbbbbbbb', member: 'Button' }],
  canvas: [],
}

describe('the connection code', () => {
  it('is the port and a secret of eight characters in two groups', () => {
    const secret = newSecret(bytes(0, 1, 2, 31, 32, 33, 255, 128))
    expect(secret).toHaveLength(SECRET_LENGTH)
    expect(secret).toBe('012Z01Z0')
    expect(connectionCode(52814, 'K7QM3XRP')).toBe('52814-K7QM-3XRP')
  })

  it('uses every character of the alphabet and no other', () => {
    const seen = new Set(newSecret(bytes(...Array.from({ length: 32 }, (_, i) => i))))
    for (let start = 8; start < 32; start += 8) {
      for (const character of newSecret(bytes(...Array.from({ length: 8 }, (_, i) => start + i)))) {
        seen.add(character)
      }
    }
    expect([...seen].sort().join('')).toBe([...CODE_ALPHABET].sort().join(''))
  })

  it('reads a code as a person types it', () => {
    expect(readConnectionCode('52814-K7QM-3XRP')).toEqual({ port: 52814, secret: 'K7QM3XRP' })
    expect(readConnectionCode(' 52814 k7qm 3xrp ')).toEqual({ port: 52814, secret: 'K7QM3XRP' })
    expect(readConnectionCode('52814K7QM3XRP')).toEqual({ port: 52814, secret: 'K7QM3XRP' })
    // A secret that starts with digits leaves the port its own digits.
    expect(readConnectionCode('8080-12AB-CDEF')).toEqual({ port: 8080, secret: '12ABCDEF' })
    // O, I and L read as the digits they look like.
    expect(readConnectionCode('5281-OIL0-AAAA')).toEqual({ port: 5281, secret: '0110AAAA' })
  })

  it('refuses what is not a code', () => {
    for (const text of [
      '',
      'K7QM-3XRP',
      '52814-K7QM-3XR',
      '52814-K7QM-3XRPX',
      '52814-K7QM-3XRU',
      '70000-K7QM-3XRP',
      '0-K7QM-3XRP',
      '123456-K7QM-3XRP',
    ]) {
      expect(readConnectionCode(text), text).toBeNull()
    }
  })

  it('names the bridge by the loopback address, never by a name a resolver answers', () => {
    expect(bridgeOrigin(52814)).toBe('http://127.0.0.1:52814')
  })
})

describe('Studio’s origins', () => {
  it('are the site and the docs site on this computer, each an origin and nothing more', () => {
    expect(STUDIO_ORIGINS).toContain('https://polymorph.dev')
    for (const origin of STUDIO_ORIGINS) {
      expect(new URL(origin).origin).toBe(origin)
      const host = new URL(origin).hostname
      if (origin.startsWith('http:')) expect(['localhost', '127.0.0.1']).toContain(host)
    }
  })
})

describe('an agent’s name', () => {
  it('keeps letters, digits and plain punctuation, at most forty characters', () => {
    expect(agentName('Claude')).toBe('Claude')
    expect(agentName('  Codex   (GPT)  ')).toBe('Codex (GPT)')
    expect(agentName('<script>alert(1)</script>')).toBe('scriptalert(1)script')
    expect(agentName('a'.repeat(60))).toHaveLength(LIVE_LIMITS.agent)
  })

  it('is “Your agent” when none is given or none is left', () => {
    expect(agentName(undefined)).toBe('Your agent')
    expect(agentName('<>/')).toBe('Your agent')
    expect(agentName(42)).toBe('Your agent')
  })
})

describe('the messages', () => {
  it('reads a request for the project and a group of operations', () => {
    expect(isLiveRequest({ kind: 'project' })).toBe(true)
    expect(isLiveRequest({ kind: 'project', paths: ['project.json'] })).toBe(true)
    expect(
      isLiveRequest({ kind: 'apply', operations: [{ type: 'project.rename' }], label: 'Rename' }),
    ).toBe(true)
  })

  it('refuses a request with no operations, too many, or no label', () => {
    expect(isLiveRequest({ kind: 'apply', operations: [], label: 'Nothing' })).toBe(false)
    const many = Array.from({ length: LIVE_LIMITS.operations + 1 }, () => ({}))
    expect(isLiveRequest({ kind: 'apply', operations: many, label: 'Many' })).toBe(false)
    expect(isLiveRequest({ kind: 'apply', operations: [{}], label: '' })).toBe(false)
    expect(isLiveRequest({ kind: 'apply', operations: [{}], label: 'x'.repeat(81) })).toBe(false)
    expect(isLiveRequest({ kind: 'delete' })).toBe(false)
    expect(isLiveRequest({ kind: 'project', paths: [3] })).toBe(false)
  })

  it('reads what the agent’s end sends, and nothing else', () => {
    expect(isAgentMessage({ kind: 'request', id: 'r1', request: { kind: 'project' } })).toBe(true)
    expect(isAgentMessage({ kind: 'bye', reason: 'ended' })).toBe(true)
    expect(isAgentMessage({ kind: 'request', id: '', request: { kind: 'project' } })).toBe(false)
    expect(isAgentMessage({ kind: 'run', code: 'alert(1)' })).toBe(false)
    expect(isAgentMessage('request')).toBe(false)
  })

  it('reads what Studio sends, and nothing else', () => {
    expect(isStudioMessage({ kind: 'view', view: VIEW })).toBe(true)
    expect(isStudioMessage({ kind: 'view', view: { ...VIEW, project: null } })).toBe(true)
    expect(isStudioMessage({ kind: 'view', view: { ...VIEW, project: 3 } })).toBe(false)
    expect(isStudioMessage({ kind: 'view', view: { ...VIEW, area: 'elsewhere' } })).toBe(false)
    expect(isStudioMessage({ kind: 'view', view: { ...VIEW, selection: [{}] } })).toBe(false)
    expect(
      isStudioMessage({
        kind: 'answer',
        id: 'r1',
        answer: { kind: 'applied', step: 'hst_aaaaaaaa', before: 3, revision: 4 },
      }),
    ).toBe(true)
    expect(
      isStudioMessage({
        kind: 'answer',
        id: 'r1',
        answer: { kind: 'refused', faults: [{ path: 'op.id', message: 'no such screen' }] },
      }),
    ).toBe(true)
    expect(isLiveAnswer({ kind: 'project', revision: 2, files: {}, assets: [] })).toBe(true)
    expect(isLiveAnswer({ kind: 'project', files: {}, assets: [] })).toBe(false)
    expect(isLiveAnswer({ kind: 'refused', faults: [{ path: 3 }] })).toBe(false)
    expect(isStudioMessage({ kind: 'answer', id: 'r1', answer: { kind: 'maybe' } })).toBe(false)
  })
})
