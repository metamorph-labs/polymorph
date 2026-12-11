import { describe, expect, it, vi } from 'vitest'

import { resetIcons } from '../testing'
import { defineIcons } from './brand'
import { ICON_ROLES, sayUnknownIconRole } from './roles'
import { sayUnknownGlyph } from './unknown'

/**
 * What a glyph gateway says of a name it was given (`design/components/icon.md`): nothing for a
 * name its glyph table holds, and once for each name the table lacks, the same words whether the
 * gateway asks with its own table or the role data.
 */

/** A glyph table as a gateway holds one: an entry for every role. */
const TABLE = Object.fromEntries(ICON_ROLES.map((role) => [role, []]))

describe('sayUnknownGlyph', () => {
  it('says nothing for a name the table holds', () => {
    const say = vi.fn()
    sayUnknownGlyph('add', TABLE, say)
    expect(say).not.toHaveBeenCalled()
  })

  it('says nothing for a name the brand set draws', () => {
    const say = vi.fn()
    defineIcons({ 'unknown-damson': [['circle', { cx: '12', cy: '12', r: '6' }]] })
    try {
      sayUnknownGlyph('unknown-damson', TABLE, say)
    } finally {
      resetIcons()
    }
    expect(say).not.toHaveBeenCalled()
  })

  it('says once for each name the table lacks, and not for a name on the prototype', () => {
    const say = vi.fn()
    sayUnknownGlyph('unknown-graph', TABLE, say)
    sayUnknownGlyph('unknown-graph', TABLE, say)
    sayUnknownGlyph('unknown-pie', TABLE, say)
    sayUnknownGlyph('constructor', TABLE, say)
    expect(say.mock.calls.map(([, message]) => message as string)).toEqual([
      expect.stringMatching(/^Icon: "unknown-graph" is not an icon role/),
      expect.stringMatching(/^Icon: "unknown-pie" is not an icon role/),
      expect.stringMatching(/^Icon: "constructor" is not an icon role/),
    ])
    expect(say.mock.calls.every(([unlawful]) => unlawful === true)).toBe(true)
  })

  it('shares its once-for-each-name list with sayUnknownIconRole, which reads the role data', () => {
    const say = vi.fn()
    sayUnknownIconRole('add', say)
    sayUnknownIconRole('unknown-bars', say)
    sayUnknownGlyph('unknown-bars', TABLE, say)
    expect(say).toHaveBeenCalledTimes(1)
    expect(say).toHaveBeenCalledWith(
      true,
      expect.stringMatching(/^Icon: "unknown-bars" is not an icon role/),
    )
  })
})
