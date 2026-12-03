import { describe, expect, it } from 'vitest'

import type { Appointment } from '../data/types'
import { DATA, TODAY } from '../test/fixtures'
import { DEFAULT_PREFS, initialState, reduce, SEEDED_PIN, type AppState } from './reduce'

const start = (): AppState => initialState(DATA, 'priya')
const event = { at: '2026-12-03T10:40:00.000Z', actorId: 'priya', kind: 'booked' as const }
const booked = DATA.appointments.find(
  (entry) => entry.day === TODAY && entry.status === 'booked',
) as Appointment
const fresh: Appointment = {
  ...booked,
  id: 'a-new',
  day: '2026-12-10',
  history: [event],
}

describe('signing in and out', () => {
  it('keeps the data and the choices when the person changes', () => {
    const chosen = reduce(start(), { type: 'pref', prefs: { clock: '12' } })
    const out = reduce(chosen, { type: 'signOut' })
    expect(out.accountId).toBeNull()
    expect(out.prefs.clock).toBe('12')
    expect(reduce(out, { type: 'signIn', accountId: 'helen' }).accountId).toBe('helen')
  })

  it('remembers who has taken the tour, and forgets on a replay', () => {
    const seen = reduce(start(), { type: 'toured', accountId: 'priya', seen: true })
    expect(seen.prefs.toured).toEqual(['priya'])
    const again = reduce(seen, { type: 'toured', accountId: 'priya', seen: false })
    expect(again.prefs.toured).toEqual([])
  })

  it('changes one person’s PIN', () => {
    const changed = reduce(start(), { type: 'pin', accountId: 'priya', pin: '1357' })
    expect(changed.pins.priya).toBe('1357')
    expect(changed.pins.helen).toBe(SEEDED_PIN)
  })
})

describe('visits', () => {
  it('books a visit, takes its patient off the waiting list, and undoes both', () => {
    const waiting = DATA.waitlist[0]
    if (waiting === undefined) throw new Error('the seed holds no waiting list')
    const after = reduce(start(), {
      type: 'book',
      appointment: fresh,
      waitlistId: waiting.id,
      label: 'Booked',
    })
    expect(after.appointments.at(-1)).toEqual(fresh)
    expect(after.waitlist.some((entry) => entry.id === waiting.id)).toBe(false)
    const undone = reduce(after, { type: 'undo' })
    expect(undone.appointments).toEqual(DATA.appointments)
    expect(undone.waitlist).toEqual(DATA.waitlist)
    expect(undone.undo).toBeNull()
  })

  it('checks a patient in and writes it in the visit’s history', () => {
    const after = reduce(start(), {
      type: 'status',
      id: booked.id,
      status: 'arrived',
      event: { ...event, kind: 'arrived' },
      label: 'Checked in',
    })
    const visit = after.appointments.find((entry) => entry.id === booked.id)
    expect(visit?.status).toBe('arrived')
    expect(visit?.history.at(-1)?.kind).toBe('arrived')
  })

  it('cancels with a reason and keeps the visit on record', () => {
    const after = reduce(start(), {
      type: 'cancel',
      id: booked.id,
      reason: 'patient',
      note: 'Called at nine',
      event: { ...event, kind: 'cancelled' },
      label: 'Cancelled',
    })
    expect(after.appointments).toHaveLength(DATA.appointments.length)
    expect(after.appointments.find((entry) => entry.id === booked.id)).toMatchObject({
      status: 'cancelled',
      cancelReason: 'patient',
      cancelNote: 'Called at nine',
    })
  })

  it('moves a visit to another day and time', () => {
    const after = reduce(start(), {
      type: 'move',
      id: booked.id,
      to: {
        day: '2026-12-11',
        start: 600,
        minutes: booked.minutes,
        staffId: booked.staffId,
        clinicId: booked.clinicId,
        roomId: booked.roomId,
      },
      event: { ...event, kind: 'moved' },
      label: 'Moved',
    })
    expect(after.appointments.find((entry) => entry.id === booked.id)).toMatchObject({
      day: '2026-12-11',
      start: 600,
      status: 'booked',
    })
  })
})

describe('patients', () => {
  const patient = DATA.patients[3]
  if (patient === undefined) throw new Error('the seed holds too few patients')

  it('deletes a patient with their visits and their place in the queue, and undoes it', () => {
    const after = reduce(start(), { type: 'deletePatient', id: patient.id, label: 'Deleted' })
    expect(after.patients.some((entry) => entry.id === patient.id)).toBe(false)
    expect(after.appointments.some((entry) => entry.patientId === patient.id)).toBe(false)
    const undone = reduce(after, { type: 'undo' })
    expect(undone.patients).toEqual(DATA.patients)
    expect(undone.appointments).toEqual(DATA.appointments)
  })

  it('saves a change to a record in place and adds a new record at the end', () => {
    const renamed = reduce(start(), {
      type: 'savePatient',
      patient: { ...patient, preferred: 'Bee' },
      label: null,
    })
    expect(renamed.patients[3]?.preferred).toBe('Bee')
    expect(renamed.undo).toBeNull()
    const added = reduce(start(), {
      type: 'savePatient',
      patient: { ...patient, id: 'p-9999' },
      label: 'Registered',
    })
    expect(added.patients.at(-1)?.id).toBe('p-9999')
    expect(added.undo?.label).toBe('Registered')
  })

  it('puts a new note first and takes a note away', () => {
    const note = { id: 'n-1', at: event.at, authorId: 'priya', text: 'Prefers mornings' }
    const noted = reduce(start(), { type: 'addNote', patientId: patient.id, note })
    expect(noted.patients[3]?.notes[0]).toEqual(note)
    const cleared = reduce(noted, {
      type: 'deleteNote',
      patientId: patient.id,
      noteId: 'n-1',
      label: 'Note deleted',
    })
    expect(cleared.patients[3]?.notes).toEqual(patient.notes)
  })
})

describe('clinics', () => {
  it('changes one weekday’s hours at one clinic', () => {
    const after = reduce(start(), {
      type: 'hours',
      clinicId: 'harbour',
      weekday: 0,
      hours: { open: 600, close: 840 },
    })
    expect(after.clinics.find((clinic) => clinic.id === 'harbour')?.hours[0]).toEqual({
      open: 600,
      close: 840,
    })
    expect(after.clinics.find((clinic) => clinic.id === 'mill')).toEqual(
      DATA.clinics.find((clinic) => clinic.id === 'mill'),
    )
  })

  it('adds, renames and removes a room', () => {
    const added = reduce(start(), {
      type: 'addRoom',
      clinicId: 'mill',
      room: { id: 'r-x', name: 'Annex' },
    })
    const renamed = reduce(added, {
      type: 'renameRoom',
      clinicId: 'mill',
      roomId: 'r-x',
      name: 'Garden room',
    })
    const rooms = renamed.clinics.find((clinic) => clinic.id === 'mill')?.rooms ?? []
    expect(rooms.at(-1)).toEqual({ id: 'r-x', name: 'Garden room' })
    const removed = reduce(renamed, {
      type: 'removeRoom',
      clinicId: 'mill',
      roomId: 'r-x',
      label: 'Removed',
    })
    expect(removed.clinics).toEqual(DATA.clinics)
  })
})

describe('resetting', () => {
  it('puts the data back and keeps who is signed in and what they chose', () => {
    const changed = reduce(
      reduce(start(), { type: 'deletePatient', id: DATA.patients[0]?.id ?? '', label: 'Deleted' }),
      { type: 'pref', prefs: { weekStart: '0' } },
    )
    const reset = reduce(changed, { type: 'reset', data: DATA })
    expect(reset.patients).toEqual(DATA.patients)
    expect(reset.accountId).toBe('priya')
    expect(reset.prefs).toEqual({ ...DEFAULT_PREFS, weekStart: '0' })
    expect(reset.undo).toBeNull()
  })
})
