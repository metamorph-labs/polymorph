import { afterEach, describe, expect, it, vi } from 'vitest'

import { resetIcons } from '../testing'
import { brandIcon, defineIcons, subscribeIcons, type IconDrawing } from './brand'

/**
 * The brand icon set (`design/icons.md`, rule 6): the drawings a product registers for roles and
 * for names of its own, which every glyph gateway looks up before its own table.
 */

const TRASH: IconDrawing = [['path', { d: 'M4 7h16' }]]
const PLUM: IconDrawing = [['circle', { cx: '12', cy: '14', r: '7' }]]
const LEAF: IconDrawing = [
  ['path', { d: 'M12 5c2-3 6-3 6-3', fill: 'currentColor', stroke: 'none' }],
]

afterEach(resetIcons)

describe('defineIcons', () => {
  it('registers drawings by role and by name, and holds none for a name it was not given', () => {
    defineIcons({ delete: TRASH, damson: PLUM })
    expect(brandIcon('delete')).toBe(TRASH)
    expect(brandIcon('damson')).toBe(PLUM)
    expect(brandIcon('search')).toBeUndefined()
  })

  it('merges a later call over an earlier one, replacing only what it names', () => {
    defineIcons({ delete: TRASH, damson: PLUM })
    defineIcons({ damson: LEAF })
    expect(brandIcon('delete')).toBe(TRASH)
    expect(brandIcon('damson')).toBe(LEAF)
  })

  it('holds nothing for a name on the prototype', () => {
    expect(brandIcon('constructor')).toBeUndefined()
    expect(brandIcon('toString')).toBeUndefined()
  })
})

describe('subscribeIcons', () => {
  it('tells a subscriber of each call, after the drawings are held, until it leaves', () => {
    const heard: (IconDrawing | undefined)[] = []
    const leave = subscribeIcons(() => heard.push(brandIcon('damson')))
    defineIcons({ damson: PLUM })
    defineIcons({ damson: LEAF })
    leave()
    defineIcons({ damson: TRASH })
    expect(heard).toEqual([PLUM, LEAF])
  })

  it('tells every subscriber, including one that leaves while it is told', () => {
    const second = vi.fn()
    const leave = subscribeIcons(() => leave())
    subscribeIcons(second)
    defineIcons({ damson: PLUM })
    expect(second).toHaveBeenCalledTimes(1)
  })
})

describe('resetIcons', () => {
  it('empties the set and tells subscribers, so a glyph drawn with it draws its own again', () => {
    defineIcons({ delete: TRASH })
    const listener = vi.fn()
    const leave = subscribeIcons(listener)
    resetIcons()
    leave()
    expect(brandIcon('delete')).toBeUndefined()
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
