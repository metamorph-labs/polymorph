import { describe, expect, it } from 'vitest'

import type { Shift } from '../data/types'
import { initialState, reduce } from '../state/reduce'
import { DATA } from '../test/fixtures'
import {
  copyMonth,
  hoursOver,
  monthStatus,
  monthsWithChanges,
  shiftProblem,
  visitsUncovered,
} from './rota'
import type { World } from './schedule'
import { monthDays, monthOf } from './time'

const world: World = {
  clinics: DATA.clinics,
  services: DATA.services,
  staff: DATA.staff,
  appointments: DATA.appointments,
  shifts: DATA.shifts,
}
const shift = (patch: Partial<Shift>): Shift => ({
  id: 's-test',
  staffId: 'tomas',
  clinicId: 'harbour',
  day: '2026-12-11',
  start: 540,
  end: 780,
  kind: 'shift',
  state: 'draft',
  ...patch,
})

describe('a month’s state', () => {
  it('reads the seeded months: this one published, the one after next a draft', () => {
    expect(monthStatus(DATA.shifts, '2026-12', null).state).toBe('published')
    expect(monthStatus(DATA.shifts, '2027-02', null).state).toBe('draft')
    expect(monthStatus(DATA.shifts, '2027-06', null).state).toBe('empty')
    expect(monthsWithChanges(DATA.shifts)).toEqual(['2027-02'])
  })

  it('counts a change to a published month, and neither after it is published or discarded', () => {
    const published = DATA.shifts.find(
      (entry) => monthOf(entry.day) === '2026-12' && entry.kind === 'shift',
    )
    if (published === undefined) throw new Error('the seed holds no December shift')
    const changed = reduce(initialState(DATA, 'helen'), {
      type: 'saveShift',
      shift: { ...published, end: published.end - 60 },
    })
    expect(monthStatus(changed.shifts, '2026-12', null)).toEqual({ state: 'changed', changes: 2 })
    const after = reduce(changed, { type: 'publishMonth', month: '2026-12', label: '' })
    expect(monthStatus(after.shifts, '2026-12', null).state).toBe('published')
    expect(after.shifts.filter((entry) => entry.id.startsWith(published.id))).toHaveLength(1)
    const back = reduce(changed, { type: 'discardMonth', month: '2026-12', label: '' })
    expect(back.shifts).toEqual(DATA.shifts)
  })
})

describe('why a shift is refused', () => {
  const empty: World = { ...world, shifts: [] }

  it('allows a shift inside opening hours', () => {
    expect(shiftProblem(empty, shift({}))).toBeNull()
  })

  it('refuses a shift that ends before it starts, on a closed day or outside the hours', () => {
    expect(shiftProblem(empty, shift({ end: 500 }))).toEqual({ kind: 'order' })
    expect(shiftProblem(empty, shift({ day: '2026-12-13' }))).toEqual({ kind: 'closed' })
    expect(shiftProblem(empty, shift({ start: 300 }))).toMatchObject({ kind: 'outside-hours' })
  })

  it('refuses a second shift over the first, and leave on a day with a shift', () => {
    const one: World = { ...world, shifts: [shift({ id: 's-one', state: 'published' })] }
    expect(shiftProblem(one, shift({ start: 720, end: 900 }))).toMatchObject({ kind: 'overlap' })
    expect(shiftProblem(one, shift({ start: 780, end: 900 }))).toBeNull()
    expect(shiftProblem(one, shift({ kind: 'leave', start: 0, end: 0 }))).toMatchObject({
      kind: 'overlap',
    })
  })

  it('lets the draft that replaces a published shift sit over it', () => {
    const one: World = { ...world, shifts: [shift({ id: 's-one', state: 'published' })] }
    expect(shiftProblem(one, shift({ id: 's-one~', end: 840 }))).toBeNull()
  })
})

describe('what a change leaves uncovered', () => {
  const booked = DATA.appointments.find(
    (entry) => entry.status === 'booked' && entry.day > DATA.today,
  )
  if (booked === undefined) throw new Error('the seed holds no booked visit')

  it('counts every booked visit on a day of leave', () => {
    const left = visitsUncovered(DATA.appointments, booked.staffId, booked.day, null)
    expect(left.length).toBeGreaterThan(0)
    expect(left.every((entry) => entry.status === 'booked')).toBe(true)
  })

  it('counts none when the shift still covers them', () => {
    const cover = { start: 0, end: 1440, clinicId: booked.clinicId }
    const left = visitsUncovered(DATA.appointments, booked.staffId, booked.day, cover)
    expect(left.filter((entry) => entry.clinicId === booked.clinicId)).toEqual([])
  })
})

describe('copying a month', () => {
  it('fills an empty month from the weekdays of the month before, as drafts', () => {
    const drafts = copyMonth(DATA.shifts, '2026-12', '2027-06', 'harbour')
    expect(drafts.length).toBeGreaterThan(0)
    expect(drafts.every((entry) => entry.state === 'draft' && entry.kind === 'shift')).toBe(true)
    expect(drafts.every((entry) => monthOf(entry.day) === '2027-06')).toBe(true)
    expect(new Set(drafts.map((entry) => entry.id)).size).toBe(drafts.length)
  })
})

describe('planned hours', () => {
  it('adds a person’s shifts over the days asked for, less a long shift’s break, and leaves leave out', () => {
    const shifts = [
      shift({ id: 'a', day: '2026-12-01', start: 540, end: 1020 }),
      shift({ id: 'b', day: '2026-12-02', start: 540, end: 810 }),
      shift({ id: 'c', day: '2026-12-03', kind: 'leave', start: 0, end: 0 }),
      shift({ id: 'd', day: '2027-01-01' }),
    ]
    expect(hoursOver(shifts, 'tomas', monthDays('2026-12'))).toBe(11.5)
  })
})
