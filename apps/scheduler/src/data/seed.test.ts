import { describe, expect, it } from 'vitest'

import { checkSlot, endOf, holdsTime, hoursOn, publishedShifts } from '../logic/schedule'
import { addDays, overlaps } from '../logic/time'
import { DATA, NOW_MINUTE, TODAY } from '../test/fixtures'
import { buildData } from './seed'

describe('the seeded clinics', () => {
  it('is the same data every time it is built for the same moment', () => {
    expect(buildData(TODAY, NOW_MINUTE)).toEqual(DATA)
  })

  it('holds three clinics, a dozen staff and a few hundred patients', () => {
    expect(DATA.clinics).toHaveLength(3)
    expect(DATA.staff).toHaveLength(12)
    expect(DATA.patients.length).toBeGreaterThanOrEqual(300)
    expect(new Set(DATA.patients.map((patient) => patient.id)).size).toBe(DATA.patients.length)
  })

  it('fills today and reaches two months back and two months on', () => {
    const today = DATA.appointments.filter((entry) => entry.day === TODAY && holdsTime(entry))
    expect(today.length).toBeGreaterThan(40)
    const days = DATA.appointments.map((entry) => entry.day).sort()
    expect(days[0] && days[0] <= addDays(TODAY, -55)).toBe(true)
    expect((days.at(-1) ?? '') >= addDays(TODAY, 55)).toBe(true)
  })

  it('books every visit inside opening hours and its practitioner’s shift', () => {
    const shifts = publishedShifts(DATA.shifts)
    for (const entry of DATA.appointments) {
      const clinic = DATA.clinics.find((candidate) => candidate.id === entry.clinicId)
      const hours = clinic === undefined ? null : hoursOn(clinic, entry.day)
      expect(hours, `${entry.id} is on a closed day`).not.toBeNull()
      expect(entry.start >= (hours?.open ?? 0) && endOf(entry) <= (hours?.close ?? 0)).toBe(true)
      const covered = shifts.some(
        (shift) =>
          shift.staffId === entry.staffId &&
          shift.day === entry.day &&
          shift.clinicId === entry.clinicId &&
          shift.kind === 'shift' &&
          entry.start >= shift.start &&
          endOf(entry) <= shift.end,
      )
      expect(covered, `${entry.id} is outside its practitioner's shift`).toBe(true)
    }
  })

  it('never gives a practitioner or a room two visits at once', () => {
    const held = DATA.appointments.filter(holdsTime)
    const byDay = new Map<string, typeof held>()
    for (const entry of held) byDay.set(entry.day, [...(byDay.get(entry.day) ?? []), entry])
    for (const day of byDay.values()) {
      for (const [index, a] of day.entries()) {
        for (const b of day.slice(index + 1)) {
          if (!overlaps(a.start, endOf(a), b.start, endOf(b))) continue
          expect(a.staffId === b.staffId, `${a.id} and ${b.id} share a practitioner`).toBe(false)
          expect(
            a.clinicId === b.clinicId && a.roomId === b.roomId,
            `${a.id} and ${b.id} share a room`,
          ).toBe(false)
        }
      }
    }
  })

  it('has let the day’s earlier visits happen and left the later ones booked', () => {
    const today = DATA.appointments.filter((entry) => entry.day === TODAY)
    expect(today.some((entry) => entry.status === 'completed')).toBe(true)
    expect(today.some((entry) => entry.status === 'booked' && entry.start > NOW_MINUTE)).toBe(true)
    const future = DATA.appointments.filter((entry) => entry.day > TODAY)
    expect(future.every((entry) => entry.status === 'booked' || entry.status === 'cancelled')).toBe(
      true,
    )
  })

  it('leaves free time today that the booking rules accept', () => {
    const world = { ...DATA }
    const tomorrow = addDays(TODAY, 1)
    const open = DATA.staff.some((person) =>
      [540, 600, 660, 720, 840, 900].some(
        (start) =>
          checkSlot(
            world,
            { clinicId: 'harbour', staffId: person.id, day: tomorrow, start, minutes: 15 },
            { day: TODAY, minute: NOW_MINUTE },
          ) === null,
      ),
    )
    expect(open).toBe(true)
  })

  it('keeps a waiting list and one record that fails its first load', () => {
    expect(DATA.waitlist.length).toBeGreaterThanOrEqual(6)
    expect(DATA.patients.filter((patient) => patient.flaky === true)).toHaveLength(1)
  })
})
