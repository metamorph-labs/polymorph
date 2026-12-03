import { describe, expect, it } from 'vitest'

import { EMPTY_PATIENT_DRAFT, type PatientDraft } from '../state/reduce'
import { DATA, TODAY } from '../test/fixtures'
import { draftOf, intakeErrors, nextPatientId, patientOf, sectionsDone } from './intake'

const VALID: PatientDraft = {
  ...EMPTY_PATIENT_DRAFT,
  first: 'Wren',
  last: 'Okafor-Lindqvist',
  dob: '1990-02-28',
  sex: 'female',
  phone: '+447700900123',
  address: '4 Tanner’s Yard',
  postcode: 'lr1 4qd',
  emergencyName: 'Sam Okafor',
  emergencyRelation: 'Partner',
  emergencyPhone: '+447700900124',
  hasAllergies: 'no',
  smoking: 'never',
  consents: ['privacy', 'treatment'],
  clinicId: 'harbour',
}
const problems = (draft: PatientDraft) =>
  intakeErrors(draft, DATA.patients, TODAY).map((error) => `${error.field}:${error.problem}`)

describe('the intake form’s rules', () => {
  it('passes a complete form', () => {
    expect(problems(VALID)).toEqual([])
  })

  it('lists every missing answer of an empty form, in the form’s order', () => {
    expect(problems(EMPTY_PATIENT_DRAFT)).toEqual([
      'first:required',
      'last:required',
      'dob:required',
      'sex:required',
      'phone:required',
      'address:required',
      'postcode:required',
      'emergencyName:required',
      'emergencyRelation:required',
      'emergencyPhone:required',
      'hasAllergies:required',
      'smoking:required',
      'clinicId:required',
      'privacy:required',
      'treatment:required',
    ])
  })

  it('refuses a date of birth in the future or too long ago', () => {
    expect(problems({ ...VALID, dob: '2026-12-04' })).toEqual(['dob:future'])
    expect(problems({ ...VALID, dob: '1899-01-01' })).toEqual(['dob:too-old'])
    expect(problems({ ...VALID, dob: TODAY })).toEqual([])
  })

  it('refuses a phone, an email and a postcode that are not whole', () => {
    expect(problems({ ...VALID, phone: '+4477' })).toEqual(['phone:phone'])
    expect(problems({ ...VALID, email: 'wren@' })).toEqual(['email:email'])
    expect(problems({ ...VALID, email: 'wren@example.org' })).toEqual([])
    expect(problems({ ...VALID, postcode: '12345' })).toEqual(['postcode:postcode'])
  })

  it('wants the emergency contact on another number', () => {
    expect(problems({ ...VALID, emergencyPhone: VALID.phone })).toEqual([
      'emergencyPhone:same-phone',
    ])
  })

  it('asks what the allergies are only when there are some', () => {
    expect(problems({ ...VALID, hasAllergies: 'yes' })).toEqual(['allergies:required'])
    expect(problems({ ...VALID, hasAllergies: 'yes', allergies: 'Latex' })).toEqual([])
  })

  it('refuses a second record for the same name and date of birth, but not the record itself', () => {
    const known = DATA.patients[0]
    if (known === undefined) throw new Error('the seed holds no patients')
    const same = { ...VALID, first: known.first.toUpperCase(), last: known.last, dob: known.dob }
    expect(problems(same)).toEqual(['first:duplicate'])
    expect(problems({ ...same, id: known.id })).toEqual([])
  })

  it('counts a section as done when nothing in it needs fixing', () => {
    const errors = intakeErrors({ ...VALID, phone: '', smoking: null }, DATA.patients, TODAY)
    expect(sectionsDone(errors)).toEqual(['birth', 'emergency', 'consents'])
  })
})

describe('a draft and its patient', () => {
  it('writes a draft as a tidy record', () => {
    const patient = patientOf({ ...VALID, allergies: 'ignored' }, 'p-9000', TODAY, undefined)
    expect(patient).toMatchObject({
      id: 'p-9000',
      postcode: 'LR1 4QD',
      allergies: '',
      registered: TODAY,
      notes: [],
    })
  })

  it('reads a record back as the same draft, and keeps its notes and its first day', () => {
    const known = DATA.patients.find((patient) => patient.notes.length > 0) ?? DATA.patients[0]
    if (known === undefined) throw new Error('the seed holds no patients')
    const { flaky: _flaky, ...plain } = known
    expect(patientOf(draftOf(known), known.id, TODAY, known)).toEqual(plain)
  })

  it('numbers a new patient one past the highest', () => {
    expect(nextPatientId(DATA.patients)).toBe(
      `p-${String(DATA.patients.length + 1).padStart(4, '0')}`,
    )
  })
})
