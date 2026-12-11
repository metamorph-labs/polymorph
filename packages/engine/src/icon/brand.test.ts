import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetIcons } from '../testing'
import {
  brandIcon,
  defineIcons,
  iconDrawing,
  iconsAwaited,
  iconsLeftOut,
  leftOutIcons,
  subscribeIcons,
  type IconDrawing,
} from './brand'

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

/**
 * The drawings a build left out of a foundation's table (`@polymorph/engine/vite`), which the
 * engine fetches the first time a gateway asks for a name it has no drawing for.
 */
describe('iconDrawing', () => {
  const TABLE = { search: PLUM }

  it('draws the brand set’s drawing before the table’s, and the table’s before nothing', () => {
    expect(iconDrawing('search', TABLE)).toBe(PLUM)
    defineIcons({ search: TRASH })
    expect(iconDrawing('search', TABLE)).toBe(TRASH)
    expect(iconDrawing('delete', TABLE)).toEqual([])
    expect(iconDrawing('constructor', TABLE)).toEqual([])
  })

  it('fetches nothing where no build left drawings out', () => {
    expect(iconsLeftOut()).toBe(false)
    expect(iconDrawing('delete', TABLE)).toEqual([])
  })

  it('fetches the left-out drawings once, on the first name it has no drawing for, and tells every subscriber', async () => {
    const fetch = vi.fn(() => Promise.resolve({ delete: TRASH, archive: LEAF }))
    leftOutIcons(fetch)
    expect(iconsLeftOut()).toBe(true)
    const heard = vi.fn()
    subscribeIcons(heard)

    expect(iconDrawing('search', TABLE)).toBe(PLUM)
    expect(fetch).not.toHaveBeenCalled()

    expect(iconDrawing('delete', TABLE)).toEqual([])
    expect(iconDrawing('archive', TABLE)).toEqual([])
    expect(fetch).toHaveBeenCalledTimes(1)
    await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(1))
    expect(iconDrawing('delete', TABLE)).toBe(TRASH)
    expect(iconDrawing('archive', TABLE)).toBe(LEAF)
    // A name the chunk does not hold either draws nothing, and asks no second time.
    expect(iconDrawing('nothing', TABLE)).toEqual([])
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('keeps the brand set’s drawing for a role the left-out drawings also hold', async () => {
    leftOutIcons(() => Promise.resolve({ delete: PLUM }))
    const heard = vi.fn()
    subscribeIcons(heard)
    expect(iconDrawing('delete', TABLE)).toEqual([])
    await vi.waitFor(() => expect(heard).toHaveBeenCalled())
    defineIcons({ delete: TRASH })
    expect(iconDrawing('delete', TABLE)).toBe(TRASH)
  })

  it('says the left-out drawings are awaited until their fetch succeeds', async () => {
    expect(iconsAwaited()).toBe(false)
    leftOutIcons(() => Promise.resolve({ delete: TRASH }))
    expect(iconsAwaited()).toBe(true)
    const heard = vi.fn()
    subscribeIcons(heard)
    iconDrawing('delete', TABLE)
    expect(iconsAwaited()).toBe(true)
    await vi.waitFor(() => expect(heard).toHaveBeenCalled())
    expect(iconsAwaited()).toBe(false)
  })

  describe('a fetch that fails', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('rejects nothing, waits, and asks again on a draw after the wait', async () => {
      const unhandled = vi.fn()
      window.addEventListener('unhandledrejection', unhandled)
      const fetch = vi
        .fn<() => Promise<Record<string, IconDrawing>>>()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValue({ delete: TRASH })
      leftOutIcons(fetch)
      const heard = vi.fn()
      subscribeIcons(heard)

      expect(iconDrawing('delete', TABLE)).toEqual([])
      await vi.advanceTimersByTimeAsync(0)
      // Draws during the wait ask nothing.
      expect(iconDrawing('delete', TABLE)).toEqual([])
      expect(iconDrawing('archive', TABLE)).toEqual([])
      expect(fetch).toHaveBeenCalledTimes(1)
      expect(heard).not.toHaveBeenCalled()

      // The wait ends by telling the subscribers, and the first to draw again asks.
      await vi.advanceTimersByTimeAsync(2_000)
      expect(heard).toHaveBeenCalledTimes(1)
      expect(iconDrawing('delete', TABLE)).toEqual([])
      expect(fetch).toHaveBeenCalledTimes(2)
      await vi.advanceTimersByTimeAsync(0)
      expect(heard).toHaveBeenCalledTimes(2)
      expect(iconDrawing('delete', TABLE)).toBe(TRASH)
      expect(iconsAwaited()).toBe(false)

      window.removeEventListener('unhandledrejection', unhandled)
      expect(unhandled).not.toHaveBeenCalled()
    })

    it('asks three times in all, further apart each time, and then no more', async () => {
      const fetch = vi.fn(() => Promise.reject<Record<string, IconDrawing>>(new Error('gone')))
      leftOutIcons(fetch)
      subscribeIcons(() => {
        iconDrawing('delete', TABLE)
      })
      iconDrawing('delete', TABLE)
      await vi.advanceTimersByTimeAsync(1_999)
      expect(fetch).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(1)
      expect(fetch).toHaveBeenCalledTimes(2)
      await vi.advanceTimersByTimeAsync(3_999)
      expect(fetch).toHaveBeenCalledTimes(2)
      await vi.advanceTimersByTimeAsync(1)
      expect(fetch).toHaveBeenCalledTimes(3)
      await vi.advanceTimersByTimeAsync(60_000)
      expect(iconDrawing('delete', TABLE)).toEqual([])
      expect(fetch).toHaveBeenCalledTimes(3)
      // The drawings never arrived, so a gateway keeps what a server drew.
      expect(iconsAwaited()).toBe(true)
    })

    it('counts a fetch that throws as it is called as a failure', async () => {
      const fetch = vi.fn((): Promise<Record<string, IconDrawing>> => {
        throw new Error('no loader')
      })
      leftOutIcons(fetch)
      expect(iconDrawing('delete', TABLE)).toEqual([])
      expect(iconDrawing('delete', TABLE)).toEqual([])
      expect(fetch).toHaveBeenCalledTimes(1)
    })
  })

  it('returns the same empty drawing each time, so a store that compares by identity is stable', () => {
    expect(iconDrawing('delete', TABLE)).toBe(iconDrawing('archive', TABLE))
  })
})
