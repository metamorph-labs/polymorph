/**
 * What Linden Desk holds. A time is a day (`YYYY-MM-DD`) and a minute of that day on the clinics'
 * clock, so a visit at 09:30 is at 09:30 whatever zone the reader is in.
 */

export type Role = 'receptionist' | 'practitioner' | 'manager'

/** One weekday's opening hours in minutes of the day, or `null` when the clinic is closed. */
export interface DayHours {
  open: number
  close: number
}

export interface Room {
  id: string
  name: string
}

export interface Clinic {
  id: string
  name: string
  address: string
  phone: string
  /** Seven entries, Sunday first. */
  hours: (DayHours | null)[]
  rooms: Room[]
}

export type ServiceGroup = 'general' | 'nursing' | 'physio' | 'wellbeing'

export interface Service {
  id: string
  name: string
  group: ServiceGroup
  minutes: number
  /** In pence. */
  price: number
}

export interface Staff {
  id: string
  name: string
  role: Role
  /** What the person is: "GP", "Practice nurse", "Receptionist". */
  title: string
  clinicIds: string[]
  /** The groups of service a practitioner offers. Empty for the desk and the manager. */
  groups: ServiceGroup[]
  /** Contracted hours a week. */
  hours: number
}

export type Sex = 'female' | 'male' | 'other' | 'unsaid'
export type Smoking = 'never' | 'former' | 'current'
export type Consent = 'privacy' | 'treatment' | 'reminders' | 'sharing' | 'research'

export interface PatientNote {
  id: string
  /** An ISO moment. */
  at: string
  authorId: string
  text: string
}

export interface Patient {
  id: string
  first: string
  last: string
  preferred: string
  /** An ISO day. */
  dob: string
  sex: Sex
  /** E.164. */
  phone: string
  email: string
  address: string
  postcode: string
  emergencyName: string
  emergencyRelation: string
  emergencyPhone: string
  conditions: string[]
  allergies: string
  medications: string[]
  smoking: Smoking
  consents: Consent[]
  clinicId: string
  registered: string
  notes: PatientNote[]
  /** The record fails its first load in a visit, so the error state can be seen. */
  flaky?: boolean
}

export type AppointmentStatus = 'booked' | 'arrived' | 'completed' | 'no-show' | 'cancelled'

export type CancelReason = 'patient' | 'clinic' | 'unwell' | 'duplicate' | 'other'

export interface AppointmentEvent {
  at: string
  actorId: string
  kind: 'booked' | 'arrived' | 'completed' | 'no-show' | 'cancelled' | 'moved' | 'restored'
  detail?: string
}

export interface Appointment {
  id: string
  patientId: string
  staffId: string
  clinicId: string
  roomId: string
  serviceId: string
  day: string
  start: number
  minutes: number
  status: AppointmentStatus
  cancelReason?: CancelReason
  cancelNote?: string
  note: string
  reminder: boolean
  history: AppointmentEvent[]
}

export type ShiftKind = 'shift' | 'leave'

export interface Shift {
  id: string
  staffId: string
  clinicId: string
  day: string
  start: number
  end: number
  kind: ShiftKind
  /** A draft is not on the rota staff see, and booking does not read it. */
  state: 'published' | 'draft'
  /** A published shift that a draft takes away. It stays on the rota until the draft is published. */
  removed?: boolean
}

export type DayPart = 'morning' | 'afternoon' | 'evening'

export interface WaitlistEntry {
  id: string
  patientId: string
  clinicId: string
  serviceId: string
  /** `null` is anyone who offers the service. */
  staffId: string | null
  parts: DayPart[]
  note: string
  added: string
}

/** The seeded world. */
export interface Data {
  /** The clinics' day the data is built against. */
  today: string
  /** The minute of that day it is built against. Visits before it have happened. */
  minute: number
  clinics: Clinic[]
  services: Service[]
  staff: Staff[]
  patients: Patient[]
  appointments: Appointment[]
  shifts: Shift[]
  waitlist: WaitlistEntry[]
}

export const SERVICE_GROUPS: readonly ServiceGroup[] = ['general', 'nursing', 'physio', 'wellbeing']
export const CANCEL_REASONS: readonly CancelReason[] = [
  'patient',
  'unwell',
  'clinic',
  'duplicate',
  'other',
]
export const DAY_PARTS: readonly DayPart[] = ['morning', 'afternoon', 'evening']
export const CONSENTS: readonly Consent[] = [
  'privacy',
  'treatment',
  'reminders',
  'sharing',
  'research',
]
