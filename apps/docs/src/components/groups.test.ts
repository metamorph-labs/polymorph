import { describe, expect, it } from 'vitest'

import { componentsByTier, TIERS } from '../registry'
import { GROUPS } from './groups'

describe('the site’s component order', () => {
  it('places every member of each tier exactly once, and names no member the tier lacks', () => {
    for (const tier of TIERS) {
      const placed = GROUPS[tier].flatMap((group) => group.members)
      expect(new Set(placed).size).toBe(placed.length)
      expect([...placed].sort()).toEqual(
        componentsByTier(tier)
          .map((component) => component.name)
          .sort(),
      )
    }
  })

  it('titles every group of a tier that has more than one', () => {
    for (const tier of TIERS) {
      const groups = GROUPS[tier]
      if (groups.length > 1) expect(groups.every((group) => group.title !== null)).toBe(true)
    }
  })
})
