import { describe, expect, it } from 'vitest'

import { DATA, TODAY } from '../test/fixtures'
import {
  byPractitioner,
  byWeek,
  mostMissed,
  rangeBefore,
  summarise,
  utilisationGrid,
} from './insights'
import type { World } from './schedule'

const world: World = {
  clinics: DATA.clinics,
  services: DATA.services,
  staff: DATA.staff,
  appointments: DATA.appointments,
  shifts: DATA.shifts,
}
const range = rangeBefore(TODAY, 28)

describe('the period counted', () => {
  it('ends the day before today', () => {
    expect(range).toEqual({ from: '2026-11-05', to: '2026-12-02' })
  })
})

describe('the summary', () => {
  const all = summarise(world, range, null)

  it('gives shares between none and all', () => {
    for (const share of [all.utilisation, all.noShowRate, all.cancelRate]) {
      expect(share).toBeGreaterThan(0)
      expect(share).toBeLessThan(1)
    }
  })

  it('adds up over the clinics', () => {
    const each = DATA.clinics.map((clinic) => summarise(world, range, clinic.id))
    expect(each.reduce((sum, summary) => sum + summary.visits, 0)).toBe(all.visits)
    expect(each.reduce((sum, summary) => sum + summary.missed, 0)).toBe(all.missed)
  })

  it('counts nothing in a period with no visits', () => {
    expect(summarise(world, { from: '2020-01-01', to: '2020-01-28' }, null)).toMatchObject({
      visits: 0,
      utilisation: 0,
      noShowRate: 0,
    })
  })
})

describe('the breakdowns', () => {
  it('fills a grid of weekday by hour with whole percentages', () => {
    const grid = utilisationGrid(world, range, 'harbour')
    expect(grid.length % 7).toBe(0)
    const filled = grid.filter((cell) => cell.percent !== null)
    expect(filled.length).toBeGreaterThan(20)
    expect(filled.every((cell) => (cell.percent ?? -1) >= 0 && (cell.percent ?? 101) <= 100)).toBe(
      true,
    )
    // Harbour Street is closed on Sundays, so nobody is on its rota then.
    expect(grid.filter((cell) => cell.weekday === 0).every((cell) => cell.percent === null)).toBe(
      true,
    )
  })

  it('gives each practitioner the visits that are theirs', () => {
    const lines = byPractitioner(world, range, null)
    expect(lines.reduce((sum, line) => sum + line.visits, 0)).toBe(
      summarise(world, range, null).visits,
    )
  })

  it('gives each week its share of missed visits', () => {
    const weeks = byWeek(world, range, null, 1)
    expect(weeks.map((line) => line.week)).toEqual([
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
    ])
    expect(weeks.every((line) => line.rate >= 0 && line.rate <= 100)).toBe(true)
  })

  it('lists the patients who missed most, most first', () => {
    const lines = mostMissed(world, DATA.patients, range, null, 5)
    expect(lines.length).toBeGreaterThan(0)
    expect(lines.length).toBeLessThanOrEqual(5)
    const counts = lines.map((line) => line.missed)
    expect(counts).toEqual([...counts].sort((a, b) => b - a))
    expect(counts.every((count) => count > 0)).toBe(true)
  })
})
