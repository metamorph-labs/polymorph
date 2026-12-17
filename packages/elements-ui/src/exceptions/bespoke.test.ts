import { describe, expect, it } from 'vitest'

import { create } from '@polymorph/elements'

import { mountElement } from '../mount'
import '../layout/Grid'
import '../structure/Card'
import './Bespoke'

/** A box of the element's own, placed by its parent, holding `words`. */
function child(words: string): HTMLElement {
  const made = document.createElement('div')
  made.textContent = words
  return made
}

/**
 * A Bespoke zone that is a Grid's own child is the Grid's cell
 * (`design/components/grid.md`, A Bespoke zone as a cell). On a page the zone's
 * element stays in the document around the zone it renders and draws no box,
 * so the Grid's child is the element, not the zone. The Grid's span rules reach
 * the zone through the element as they reach a Card through `poly-card`
 * (`reach-through.ts`), so the zone takes one column and its children lie
 * inside it.
 */
describe('<poly-bespoke> in a <poly-grid>', () => {
  it('is one cell, and its children lie inside one column’s width', async () => {
    const [disc, badge] = [child('disc'), child('badge')]
    const { element } = await mountElement(
      'poly-grid',
      { columns: 3, gap: 0 },
      {
        children: [
          create('poly-card', {}, ['first']),
          create('poly-bespoke', { reason: 'A one-off promo illustration.' }, [disc, badge]),
          create('poly-card', {}, ['third']),
        ],
      },
    )
    const grid = element as unknown as HTMLElement
    const zone = grid.querySelector<HTMLElement>('[data-bespoke]') as HTMLElement
    const cardOf = (words: string) =>
      (
        [...grid.querySelectorAll<HTMLElement>('[data-member="card"]')].find((card) =>
          card.textContent?.includes(words),
        ) as HTMLElement
      ).getBoundingClientRect()
    const [first, third, cell] = [cardOf('first'), cardOf('third'), zone.getBoundingClientRect()]

    expect(getComputedStyle(zone).display).toBe('block')
    expect(first.width).toBeGreaterThan(100)
    expect(cell.width).toBeCloseTo(first.width, 0)
    expect(cell.top).toBeCloseTo(first.top, 0)
    for (const box of [disc.getBoundingClientRect(), badge.getBoundingClientRect()]) {
      expect(box.width).toBeGreaterThan(0)
      expect(box.left).toBeGreaterThanOrEqual(cell.left - 0.5)
      expect(box.right).toBeLessThanOrEqual(cell.right + 0.5)
    }
    // The third Card keeps the first row's third column.
    expect(third.top).toBeCloseTo(first.top, 0)
    expect(third.left).toBeGreaterThanOrEqual(cell.right - 0.5)
    // The zone still paints nothing.
    expect(getComputedStyle(zone).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    expect(getComputedStyle(zone).borderTopWidth).toBe('0px')
  })
})
