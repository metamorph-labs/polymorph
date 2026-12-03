import type { Appointment, Patient, Staff } from '../data/types'
import { endOf, holdsTime, publishedShifts, type World } from './schedule'
import { addDays, startOfWeek, weekdayOf, type Weekday } from './time'

/** What the manager's page counts: how full the diary was, and who did not come. */

export interface Range {
  /** The first day counted. */
  from: string
  /** The last day counted. */
  to: string
}

/** The `days` days that end the day before `today`. */
export function rangeBefore(today: string, days: number): Range {
  return { from: addDays(today, -days), to: addDays(today, -1) }
}

const inRange = (day: string, range: Range) => day >= range.from && day <= range.to

interface Counted {
  visits: Appointment[]
  /** Minutes on the rota for practitioners. */
  rota: number
  /** Minutes of visits that held their time. */
  booked: number
}

function count(world: World, range: Range, clinicId: string | null): Counted {
  const practitioners = new Set(
    world.staff.filter((person) => person.role === 'practitioner').map((person) => person.id),
  )
  const visits = world.appointments.filter(
    (entry) => inRange(entry.day, range) && (clinicId === null || entry.clinicId === clinicId),
  )
  const rota = publishedShifts(world.shifts)
    .filter(
      (shift) =>
        shift.kind === 'shift' &&
        practitioners.has(shift.staffId) &&
        inRange(shift.day, range) &&
        (clinicId === null || shift.clinicId === clinicId),
    )
    .reduce((sum, shift) => sum + (shift.end - shift.start), 0)
  const booked = visits.filter(holdsTime).reduce((sum, entry) => sum + entry.minutes, 0)
  return { visits, rota, booked }
}

export interface Summary {
  visits: number
  /** Booked minutes over rota minutes, from 0 to 1. */
  utilisation: number
  /** Missed visits over the visits that were due, from 0 to 1. */
  noShowRate: number
  cancelRate: number
  missed: number
  cancelled: number
}

const share = (part: number, whole: number) => (whole === 0 ? 0 : part / whole)

export function summarise(world: World, range: Range, clinicId: string | null): Summary {
  const { visits, rota, booked } = count(world, range, clinicId)
  const missed = visits.filter((entry) => entry.status === 'no-show').length
  const cancelled = visits.filter((entry) => entry.status === 'cancelled').length
  const due = visits.length - cancelled
  return {
    visits: due,
    utilisation: share(booked, rota),
    noShowRate: share(missed, due),
    cancelRate: share(cancelled, visits.length),
    missed,
    cancelled,
  }
}

export interface HeatCell {
  weekday: Weekday
  hour: number
  /** Booked minutes over rota minutes in that hour, as a whole percentage, or `null` with no rota. */
  percent: number | null
}

/** How full each hour of each weekday was, over the hours any clinic counted is open. */
export function utilisationGrid(world: World, range: Range, clinicId: string | null): HeatCell[] {
  const rota = new Map<string, number>()
  const booked = new Map<string, number>()
  const spread = (into: Map<string, number>, day: string, start: number, end: number) => {
    const weekday = weekdayOf(day)
    for (let hour = Math.floor(start / 60); hour * 60 < end; hour += 1) {
      const minutes = Math.min(end, (hour + 1) * 60) - Math.max(start, hour * 60)
      const key = `${weekday}:${hour}`
      into.set(key, (into.get(key) ?? 0) + minutes)
    }
  }
  const practitioners = new Set(
    world.staff.filter((person) => person.role === 'practitioner').map((person) => person.id),
  )
  for (const shift of publishedShifts(world.shifts)) {
    if (shift.kind !== 'shift' || !practitioners.has(shift.staffId)) continue
    if (!inRange(shift.day, range) || (clinicId !== null && shift.clinicId !== clinicId)) continue
    spread(rota, shift.day, shift.start, shift.end)
  }
  for (const entry of world.appointments) {
    if (!holdsTime(entry) || !inRange(entry.day, range)) continue
    if (clinicId !== null && entry.clinicId !== clinicId) continue
    spread(booked, entry.day, entry.start, endOf(entry))
  }
  const hours = [...rota.keys()].map((key) => Number(key.split(':')[1]))
  if (hours.length === 0) return []
  const first = Math.min(...hours)
  const last = Math.max(...hours)
  const cells: HeatCell[] = []
  for (let weekday = 0; weekday < 7; weekday += 1) {
    for (let hour = first; hour <= last; hour += 1) {
      const on = rota.get(`${weekday}:${hour}`) ?? 0
      cells.push({
        weekday: weekday as Weekday,
        hour,
        percent:
          on === 0
            ? null
            : Math.min(100, Math.round(((booked.get(`${weekday}:${hour}`) ?? 0) / on) * 100)),
      })
    }
  }
  return cells
}

export interface StaffLine {
  staff: Staff
  visits: number
  missed: number
  /** From 0 to 1. */
  utilisation: number
}

export function byPractitioner(world: World, range: Range, clinicId: string | null): StaffLine[] {
  return world.staff
    .filter((person) => person.role === 'practitioner')
    .map((staff) => {
      const own: World = {
        ...world,
        staff: [staff],
        appointments: world.appointments.filter((entry) => entry.staffId === staff.id),
        shifts: world.shifts.filter((shift) => shift.staffId === staff.id),
      }
      const summary = summarise(own, range, clinicId)
      return {
        staff,
        visits: summary.visits,
        missed: summary.missed,
        utilisation: summary.utilisation,
      }
    })
    .filter((line) => line.visits > 0)
}

export interface WeekLine {
  /** The week's first day. */
  week: string
  visits: number
  missed: number
  /** A whole percentage. */
  rate: number
}

/** The no-show rate of each week the range touches, by the week's first day. */
export function byWeek(
  world: World,
  range: Range,
  clinicId: string | null,
  firstDay: Weekday,
): WeekLine[] {
  const weeks = new Map<string, { visits: number; missed: number }>()
  for (const entry of world.appointments) {
    if (!inRange(entry.day, range) || entry.status === 'cancelled') continue
    if (clinicId !== null && entry.clinicId !== clinicId) continue
    const week = startOfWeek(entry.day, firstDay)
    const line = weeks.get(week) ?? { visits: 0, missed: 0 }
    line.visits += 1
    if (entry.status === 'no-show') line.missed += 1
    weeks.set(week, line)
  }
  return [...weeks.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([week, line]) => ({
      week,
      ...line,
      rate: Math.round(share(line.missed, line.visits) * 1000) / 10,
    }))
}

export interface MissLine {
  patient: Patient
  missed: number
  visits: number
}

/** The patients who missed the most visits in the range, most first. */
export function mostMissed(
  world: World,
  patients: readonly Patient[],
  range: Range,
  clinicId: string | null,
  limit: number,
): MissLine[] {
  const lines = new Map<string, { missed: number; visits: number }>()
  for (const entry of world.appointments) {
    if (!inRange(entry.day, range) || entry.status === 'cancelled') continue
    if (clinicId !== null && entry.clinicId !== clinicId) continue
    const line = lines.get(entry.patientId) ?? { missed: 0, visits: 0 }
    line.visits += 1
    if (entry.status === 'no-show') line.missed += 1
    lines.set(entry.patientId, line)
  }
  return [...lines.entries()]
    .filter(([, line]) => line.missed > 0)
    .sort(([, a], [, b]) => b.missed - a.missed || a.visits - b.visits)
    .slice(0, limit)
    .flatMap(([id, line]) => {
      const patient = patients.find((entry) => entry.id === id)
      return patient === undefined ? [] : [{ patient, ...line }]
    })
}
