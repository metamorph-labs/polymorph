import { describe, expect, it } from 'vitest'

import { fromAddress, isDay, isMonth, matchRoute, paths, toAddress } from './router'

describe('the addresses', () => {
  it('reads each page’s own address back as its route', () => {
    expect(matchRoute(paths.today)).toEqual({ name: 'today' })
    expect(matchRoute(paths.book)).toEqual({ name: 'book' })
    expect(matchRoute(paths.patients)).toEqual({ name: 'patients' })
    expect(matchRoute(paths.newPatient)).toEqual({ name: 'newPatient' })
    expect(matchRoute(paths.patient('p-0007'))).toEqual({ name: 'patient', patientId: 'p-0007' })
    expect(matchRoute(paths.editPatient('p-0007'))).toEqual({
      name: 'editPatient',
      patientId: 'p-0007',
    })
    expect(matchRoute(paths.waitlist)).toEqual({ name: 'waitlist', entryId: null })
    expect(matchRoute(paths.waiting('w-1'))).toEqual({ name: 'waitlist', entryId: 'w-1' })
    expect(matchRoute(paths.rota())).toEqual({ name: 'rota', month: null })
    expect(matchRoute(paths.rota('2027-01'))).toEqual({ name: 'rota', month: '2027-01' })
    expect(matchRoute(paths.clinics)).toEqual({ name: 'clinics', clinicId: null })
    expect(matchRoute(paths.clinic('mill'))).toEqual({ name: 'clinics', clinicId: 'mill' })
    expect(matchRoute(paths.insights)).toEqual({ name: 'insights' })
    expect(matchRoute(paths.settings)).toEqual({ name: 'settings' })
    expect(matchRoute(paths.signIn)).toEqual({ name: 'signIn' })
    expect(matchRoute('/')).toEqual({ name: 'home' })
  })

  it('reads a calendar address with and without a day', () => {
    expect(matchRoute(paths.calendar())).toEqual({ name: 'calendar', view: 'day', day: null })
    expect(matchRoute(paths.calendar('week', '2026-12-03'))).toEqual({
      name: 'calendar',
      view: 'week',
      day: '2026-12-03',
    })
  })

  it('finds nothing at an address that names no page, no view, no day or no month', () => {
    expect(matchRoute('/nowhere')).toEqual({ name: 'notFound' })
    expect(matchRoute('/calendar/year')).toEqual({ name: 'notFound' })
    expect(matchRoute('/calendar/day/2027-02-30')).toEqual({ name: 'notFound' })
    expect(matchRoute('/rota/2027-13')).toEqual({ name: 'notFound' })
    expect(matchRoute('/patients/p-1/edit/more')).toEqual({ name: 'notFound' })
  })
})

describe('the addresses under a base', () => {
  const base = '/demos/scheduler'

  it('writes an address with the base before the path', () => {
    expect(toAddress('/today', base)).toBe('/demos/scheduler/today')
    expect(toAddress('/today', '')).toBe('/today')
  })

  it('reads the path under the base', () => {
    expect(fromAddress('/demos/scheduler/patients/p-0007', base)).toBe('/patients/p-0007')
    expect(matchRoute('/demos/scheduler/patients/p-0007', base)).toEqual({
      name: 'patient',
      patientId: 'p-0007',
    })
    expect(matchRoute('/demos/scheduler/calendar/week', base)).toEqual({
      name: 'calendar',
      view: 'week',
      day: null,
    })
  })

  it('reads the base itself as the home route, with and without its last slash', () => {
    expect(matchRoute('/demos/scheduler/', base)).toEqual({ name: 'home' })
    expect(matchRoute('/demos/scheduler', base)).toEqual({ name: 'home' })
  })

  it('finds nothing at an address outside the base', () => {
    expect(fromAddress('/today', base)).toBeNull()
    expect(matchRoute('/today', base)).toEqual({ name: 'notFound' })
    expect(matchRoute('/', base)).toEqual({ name: 'notFound' })
    expect(matchRoute('/demos/scheduler-two/today', base)).toEqual({ name: 'notFound' })
  })
})

describe('days and months in an address', () => {
  it('accepts only a day that exists', () => {
    expect(isDay('2028-02-29')).toBe(true)
    expect(isDay('2027-02-29')).toBe(false)
    expect(isDay('2027-2-9')).toBe(false)
  })

  it('accepts only a month that exists', () => {
    expect(isMonth('2027-12')).toBe(true)
    expect(isMonth('2027-00')).toBe(false)
    expect(isMonth('2027-12-01')).toBe(false)
  })
})
