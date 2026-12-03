import type {
  Appointment,
  AppointmentEvent,
  AppointmentStatus,
  CancelReason,
  Clinic,
  Consent,
  Data,
  DayHours,
  DayPart,
  Patient,
  PatientNote,
  Service,
  Sex,
  Shift,
  Smoking,
  Staff,
  WaitlistEntry,
} from '../data/types'
import { monthOf } from '../logic/time'

/**
 * Everything a person changes in a session, and the one function that changes it. The state starts
 * from the seeded data. `store.tsx` keeps it in the browser's storage, so it is still there after
 * a reload.
 */

export type Density = 'compact' | 'standard' | 'comfortable'
export type Region = 'en-GB' | 'en-US'
export type ClockChoice = 'region' | '12' | '24'
export type WeekStartChoice = 'region' | '0' | '1' | '6'

export const REGIONS: readonly Region[] = ['en-GB', 'en-US']
export const CLOCKS: readonly ClockChoice[] = ['region', '12', '24']
export const WEEK_STARTS: readonly WeekStartChoice[] = ['region', '1', '0', '6']

export interface Prefs {
  /** `null` leaves the density to the theme. */
  density: Density | null
  region: Region
  clock: ClockChoice
  weekStart: WeekStartChoice
  /** The clinic the day and the calendar show. `null` is the person's own. */
  clinicId: string | null
  /** The accounts that have taken or skipped the tour. */
  toured: string[]
  /** Whether single keys act. */
  shortcuts: boolean
}

export const DEFAULT_PREFS: Prefs = {
  density: null,
  region: 'en-GB',
  clock: 'region',
  weekStart: 'region',
  clinicId: null,
  toured: [],
  shortcuts: true,
}

/** The intake form as it is being written. Every field is text or a choice, so nothing is lost. */
export interface PatientDraft {
  /** The patient being edited, or `null` for a new one. */
  id: string | null
  first: string
  last: string
  preferred: string
  dob: string | null
  sex: Sex | null
  phone: string
  email: string
  address: string
  postcode: string
  emergencyName: string
  emergencyRelation: string
  emergencyPhone: string
  conditions: string[]
  hasAllergies: 'yes' | 'no' | null
  allergies: string
  medications: string[]
  smoking: Smoking | null
  consents: Consent[]
  clinicId: string | null
}

export const EMPTY_PATIENT_DRAFT: PatientDraft = {
  id: null,
  first: '',
  last: '',
  preferred: '',
  dob: null,
  sex: null,
  phone: '',
  email: '',
  address: '',
  postcode: '',
  emergencyName: '',
  emergencyRelation: '',
  emergencyPhone: '',
  conditions: [],
  hasAllergies: null,
  allergies: '',
  medications: [],
  smoking: null,
  consents: [],
  clinicId: null,
}

/** The booking flow as far as it has got. */
export interface BookingDraft {
  step: number
  patientId: string | null
  clinicId: string | null
  serviceId: string | null
  /** `any` is whoever is free first. */
  staffId: string | null
  day: string | null
  /** The found time chosen, as `day|minute|staffId`. */
  slot: string | null
  /** Whether the time is typed by hand instead of chosen from the found ones. */
  own: boolean
  ownStart: number | null
  ownMinutes: number | null
  note: string
  reminder: boolean
  /** The waiting-list entry this booking answers, which is removed when it is made. */
  waitlistId: string | null
}

export const EMPTY_BOOKING_DRAFT: BookingDraft = {
  step: 0,
  patientId: null,
  clinicId: null,
  serviceId: null,
  staffId: 'any',
  day: null,
  slot: null,
  own: false,
  ownStart: null,
  ownMinutes: null,
  note: '',
  reminder: true,
  waitlistId: null,
}

/** What undo puts back: the lists as they were before the last change. */
export interface UndoPoint {
  label: string
  patients: Patient[]
  appointments: Appointment[]
  shifts: Shift[]
  waitlist: WaitlistEntry[]
  clinics: Clinic[]
  services: Service[]
}

export interface AppState {
  /** The moment the seeded data was built against, which builds the same data again. */
  base: { day: string; minute: number }
  accountId: string | null
  prefs: Prefs
  /** Each account's desk PIN, which unlocks the desk. */
  pins: Record<string, string>
  /** Whether the desk is locked: the person is signed in, and nothing shows until their PIN. */
  locked: boolean
  clinics: Clinic[]
  services: Service[]
  staff: Staff[]
  patients: Patient[]
  appointments: Appointment[]
  shifts: Shift[]
  waitlist: WaitlistEntry[]
  patientDraft: PatientDraft | null
  bookingDraft: BookingDraft | null
  undo: UndoPoint | null
}

export const SEEDED_PIN = '2468'

export function initialState(data: Data, accountId: string | null): AppState {
  return {
    base: { day: data.today, minute: data.minute },
    accountId,
    prefs: DEFAULT_PREFS,
    pins: Object.fromEntries(data.staff.map((person) => [person.id, SEEDED_PIN])),
    locked: false,
    clinics: data.clinics,
    services: data.services,
    staff: data.staff,
    patients: data.patients,
    appointments: data.appointments,
    shifts: data.shifts,
    waitlist: data.waitlist,
    patientDraft: null,
    bookingDraft: null,
    undo: null,
  }
}

export interface Move {
  day: string
  start: number
  minutes: number
  staffId: string
  clinicId: string
  roomId: string
}

export type Action =
  | { type: 'signIn'; accountId: string }
  | { type: 'signOut' }
  | { type: 'lock'; locked: boolean }
  | { type: 'pref'; prefs: Partial<Prefs> }
  | { type: 'toured'; accountId: string; seen: boolean }
  | { type: 'pin'; accountId: string; pin: string }
  | { type: 'reset'; data: Data }
  | { type: 'undo' }
  | { type: 'book'; appointment: Appointment; waitlistId: string | null; label: string }
  | {
      type: 'status'
      id: string
      status: Exclude<AppointmentStatus, 'cancelled'>
      event: AppointmentEvent
      label: string
    }
  | {
      type: 'cancel'
      id: string
      reason: CancelReason
      note: string
      event: AppointmentEvent
      label: string
    }
  | { type: 'move'; id: string; to: Move; event: AppointmentEvent; label: string }
  | { type: 'visitNote'; id: string; note: string }
  | { type: 'savePatient'; patient: Patient; label: string | null }
  | { type: 'deletePatient'; id: string; label: string }
  | { type: 'addNote'; patientId: string; note: PatientNote }
  | { type: 'deleteNote'; patientId: string; noteId: string; label: string }
  | { type: 'patientDraft'; draft: PatientDraft | null }
  | { type: 'bookingDraft'; draft: BookingDraft | null }
  | { type: 'addWait'; entry: WaitlistEntry; label: string }
  | { type: 'removeWait'; id: string; label: string }
  | { type: 'saveShift'; shift: Shift }
  | { type: 'removeShift'; id: string }
  | { type: 'publishMonth'; month: string; label: string }
  | { type: 'discardMonth'; month: string; label: string }
  | { type: 'copyMonth'; shifts: Shift[] }
  | { type: 'hours'; clinicId: string; weekday: number; hours: DayHours | null }
  | { type: 'addRoom'; clinicId: string; room: { id: string; name: string } }
  | { type: 'renameRoom'; clinicId: string; roomId: string; name: string }
  | { type: 'removeRoom'; clinicId: string; roomId: string; label: string }
  | { type: 'saveService'; service: Service }
  | { type: 'removeService'; id: string; label: string }

export type { DayPart }

function snapshot(state: AppState, label: string): UndoPoint {
  return {
    label,
    patients: state.patients,
    appointments: state.appointments,
    shifts: state.shifts,
    waitlist: state.waitlist,
    clinics: state.clinics,
    services: state.services,
  }
}

function mapAppointment(
  state: AppState,
  id: string,
  change: (appointment: Appointment) => Appointment,
): Appointment[] {
  return state.appointments.map((entry) => (entry.id === id ? change(entry) : entry))
}

function mapClinic(state: AppState, id: string, change: (clinic: Clinic) => Clinic): Clinic[] {
  return state.clinics.map((entry) => (entry.id === id ? change(entry) : entry))
}

export function reduce(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'signIn':
      return { ...state, accountId: action.accountId, locked: false, undo: null }
    case 'signOut':
      return { ...state, accountId: null, locked: false, undo: null }
    case 'lock':
      return { ...state, locked: action.locked, undo: action.locked ? null : state.undo }
    case 'pref':
      return { ...state, prefs: { ...state.prefs, ...action.prefs } }
    case 'toured': {
      const others = state.prefs.toured.filter((id) => id !== action.accountId)
      return {
        ...state,
        prefs: { ...state.prefs, toured: action.seen ? [...others, action.accountId] : others },
      }
    }
    case 'pin':
      return { ...state, pins: { ...state.pins, [action.accountId]: action.pin } }
    case 'reset':
      return { ...initialState(action.data, state.accountId), prefs: state.prefs, pins: state.pins }
    case 'undo':
      if (state.undo === null) return state
      return {
        ...state,
        patients: state.undo.patients,
        appointments: state.undo.appointments,
        shifts: state.undo.shifts,
        waitlist: state.undo.waitlist,
        clinics: state.undo.clinics,
        services: state.undo.services,
        undo: null,
      }
    case 'book':
      return {
        ...state,
        appointments: [...state.appointments, action.appointment],
        waitlist:
          action.waitlistId === null
            ? state.waitlist
            : state.waitlist.filter((entry) => entry.id !== action.waitlistId),
        undo: snapshot(state, action.label),
      }
    case 'status':
      return {
        ...state,
        appointments: mapAppointment(state, action.id, (entry) => ({
          ...entry,
          status: action.status,
          history: [...entry.history, action.event],
        })),
        undo: snapshot(state, action.label),
      }
    case 'cancel':
      return {
        ...state,
        appointments: mapAppointment(state, action.id, (entry) => ({
          ...entry,
          status: 'cancelled',
          cancelReason: action.reason,
          cancelNote: action.note,
          history: [...entry.history, action.event],
        })),
        undo: snapshot(state, action.label),
      }
    case 'move':
      return {
        ...state,
        appointments: mapAppointment(state, action.id, (entry) => ({
          ...entry,
          ...action.to,
          status: 'booked',
          history: [...entry.history, action.event],
        })),
        undo: snapshot(state, action.label),
      }
    case 'visitNote':
      return {
        ...state,
        appointments: mapAppointment(state, action.id, (entry) => ({
          ...entry,
          note: action.note,
        })),
      }
    case 'savePatient': {
      const known = state.patients.some((entry) => entry.id === action.patient.id)
      return {
        ...state,
        patients: known
          ? state.patients.map((entry) => (entry.id === action.patient.id ? action.patient : entry))
          : [...state.patients, action.patient],
        undo: action.label === null ? state.undo : snapshot(state, action.label),
      }
    }
    case 'deletePatient':
      return {
        ...state,
        patients: state.patients.filter((entry) => entry.id !== action.id),
        appointments: state.appointments.filter((entry) => entry.patientId !== action.id),
        waitlist: state.waitlist.filter((entry) => entry.patientId !== action.id),
        undo: snapshot(state, action.label),
      }
    case 'addNote':
      return {
        ...state,
        patients: state.patients.map((entry) =>
          entry.id === action.patientId
            ? { ...entry, notes: [action.note, ...entry.notes] }
            : entry,
        ),
      }
    case 'deleteNote':
      return {
        ...state,
        patients: state.patients.map((entry) =>
          entry.id === action.patientId
            ? { ...entry, notes: entry.notes.filter((note) => note.id !== action.noteId) }
            : entry,
        ),
        undo: snapshot(state, action.label),
      }
    case 'patientDraft':
      return { ...state, patientDraft: action.draft }
    case 'bookingDraft':
      return { ...state, bookingDraft: action.draft }
    case 'addWait':
      return {
        ...state,
        waitlist: [...state.waitlist, action.entry],
        undo: snapshot(state, action.label),
      }
    case 'removeWait':
      return {
        ...state,
        waitlist: state.waitlist.filter((entry) => entry.id !== action.id),
        undo: snapshot(state, action.label),
      }
    case 'saveShift': {
      // A change to a published shift is a draft beside it, and the published one is marked as
      // going. Staff keep seeing the published shift until the month is published again.
      const old = state.shifts.find((entry) => entry.id === action.shift.id)
      if (old === undefined) return { ...state, shifts: [...state.shifts, action.shift] }
      if (old.state === 'draft') {
        return {
          ...state,
          shifts: state.shifts.map((entry) => (entry.id === old.id ? action.shift : entry)),
        }
      }
      return {
        ...state,
        shifts: [
          ...state.shifts.map((entry) =>
            entry.id === old.id ? { ...entry, removed: true } : entry,
          ),
          { ...action.shift, id: `${old.id}~`, state: 'draft' },
        ],
      }
    }
    case 'removeShift': {
      const old = state.shifts.find((entry) => entry.id === action.id)
      if (old === undefined) return state
      if (old.state === 'draft') {
        // Taking away the draft that replaced a published shift leaves the published one going.
        return { ...state, shifts: state.shifts.filter((entry) => entry.id !== old.id) }
      }
      return {
        ...state,
        shifts: state.shifts.map((entry) =>
          entry.id === old.id ? { ...entry, removed: true } : entry,
        ),
      }
    }
    case 'publishMonth':
      return {
        ...state,
        shifts: state.shifts.flatMap((entry) => {
          if (monthOf(entry.day) !== action.month) return [entry]
          if (entry.removed === true) return []
          return entry.state === 'draft' ? [{ ...entry, state: 'published' as const }] : [entry]
        }),
        undo: snapshot(state, action.label),
      }
    case 'discardMonth':
      return {
        ...state,
        shifts: state.shifts.flatMap((entry) => {
          if (monthOf(entry.day) !== action.month) return [entry]
          if (entry.state === 'draft') return []
          if (entry.removed === true) {
            const { removed: _removed, ...kept } = entry
            return [kept]
          }
          return [entry]
        }),
        undo: snapshot(state, action.label),
      }
    case 'copyMonth':
      return { ...state, shifts: [...state.shifts, ...action.shifts] }
    case 'hours':
      return {
        ...state,
        clinics: mapClinic(state, action.clinicId, (clinic) => ({
          ...clinic,
          hours: clinic.hours.map((entry, index) =>
            index === action.weekday ? action.hours : entry,
          ),
        })),
      }
    case 'addRoom':
      return {
        ...state,
        clinics: mapClinic(state, action.clinicId, (clinic) => ({
          ...clinic,
          rooms: [...clinic.rooms, action.room],
        })),
      }
    case 'renameRoom':
      return {
        ...state,
        clinics: mapClinic(state, action.clinicId, (clinic) => ({
          ...clinic,
          rooms: clinic.rooms.map((room) =>
            room.id === action.roomId ? { ...room, name: action.name } : room,
          ),
        })),
      }
    case 'removeRoom':
      return {
        ...state,
        clinics: mapClinic(state, action.clinicId, (clinic) => ({
          ...clinic,
          rooms: clinic.rooms.filter((room) => room.id !== action.roomId),
        })),
        undo: snapshot(state, action.label),
      }
    case 'saveService': {
      const known = state.services.some((entry) => entry.id === action.service.id)
      return {
        ...state,
        services: known
          ? state.services.map((entry) => (entry.id === action.service.id ? action.service : entry))
          : [...state.services, action.service],
      }
    }
    case 'removeService':
      return {
        ...state,
        services: state.services.filter((entry) => entry.id !== action.id),
        undo: snapshot(state, action.label),
      }
  }
}
