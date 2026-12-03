import type { Consent, Patient } from '../data/types'
import type { PatientDraft } from '../state/reduce'
import { ageOn } from './time'

/**
 * The intake form's rules. A field's error is a key, and the words for it are in `words.ts`, so
 * the summary at the top and the text at the field are always the same sentence.
 */

export const INTAKE_FIELDS = [
  'first',
  'last',
  'dob',
  'sex',
  'phone',
  'email',
  'address',
  'postcode',
  'emergencyName',
  'emergencyRelation',
  'emergencyPhone',
  'hasAllergies',
  'allergies',
  'smoking',
  'clinicId',
  'privacy',
  'treatment',
] as const

export type IntakeField = (typeof INTAKE_FIELDS)[number]

export type IntakeProblem =
  'required' | 'future' | 'too-old' | 'phone' | 'email' | 'postcode' | 'same-phone' | 'duplicate'

export interface IntakeError {
  field: IntakeField
  problem: IntakeProblem
}

const PHONE = /^\+\d{9,15}$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const POSTCODE = /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s*\d[A-Za-z]{2}$/

const blank = (value: string) => value.trim() === ''

/** Every error in the draft, in the order of the form, which is the order of the summary. */
export function intakeErrors(
  draft: PatientDraft,
  patients: readonly Patient[],
  today: string,
): IntakeError[] {
  const errors: IntakeError[] = []
  const add = (field: IntakeField, problem: IntakeProblem) => errors.push({ field, problem })

  if (blank(draft.first)) add('first', 'required')
  if (blank(draft.last)) add('last', 'required')
  if (draft.dob === null) add('dob', 'required')
  else if (draft.dob > today) add('dob', 'future')
  else if (ageOn(draft.dob, today) > 120) add('dob', 'too-old')
  else if (!blank(draft.first) && !blank(draft.last)) {
    const same = patients.find(
      (patient) =>
        patient.id !== draft.id &&
        patient.dob === draft.dob &&
        patient.first.toLowerCase() === draft.first.trim().toLowerCase() &&
        patient.last.toLowerCase() === draft.last.trim().toLowerCase(),
    )
    if (same !== undefined) add('first', 'duplicate')
  }
  if (draft.sex === null) add('sex', 'required')

  if (blank(draft.phone)) add('phone', 'required')
  else if (!PHONE.test(draft.phone)) add('phone', 'phone')
  if (!blank(draft.email) && !EMAIL.test(draft.email.trim())) add('email', 'email')
  if (blank(draft.address)) add('address', 'required')
  if (blank(draft.postcode)) add('postcode', 'required')
  else if (!POSTCODE.test(draft.postcode.trim())) add('postcode', 'postcode')

  if (blank(draft.emergencyName)) add('emergencyName', 'required')
  if (blank(draft.emergencyRelation)) add('emergencyRelation', 'required')
  if (blank(draft.emergencyPhone)) add('emergencyPhone', 'required')
  else if (!PHONE.test(draft.emergencyPhone)) add('emergencyPhone', 'phone')
  else if (draft.emergencyPhone === draft.phone) add('emergencyPhone', 'same-phone')

  if (draft.hasAllergies === null) add('hasAllergies', 'required')
  if (draft.hasAllergies === 'yes' && blank(draft.allergies)) add('allergies', 'required')
  if (draft.smoking === null) add('smoking', 'required')

  if (draft.clinicId === null) add('clinicId', 'required')
  if (!draft.consents.includes('privacy')) add('privacy', 'required')
  if (!draft.consents.includes('treatment')) add('treatment', 'required')
  return errors
}

export const INTAKE_SECTIONS = ['contact', 'birth', 'emergency', 'medical', 'consents'] as const
export type IntakeSection = (typeof INTAKE_SECTIONS)[number]

const SECTION_OF: Record<IntakeField, IntakeSection> = {
  first: 'contact',
  last: 'contact',
  phone: 'contact',
  email: 'contact',
  address: 'contact',
  postcode: 'contact',
  dob: 'birth',
  sex: 'birth',
  emergencyName: 'emergency',
  emergencyRelation: 'emergency',
  emergencyPhone: 'emergency',
  hasAllergies: 'medical',
  allergies: 'medical',
  smoking: 'medical',
  clinicId: 'consents',
  privacy: 'consents',
  treatment: 'consents',
}

/** The sections with nothing left to fix. */
export function sectionsDone(errors: readonly IntakeError[]): IntakeSection[] {
  const open = new Set(errors.map((error) => SECTION_OF[error.field]))
  return INTAKE_SECTIONS.filter((section) => !open.has(section))
}

export function draftOf(patient: Patient): PatientDraft {
  return {
    id: patient.id,
    first: patient.first,
    last: patient.last,
    preferred: patient.preferred,
    dob: patient.dob,
    sex: patient.sex,
    phone: patient.phone,
    email: patient.email,
    address: patient.address,
    postcode: patient.postcode,
    emergencyName: patient.emergencyName,
    emergencyRelation: patient.emergencyRelation,
    emergencyPhone: patient.emergencyPhone,
    conditions: patient.conditions,
    hasAllergies: patient.allergies === '' ? 'no' : 'yes',
    allergies: patient.allergies,
    medications: patient.medications,
    smoking: patient.smoking,
    consents: patient.consents,
    clinicId: patient.clinicId,
  }
}

const CONSENT_ORDER: readonly Consent[] = [
  'privacy',
  'treatment',
  'reminders',
  'sharing',
  'research',
]

/** The patient a valid draft describes. `before` is the record being edited, whose notes are kept. */
export function patientOf(
  draft: PatientDraft,
  id: string,
  today: string,
  before: Patient | undefined,
): Patient {
  return {
    id,
    first: draft.first.trim(),
    last: draft.last.trim(),
    preferred: draft.preferred.trim(),
    dob: draft.dob ?? today,
    sex: draft.sex ?? 'unsaid',
    phone: draft.phone,
    email: draft.email.trim(),
    address: draft.address.trim(),
    postcode: draft.postcode.trim().toUpperCase(),
    emergencyName: draft.emergencyName.trim(),
    emergencyRelation: draft.emergencyRelation.trim(),
    emergencyPhone: draft.emergencyPhone,
    conditions: draft.conditions,
    allergies: draft.hasAllergies === 'yes' ? draft.allergies.trim() : '',
    medications: draft.medications,
    smoking: draft.smoking ?? 'never',
    consents: CONSENT_ORDER.filter((consent) => draft.consents.includes(consent)),
    clinicId: draft.clinicId ?? '',
    registered: before?.registered ?? today,
    notes: before?.notes ?? [],
  }
}

/** The next patient id: one past the highest number in use. */
export function nextPatientId(patients: readonly Patient[]): string {
  const highest = patients.reduce((max, patient) => Math.max(max, Number(patient.id.slice(2))), 0)
  return `p-${String(highest + 1).padStart(4, '0')}`
}
