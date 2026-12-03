import { describe, expect, it } from 'vitest'

import type { Appointment, Clinic, Service, Shift, Staff } from '../data/types'
import { checkSlot, dayByStaff, freeSlots, hoursOn, lateBy, roomFor, type World } from './schedule'

const DAY = '2026-12-03'
const NOW = { day: DAY, minute: 600 }

const clinic: Clinic = {
  id: 'c',
  name: 'Clinic',
  address: '',
  phone: '',
  // Closed on Sunday, 08:00 to 18:00 on every other day.
  hours: [null, ...Array.from({ length: 6 }, () => ({ open: 480, close: 1080 }))],
  rooms: [
    { id: 'r1', name: 'Room 1' },
    { id: 'r2', name: 'Room 2' },
  ],
}
const other: Clinic = { ...clinic, id: 'd', name: 'Other' }
const service: Service = { id: 'sv', name: 'Visit', group: 'general', minutes: 30, price: 0 }
const person = (id: string): Staff => ({
  id,
  name: id,
  role: 'practitioner',
  title: 'GP',
  clinicIds: ['c'],
  groups: ['general'],
  hours: 37,
})
const shift = (patch: Partial<Shift>): Shift => ({
  id: `s-${patch.staffId ?? 'a'}-${patch.day ?? DAY}`,
  staffId: 'a',
  clinicId: 'c',
  day: DAY,
  start: 540,
  end: 1020,
  kind: 'shift',
  state: 'published',
  ...patch,
})
const visit = (patch: Partial<Appointment>): Appointment => ({
  id: `v-${patch.start ?? 0}-${patch.staffId ?? 'a'}`,
  patientId: 'p1',
  staffId: 'a',
  clinicId: 'c',
  roomId: 'r1',
  serviceId: 'sv',
  day: DAY,
  start: 660,
  minutes: 30,
  status: 'booked',
  note: '',
  reminder: true,
  history: [],
  ...patch,
})
const world = (patch: Partial<World> = {}): World => ({
  clinics: [clinic, other],
  services: [service],
  staff: [person('a'), person('b')],
  appointments: [],
  shifts: [shift({})],
  ...patch,
})
const ask = { clinicId: 'c', staffId: 'a', day: DAY, start: 660, minutes: 30 }

describe('opening hours', () => {
  it('reads a day’s hours from its weekday', () => {
    expect(hoursOn(clinic, '2026-12-06')).toBeNull()
    expect(hoursOn(clinic, DAY)).toEqual({ open: 480, close: 1080 })
  })
})

describe('checking a time', () => {
  it('allows a free time inside the hours and the shift', () => {
    expect(checkSlot(world(), ask, NOW)).toBeNull()
  })

  it('refuses a time that has passed', () => {
    expect(checkSlot(world(), { ...ask, start: 590 }, NOW)).toEqual({ kind: 'past' })
    expect(checkSlot(world(), { ...ask, day: '2026-12-02' }, NOW)).toEqual({ kind: 'past' })
  })

  it('refuses a day the clinic is closed', () => {
    expect(checkSlot(world(), { ...ask, day: '2026-12-06' }, NOW)).toEqual({ kind: 'closed' })
  })

  it('refuses a time before opening and one that runs past closing', () => {
    expect(checkSlot(world(), { ...ask, day: '2026-12-04', start: 450 }, NOW)).toEqual({
      kind: 'before-open',
      open: 480,
    })
    expect(checkSlot(world(), { ...ask, start: 1060 }, NOW)).toEqual({
      kind: 'after-close',
      close: 1080,
    })
  })

  it('refuses a practitioner who is on leave, elsewhere, off the rota or outside the shift', () => {
    const leave = world({ shifts: [shift({ kind: 'leave', start: 0, end: 0 })] })
    expect(checkSlot(leave, ask, NOW)).toEqual({ kind: 'leave' })
    const elsewhere = world({ shifts: [shift({ clinicId: 'd' })] })
    expect(checkSlot(elsewhere, ask, NOW)).toEqual({ kind: 'elsewhere', clinicId: 'd' })
    expect(checkSlot(world({ shifts: [] }), ask, NOW)).toEqual({ kind: 'off-rota' })
    expect(checkSlot(world(), { ...ask, start: 1010 }, NOW)).toEqual({
      kind: 'outside-shift',
      start: 540,
      end: 1020,
    })
  })

  it('does not read a draft shift', () => {
    const draft = world({ shifts: [shift({ state: 'draft' })] })
    expect(checkSlot(draft, ask, NOW)).toEqual({ kind: 'off-rota' })
  })

  it('refuses a clash with the practitioner’s other visit, and allows one that only touches', () => {
    const busy = world({ appointments: [visit({})] })
    expect(checkSlot(busy, { ...ask, start: 675 }, NOW)).toMatchObject({ kind: 'clash' })
    expect(checkSlot(busy, { ...ask, start: 690 }, NOW)).toBeNull()
  })

  it('does not clash with a cancelled visit, or with the visit being moved', () => {
    const cancelled = world({ appointments: [visit({ status: 'cancelled' })] })
    expect(checkSlot(cancelled, ask, NOW)).toBeNull()
    const moving = world({ appointments: [visit({ id: 'me' })] })
    expect(checkSlot(moving, { ...ask, start: 675, ignoreId: 'me' }, NOW)).toBeNull()
  })

  it('refuses a patient who is already somewhere else at that time', () => {
    const twice = world({
      shifts: [shift({}), shift({ staffId: 'b' })],
      appointments: [visit({ staffId: 'b', roomId: 'r2' })],
    })
    expect(checkSlot(twice, { ...ask, patientId: 'p1' }, NOW)).toMatchObject({
      kind: 'patient-clash',
    })
    expect(checkSlot(twice, { ...ask, patientId: 'p2' }, NOW)).toBeNull()
  })

  it('refuses a time with every room taken', () => {
    const full = world({
      staff: [person('a'), person('b'), person('x')],
      shifts: [shift({}), shift({ staffId: 'b' }), shift({ staffId: 'x' })],
      appointments: [
        visit({ staffId: 'b', roomId: 'r1', patientId: 'p2' }),
        visit({ staffId: 'x', roomId: 'r2', patientId: 'p3' }),
      ],
    })
    expect(roomFor(full, ask)).toBeNull()
    expect(checkSlot(full, ask, NOW)).toEqual({ kind: 'no-room' })
  })
})

describe('finding free times', () => {
  it('finds the first time in each part of the day, and none in the past', () => {
    const found = freeSlots(
      world(),
      { clinicId: 'c', service, staffId: 'a', from: DAY, limit: 3 },
      NOW,
    )
    expect(found.map((slot) => [slot.day, slot.start])).toEqual([
      [DAY, 600],
      [DAY, 720],
    ])
    expect(found.every((slot) => slot.day > DAY || slot.start >= NOW.minute)).toBe(true)
  })

  it('skips times a visit holds and keeps to the parts of the day asked for', () => {
    const busy = world({ appointments: [visit({ start: 720, minutes: 60 })] })
    const found = freeSlots(
      busy,
      { clinicId: 'c', service, staffId: 'a', from: DAY, parts: ['afternoon'], limit: 1 },
      NOW,
    )
    expect(found).toEqual([{ day: DAY, start: 780, minutes: 30, staffId: 'a', clinicId: 'c' }])
  })

  it('looks at everyone who offers the service when nobody is named', () => {
    const both = world({ shifts: [shift({ staffId: 'b', start: 900, end: 1020 })] })
    const found = freeSlots(both, { clinicId: 'c', service, staffId: null, from: DAY }, NOW)
    expect(found[0]).toMatchObject({ staffId: 'b', start: 900 })
  })
})

describe('a day by practitioner', () => {
  it('lists each visit in order with the free time between', () => {
    const day = world({
      appointments: [visit({ start: 600 }), visit({ start: 540, patientId: 'p2' })],
    })
    const column = dayByStaff(day, 'c', DAY).find((entry) => entry.staff?.id === 'a')
    expect(column?.items.map((item) => item.kind)).toEqual(['visit', 'gap', 'visit', 'gap'])
    expect(column?.held).toBe(2)
  })
})

describe('lateness', () => {
  it('counts the minutes a booked visit is past its start, today only', () => {
    expect(lateBy(visit({ start: 580 }), NOW)).toBe(20)
    expect(lateBy(visit({ start: 580, status: 'arrived' }), NOW)).toBe(0)
    expect(lateBy(visit({ start: 580, day: '2026-12-04' }), NOW)).toBe(0)
  })
})
