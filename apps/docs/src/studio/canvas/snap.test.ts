import { describe, expect, it } from 'vitest'

import { lineUp } from './snap'

/** Lining a dragged frame up on the frames around it. */
describe('lining up', () => {
  const other = { x: 0, y: 0, width: 100, height: 100 }

  it('moves an edge within reach onto the nearest line, with a guide along it', () => {
    const lined = lineUp({ x: 104, y: 300, width: 50, height: 50 }, [other], 6)
    expect(lined).toMatchObject({ x: true, dx: -4, y: false, dy: 0 })
    expect(lined.guides).toEqual([{ axis: 'x', at: 100 }])
  })

  it('lines middles up', () => {
    const lined = lineUp({ x: 300, y: 27, width: 50, height: 50 }, [other], 6)
    expect(lined).toMatchObject({ y: true, dy: -2 })
    expect(lined.guides).toEqual([{ axis: 'y', at: 50 }])
  })

  it('lines up on both axes at once, each on its nearest line', () => {
    const lined = lineUp({ x: 2, y: 103, width: 50, height: 50 }, [other], 6)
    expect(lined).toMatchObject({ dx: -2, dy: -3, x: true, y: true })
  })

  it('leaves a box with nothing in reach where it is', () => {
    expect(lineUp({ x: 120, y: 120, width: 50, height: 50 }, [other], 6)).toEqual({
      dx: 0,
      dy: 0,
      guides: [],
      x: false,
      y: false,
    })
  })
})
