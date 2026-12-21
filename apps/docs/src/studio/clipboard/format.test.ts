import type { Fragment } from '@polymorph/project'
import { afterEach, describe, expect, it } from 'vitest'

import { CLIP_FORMAT, CLIP_LIMIT, decodeClip, encodeClip, heldClip, holdClip } from './format'

/**
 * What Studio writes on the clipboard for a copy of elements, and reads back: its own format only,
 * within a size it takes.
 */

const FRAGMENT: Fragment = {
  nodes: [{ id: 'n_hello000', component: 'Text', children: ['Welcome'] }],
  blocks: [],
  inputs: [],
  types: {},
  states: [],
}

afterEach(() => holdClip(null))

describe('a copy on the clipboard', () => {
  it('reads back as the copy it was', () => {
    const text = encodeClip(FRAGMENT)
    expect(text).not.toBeNull()
    expect(JSON.parse(text!)).toMatchObject({ format: CLIP_FORMAT })
    expect(decodeClip(text!)).toEqual(FRAGMENT)
  })

  it('reads nothing from text Studio did not write', () => {
    expect(decodeClip('Welcome back')).toBeNull()
    expect(decodeClip('{ not json')).toBeNull()
    expect(decodeClip(JSON.stringify({ format: 'other/1', fragment: FRAGMENT }))).toBeNull()
    expect(decodeClip(JSON.stringify({ format: CLIP_FORMAT, fragment: { nodes: 'x' } }))).toBeNull()
  })

  it('refuses a copy longer than Studio takes', () => {
    const long = {
      ...FRAGMENT,
      nodes: [{ ...FRAGMENT.nodes[0]!, children: ['x'.repeat(CLIP_LIMIT)] }],
    }
    expect(encodeClip(long as Fragment)).toBeNull()
    expect(decodeClip(`{${' '.repeat(CLIP_LIMIT)}}`)).toBeNull()
  })

  it('keeps the last copy made here', () => {
    expect(heldClip()).toBeNull()
    holdClip('text')
    expect(heldClip()).toBe('text')
  })
})
