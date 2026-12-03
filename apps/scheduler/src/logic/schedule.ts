import type {
  Appointment,
  Clinic,
  DayHours,
  DayPart,
  Service,
  Shift,
  Staff,
  WaitlistEntry,
} from '../data/types'
import { addDays, overlaps, weekdayOf } from './time'

/**
 * The rules of the diary: when a clinic is open, who is on the rota, which times are free, and why
 * a time is refused. Every function reads the lists it is given and changes nothing.
 */

export interface World {
  clinics: readonly Clinic[]
  services: readonly Service[]
  staff: readonly Staff[]
  appointments: readonly Appointment[]
  shifts: readonly Shift[]
}

/** The clinics' day and minute now. */
export interface Now {
  day: string
  minute: number
}

/** A clinic's hours on a day, or `null` when it is closed. */
export function hoursOn(clinic: Clinic, day: string): DayHours | null {
  return clinic.hours[weekdayOf(day)] ?? null
}

/** The rota staff see and booking reads: what has been published. */
export function publishedShifts(shifts: readonly Shift[]): Shift[] {
  return shifts.filter((shift) => shift.state === 'published')
}

/** The rota as a manager is editing it: drafts in, and the published shifts they take away out. */
export function draftedShifts(shifts: readonly Shift[]): Shift[] {
  return shifts.filter((shift) => shift.removed !== true)
}

/** Whether a visit holds its time. A cancelled one gave it back. */
export function holdsTime(appointment: Appointment): boolean {
  return appointment.status !== 'cancelled'
}

export function endOf(appointment: Pick<Appointment, 'start' | 'minutes'>): number {
  return appointment.start + appointment.minutes
}

export function byTime(a: Appointment, b: Appointment): number {
  return a.day === b.day ? a.start - b.start : a.day < b.day ? -1 : 1
}

/** A day's visits at a clinic, earliest first. `clinicId` of `null` is every clinic. */
export function visitsOn(
  appointments: readonly Appointment[],
  day: string,
  clinicId: string | null,
): Appointment[] {
  return appointments
    .filter((entry) => entry.day === day && (clinicId === null || entry.clinicId === clinicId))
    .sort(byTime)
}

/** The practitioners who offer a service at a clinic. */
export function offering(world: World, service: Service, clinicId: string): Staff[] {
  return world.staff.filter(
    (person) =>
      person.role === 'practitioner' &&
      person.groups.includes(service.group) &&
      person.clinicIds.includes(clinicId),
  )
}

export type Problem =
  | { kind: 'past' }
  | { kind: 'closed' }
  | { kind: 'before-open'; open: number }
  | { kind: 'after-close'; close: number }
  | { kind: 'leave' }
  | { kind: 'elsewhere'; clinicId: string }
  | { kind: 'off-rota' }
  | { kind: 'outside-shift'; start: number; end: number }
  | { kind: 'clash'; with: Appointment }
  | { kind: 'patient-clash'; with: Appointment }
  | { kind: 'no-room' }

export interface SlotAsk {
  clinicId: string
  staffId: string
  day: string
  start: number
  minutes: number
  patientId?: string | null
  /** The visit being moved, which does not clash with itself. */
  ignoreId?: string
}

/**
 * Why a time cannot be booked, or `null` when it can. The first reason found is the one a person
 * can act on soonest: the clinic's hours before the rota, the rota before another visit.
 */
export function checkSlot(world: World, ask: SlotAsk, now: Now): Problem | null {
  const end = ask.start + ask.minutes
  if (ask.day < now.day || (ask.day === now.day && ask.start < now.minute)) return { kind: 'past' }

  const clinic = world.clinics.find((entry) => entry.id === ask.clinicId)
  const hours = clinic === undefined ? null : hoursOn(clinic, ask.day)
  if (clinic === undefined || hours === null) return { kind: 'closed' }
  if (ask.start < hours.open) return { kind: 'before-open', open: hours.open }
  if (end > hours.close) return { kind: 'after-close', close: hours.close }

  const days = publishedShifts(world.shifts).filter(
    (shift) => shift.staffId === ask.staffId && shift.day === ask.day,
  )
  if (days.some((shift) => shift.kind === 'leave')) return { kind: 'leave' }
  const here = days.filter((shift) => shift.clinicId === ask.clinicId)
  const other = days.find((shift) => shift.clinicId !== ask.clinicId)
  if (here.length === 0) {
    return other === undefined
      ? { kind: 'off-rota' }
      : { kind: 'elsewhere', clinicId: other.clinicId }
  }
  const cover = here.find((shift) => ask.start >= shift.start && end <= shift.end)
  if (cover === undefined) {
    const first = here[0] as Shift
    return { kind: 'outside-shift', start: first.start, end: first.end }
  }

  const sameDay = world.appointments.filter(
    (entry) => entry.day === ask.day && holdsTime(entry) && entry.id !== ask.ignoreId,
  )
  const clash = sameDay.find(
    (entry) => entry.staffId === ask.staffId && overlaps(ask.start, end, entry.start, endOf(entry)),
  )
  if (clash !== undefined) return { kind: 'clash', with: clash }
  if (ask.patientId !== undefined && ask.patientId !== null) {
    const own = sameDay.find(
      (entry) =>
        entry.patientId === ask.patientId && overlaps(ask.start, end, entry.start, endOf(entry)),
    )
    if (own !== undefined) return { kind: 'patient-clash', with: own }
  }
  if (roomFor(world, ask) === null) return { kind: 'no-room' }
  return null
}

/**
 * The room a visit takes: the one the practitioner is already using that day when it is free, and
 * otherwise the first free room. `null` when every room is taken.
 */
export function roomFor(world: World, ask: SlotAsk): string | null {
  const clinic = world.clinics.find((entry) => entry.id === ask.clinicId)
  if (clinic === undefined) return null
  const end = ask.start + ask.minutes
  const sameDay = world.appointments.filter(
    (entry) =>
      entry.day === ask.day &&
      entry.clinicId === ask.clinicId &&
      holdsTime(entry) &&
      entry.id !== ask.ignoreId,
  )
  const taken = new Set(
    sameDay
      .filter(
        (entry) =>
          entry.staffId !== ask.staffId && overlaps(ask.start, end, entry.start, endOf(entry)),
      )
      .map((entry) => entry.roomId),
  )
  const usual = sameDay.find((entry) => entry.staffId === ask.staffId)?.roomId
  if (usual !== undefined && !taken.has(usual) && clinic.rooms.some((room) => room.id === usual)) {
    return usual
  }
  // A room another practitioner uses that day stays theirs while any other is free.
  const theirs = new Set(
    sameDay.filter((entry) => entry.staffId !== ask.staffId).map((entry) => entry.roomId),
  )
  const free = clinic.rooms.filter((room) => !taken.has(room.id))
  return (free.find((room) => !theirs.has(room.id)) ?? free[0])?.id ?? null
}

export function partOf(minute: number): DayPart {
  if (minute < 720) return 'morning'
  return minute < 1020 ? 'afternoon' : 'evening'
}

export interface Slot {
  day: string
  start: number
  minutes: number
  staffId: string
  clinicId: string
}

export const slotKey = (slot: Slot) => `${slot.day}|${slot.start}|${slot.staffId}`

export interface SlotSearch {
  clinicId: string
  service: Service
  /** `null` is anyone who offers the service at the clinic. */
  staffId: string | null
  from: string
  patientId?: string | null
  /** The parts of the day wanted. Empty is any. */
  parts?: readonly DayPart[]
  /** How many times to find. */
  limit?: number
  /** How many days ahead to look. */
  horizon?: number
  ignoreId?: string
}

/**
 * The first free times for a service: for each day and practitioner, the earliest time in each
 * part of the day, so the choices spread over mornings and afternoons instead of listing one
 * morning five minutes apart.
 */
export function freeSlots(world: World, search: SlotSearch, now: Now): Slot[] {
  const { clinicId, service, limit = 6, horizon = 42, parts = [] } = search
  const people =
    search.staffId === null
      ? offering(world, service, clinicId)
      : world.staff.filter((person) => person.id === search.staffId)
  const found: Slot[] = []
  const first = search.from < now.day ? now.day : search.from
  for (let offset = 0; offset < horizon && found.length < limit; offset += 1) {
    const day = addDays(first, offset)
    const today: Slot[] = []
    for (const person of people) {
      const seen = new Set<DayPart>()
      const shifts = publishedShifts(world.shifts).filter(
        (shift) =>
          shift.staffId === person.id &&
          shift.day === day &&
          shift.clinicId === clinicId &&
          shift.kind === 'shift',
      )
      for (const shift of shifts) {
        for (let start = shift.start; start + service.minutes <= shift.end; start += 5) {
          const part = partOf(start)
          if (seen.has(part) || (parts.length > 0 && !parts.includes(part))) continue
          const ask: SlotAsk = {
            clinicId,
            staffId: person.id,
            day,
            start,
            minutes: service.minutes,
            patientId: search.patientId ?? null,
            ...(search.ignoreId === undefined ? {} : { ignoreId: search.ignoreId }),
          }
          if (checkSlot(world, ask, now) !== null) continue
          seen.add(part)
          today.push({ day, start, minutes: service.minutes, staffId: person.id, clinicId })
        }
      }
    }
    today.sort((a, b) => a.start - b.start)
    found.push(...today)
  }
  return found.slice(0, limit)
}

export type DayItem =
  { kind: 'visit'; appointment: Appointment } | { kind: 'gap'; start: number; end: number }

export interface DayColumn {
  key: string
  staff: Staff | null
  roomId: string | null
  shift: Shift | null
  items: DayItem[]
  /** The visits that hold their time. */
  held: number
  /** The visits that are over: completed or missed. */
  done: number
}

const SHORTEST_GAP = 10

function withGaps(visits: Appointment[], start: number, end: number): DayItem[] {
  const items: DayItem[] = []
  let cursor = start
  for (const appointment of visits) {
    if (appointment.start - cursor >= SHORTEST_GAP) {
      items.push({ kind: 'gap', start: cursor, end: appointment.start })
    }
    items.push({ kind: 'visit', appointment })
    cursor = Math.max(cursor, endOf(appointment))
  }
  if (end - cursor >= SHORTEST_GAP) items.push({ kind: 'gap', start: cursor, end })
  return items
}

const isDone = (appointment: Appointment) =>
  appointment.status === 'completed' || appointment.status === 'no-show'

/** A clinic's day as one column for each practitioner on the rota, with the free time between visits. */
export function dayByStaff(world: World, clinicId: string, day: string): DayColumn[] {
  const visits = visitsOn(world.appointments, day, clinicId).filter(holdsTime)
  const shifts = publishedShifts(world.shifts).filter(
    (shift) => shift.day === day && shift.clinicId === clinicId && shift.kind === 'shift',
  )
  const columns: DayColumn[] = []
  for (const shift of shifts.sort((a, b) => a.start - b.start)) {
    const staff = world.staff.find((person) => person.id === shift.staffId)
    if (staff === undefined || staff.role !== 'practitioner') continue
    const own = visits.filter((entry) => entry.staffId === staff.id)
    columns.push({
      key: staff.id,
      staff,
      roomId: own[0]?.roomId ?? null,
      shift,
      items: withGaps(own, shift.start, shift.end),
      held: own.length,
      done: own.filter(isDone).length,
    })
  }
  return columns
}

/** A clinic's day as one column for each room, with the free time inside opening hours. */
export function dayByRoom(world: World, clinicId: string, day: string): DayColumn[] {
  const clinic = world.clinics.find((entry) => entry.id === clinicId)
  const hours = clinic === undefined ? null : hoursOn(clinic, day)
  if (clinic === undefined || hours === null) return []
  const visits = visitsOn(world.appointments, day, clinicId).filter(holdsTime)
  return clinic.rooms.map((room) => {
    const own = visits.filter((entry) => entry.roomId === room.id)
    const first = own[0]
    return {
      key: room.id,
      staff: world.staff.find((person) => person.id === first?.staffId) ?? null,
      roomId: room.id,
      shift: null,
      items: withGaps(own, hours.open, hours.close),
      held: own.length,
      done: own.filter(isDone).length,
    }
  })
}

/** The waiting-list entries a freed time fits: the same clinic and kind of visit, and the practitioner asked for. */
export function waitersFor(
  world: World,
  waitlist: readonly WaitlistEntry[],
  freed: Appointment,
): WaitlistEntry[] {
  const freedService = world.services.find((entry) => entry.id === freed.serviceId)
  return waitlist.filter((entry) => {
    const service = world.services.find((candidate) => candidate.id === entry.serviceId)
    if (service === undefined || freedService === undefined) return false
    return (
      entry.clinicId === freed.clinicId &&
      entry.patientId !== freed.patientId &&
      service.group === freedService.group &&
      service.minutes <= freed.minutes &&
      (entry.staffId === null || entry.staffId === freed.staffId) &&
      (entry.parts.length === 0 || entry.parts.includes(partOf(freed.start)))
    )
  })
}

/** How late a booked visit is at a minute of its day, in minutes. Zero when it is not. */
export function lateBy(appointment: Appointment, now: Now): number {
  if (appointment.status !== 'booked' || appointment.day !== now.day) return 0
  return Math.max(0, now.minute - appointment.start)
}
