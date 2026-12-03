import type { Appointment, Shift } from '../data/types'
import { draftedShifts, endOf, holdsTime, hoursOn, publishedShifts, type World } from './schedule'
import { monthDays, monthOf, overlaps, weekdayOf } from './time'

/** The rota's rules: what state a month is in, why a shift is refused, and what a change touches. */

export type MonthState = 'empty' | 'draft' | 'published' | 'changed'

export interface MonthStatus {
  state: MonthState
  /** The drafts and the published shifts a draft takes away. */
  changes: number
}

/** Where a clinic's month stands. `clinicId` of `null` is every clinic. */
export function monthStatus(
  shifts: readonly Shift[],
  month: string,
  clinicId: string | null,
): MonthStatus {
  const inMonth = shifts.filter(
    (shift) => monthOf(shift.day) === month && (clinicId === null || shift.clinicId === clinicId),
  )
  const published = inMonth.filter((shift) => shift.state === 'published')
  const changes = inMonth.filter(
    (shift) => shift.state === 'draft' || shift.removed === true,
  ).length
  if (inMonth.length === 0) return { state: 'empty', changes: 0 }
  if (changes === 0) return { state: 'published', changes: 0 }
  return { state: published.length === 0 ? 'draft' : 'changed', changes }
}

/** The months that hold unpublished changes, earliest first. */
export function monthsWithChanges(shifts: readonly Shift[]): string[] {
  const months = new Set(
    shifts
      .filter((shift) => shift.state === 'draft' || shift.removed === true)
      .map((shift) => monthOf(shift.day)),
  )
  return [...months].sort()
}

export type ShiftProblem =
  | { kind: 'order' }
  | { kind: 'closed' }
  | { kind: 'outside-hours'; open: number; close: number }
  | { kind: 'overlap'; with: Shift }

/** Why a shift cannot be saved, or `null`. Leave is a whole day, so only its overlap is checked. */
export function shiftProblem(world: World, shift: Shift): ShiftProblem | null {
  if (shift.kind === 'shift') {
    if (shift.end <= shift.start) return { kind: 'order' }
    const clinic = world.clinics.find((entry) => entry.id === shift.clinicId)
    const hours = clinic === undefined ? null : hoursOn(clinic, shift.day)
    if (hours === null) return { kind: 'closed' }
    if (shift.start < hours.open || shift.end > hours.close) {
      return { kind: 'outside-hours', open: hours.open, close: hours.close }
    }
  }
  // A draft that replaces a published shift carries its id with a mark, and does not overlap it.
  const replaced = shift.id.endsWith('~') ? shift.id.slice(0, -1) : shift.id
  const other = draftedShifts(world.shifts).find(
    (entry) =>
      entry.id !== shift.id &&
      entry.id !== replaced &&
      entry.staffId === shift.staffId &&
      entry.day === shift.day &&
      (shift.kind === 'leave' ||
        entry.kind === 'leave' ||
        overlaps(shift.start, shift.end, entry.start, entry.end)),
  )
  return other === undefined ? null : { kind: 'overlap', with: other }
}

/**
 * The booked visits a change to a day would leave without cover: every one on a day of leave or a
 * removed shift, and the ones outside a shift's new hours.
 */
export function visitsUncovered(
  appointments: readonly Appointment[],
  staffId: string,
  day: string,
  cover: { start: number; end: number; clinicId: string } | null,
): Appointment[] {
  return appointments.filter(
    (entry) =>
      entry.staffId === staffId &&
      entry.day === day &&
      holdsTime(entry) &&
      entry.status === 'booked' &&
      (cover === null ||
        entry.clinicId !== cover.clinicId ||
        entry.start < cover.start ||
        endOf(entry) > cover.end),
  )
}

/**
 * Drafts for a month that has none, copied from the month before: each weekday takes the shifts of
 * that weekday's first full occurrence in the earlier month. Leave is not copied.
 */
export function copyMonth(
  shifts: readonly Shift[],
  from: string,
  to: string,
  clinicId: string | null,
): Shift[] {
  const source = publishedShifts(shifts).filter(
    (shift) =>
      monthOf(shift.day) === from &&
      (clinicId === null || shift.clinicId === clinicId) &&
      shift.removed !== true,
  )
  const pattern = new Map<number, Shift[]>()
  for (const day of monthDays(from)) {
    const weekday = weekdayOf(day)
    if (pattern.has(weekday)) continue
    const worked = source.filter((shift) => shift.day === day)
    if (worked.length > 0) pattern.set(weekday, worked)
  }
  return monthDays(to).flatMap((day) =>
    (pattern.get(weekdayOf(day)) ?? []).map((shift) => ({
      id: `s-${shift.staffId}-${shift.clinicId}-${day}`,
      staffId: shift.staffId,
      clinicId: shift.clinicId,
      day,
      start: shift.start,
      end: shift.end,
      kind: 'shift' as const,
      state: 'draft' as const,
    })),
  )
}

/** A shift of six hours or more holds an hour's break, which is not working time. */
const paid = (shift: Shift) => {
  const length = shift.end - shift.start
  return length >= 360 ? length - 60 : length
}

/** The hours a person works over some days, on the rota as it is being edited. */
export function hoursOver(
  shifts: readonly Shift[],
  staffId: string,
  days: readonly string[],
): number {
  const minutes = draftedShifts(shifts)
    .filter(
      (shift) => shift.staffId === staffId && shift.kind === 'shift' && days.includes(shift.day),
    )
    .reduce((sum, shift) => sum + paid(shift), 0)
  return Math.round((minutes / 60) * 10) / 10
}
