import { describe, expect, it } from 'vitest'

import {
  LOOK_LIMITS,
  LOOK_PROTOCOL,
  matchingEntries,
  readAnswer,
  readLook,
  type LookMessage,
} from './frame-look'

/**
 * The readers of the look protocol take a message only when every field is what the protocol
 * says, and name the field that is not.
 */

const LOOK: LookMessage = {
  protocol: LOOK_PROTOCOL,
  kind: 'look',
  id: 3,
  pairing: { system: 'sheet-system', palette: 'sheet-palette' },
  themeCSS: ':root { --pm-said: sheet; }',
  mode: 'dark',
  fonts: [
    { family: 'Inter' },
    { family: 'Brand Sans', bytes: new Uint8Array([1, 2, 3]), weight: '100 900', style: 'normal' },
  ],
  icons: { delete: [['path', { d: 'M4 4h16' }]], damson: [['circle', { cx: 12, cy: 12, r: 4 }]] },
  match: 'disabled',
  force: 'hover',
}

const refusal = (data: unknown) => {
  const read = readLook(data)
  return 'refusal' in read ? read.refusal : null
}

describe('readLook', () => {
  it('takes a whole look and keeps each field', () => {
    expect(readLook(LOOK)).toEqual({ message: LOOK })
  })

  it('takes a look with no match and no forced state', () => {
    const { match: _match, force: _force, ...rest } = LOOK
    const read = readLook(rest)
    expect('message' in read && read.message.match).toBe(undefined)
    expect('message' in read && read.message.force).toBe(undefined)
  })

  it('refuses another protocol, naming both', () => {
    expect(refusal({ ...LOOK, protocol: 2 })).toBe(
      'the message is of protocol 2, and this side speaks protocol 1',
    )
  })

  it('refuses a message that is no look, and keeps its id', () => {
    expect(readLook({ protocol: LOOK_PROTOCOL, kind: 'draw', id: 4 })).toEqual({
      refusal: 'the frame takes a `look`, and this is a `draw`',
      id: 4,
    })
  })

  it('refuses names a selector cannot hold', () => {
    expect(refusal({ ...LOOK, pairing: { system: 'a"]{}', palette: 'x' } })).toMatch(/pairing/)
  })

  it('refuses a theme sheet over its limit', () => {
    expect(refusal({ ...LOOK, themeCSS: 'a'.repeat(LOOK_LIMITS.css + 1) })).toMatch(/larger/)
  })

  it('refuses a font that is not bytes, or too large', () => {
    expect(refusal({ ...LOOK, fonts: [{ family: 'X', bytes: 'abc' }] })).toMatch(/bytes/)
    const large = new Uint8Array(LOOK_LIMITS.font + 1)
    expect(refusal({ ...LOOK, fonts: [{ family: 'X', bytes: large }] })).toMatch(/larger/)
    expect(refusal({ ...LOOK, fonts: [{ family: 'X', weight: 'bold' }] })).toMatch(/weight/)
  })

  it('refuses an icon that could run, fetch or style', () => {
    const icon = (attributes: Record<string, unknown>) => ({
      ...LOOK,
      icons: { mark: [['path', attributes]] },
    })
    expect(refusal(icon({ onclick: 'x()' }))).toMatch(/onclick/)
    expect(refusal(icon({ href: '#a' }))).toMatch(/href/)
    expect(refusal(icon({ 'xlink:href': '#a' }))).toMatch(/xlink:href/)
    expect(refusal(icon({ style: 'fill: red' }))).toMatch(/style/)
    expect(refusal({ ...LOOK, icons: { mark: [['script', {}]] } })).toMatch(/draws with/)
    expect(refusal({ ...LOOK, icons: { Mark: [] } })).toMatch(/kebab/)
  })

  it('refuses a forced state and a match it does not know', () => {
    expect(refusal({ ...LOOK, force: 'visited' })).toMatch(/force/)
    expect(refusal({ ...LOOK, match: 'hidden' })).toBe('`match` is `disabled` or `error`')
    expect(refusal({ ...LOOK, match: 'toString' })).toMatch(/match/)
  })

  it('finds the entries a match names', () => {
    expect(matchingEntries(['default', 'disabled', 'with an error', 'invalid'], 'error')).toEqual([
      2, 3,
    ])
    expect(matchingEntries(['default', 'loading + disabled'], 'disabled')).toEqual([1])
  })

  it('reads only fields an object holds as its own', () => {
    const inherited = Object.create({ mode: 'light' }) as Record<string, unknown>
    Object.assign(inherited, { ...LOOK })
    delete inherited.mode
    expect(refusal(inherited)).toBe('`mode` is `light` or `dark`')
  })
})

describe('readAnswer', () => {
  it('reads ready, drawn and refused', () => {
    expect(readAnswer({ protocol: 1, kind: 'ready' })).toEqual({
      message: { protocol: 1, kind: 'ready' },
    })
    expect(readAnswer({ protocol: 1, kind: 'drawn', id: 3, height: 480 })).toEqual({
      message: { protocol: 1, kind: 'drawn', id: 3, height: 480 },
    })
    expect(readAnswer({ protocol: 1, kind: 'refused', id: null, reason: 'no' })).toEqual({
      message: { protocol: 1, kind: 'refused', id: null, reason: 'no' },
    })
  })

  it('refuses a drawing with no height', () => {
    expect('refusal' in readAnswer({ protocol: 1, kind: 'drawn', id: 3 })).toBe(true)
  })
})
