import { describe, expect, it } from 'vitest'

import { blank } from '../logic/reports'
import { NOW, SEED_DAY } from '../test/data'
import { seedState } from './seed'
import { folderPath, folderWithin, reducer, type AppState } from './state'

const seeded = (): AppState => ({ ...seedState(NOW), accountId: 'noor' })

describe('the seeded workspace', () => {
  it('is lived in: reports of every kind, folders, segments, pins and annotations', () => {
    const state = seeded()
    expect(state.reports.length).toBeGreaterThan(24)
    expect(new Set(state.reports.map((report) => report.def.kind)).size).toBe(7)
    expect(state.pins.length).toBe(6)
    expect(state.segments.length).toBeGreaterThan(4)
    expect(state.annotations.length).toBe(5)
    for (const pin of state.pins)
      expect(state.reports.some((report) => report.id === pin.reportId)).toBe(true)
    for (const report of state.reports)
      expect(report.folderId === null || state.folders.some((f) => f.id === report.folderId)).toBe(
        true,
      )
  })
})

describe('the reducer', () => {
  it('keeps a draft beside the saved report and saving makes it the report', () => {
    let state = seeded()
    const def = { ...blank('trend', SEED_DAY - 1), measure: 'upgrades' }
    state = reducer(state, { type: 'draft', key: 'r-signups', def })
    expect(state.reports.find((report) => report.id === 'r-signups')?.def).not.toEqual(def)
    state = reducer(state, { type: 'updateReport', id: 'r-signups', def, at: NOW + 5 })
    expect(state.reports.find((report) => report.id === 'r-signups')?.def).toEqual(def)
    expect(state.drafts['r-signups']).toBeUndefined()
  })

  it('makes a report from a new draft, owned by who is signed in', () => {
    let state: AppState = { ...seeded(), accountId: 'amara' }
    const def = blank('funnel', SEED_DAY - 1)
    state = reducer(state, { type: 'draft', key: 'new:funnel', def })
    state = reducer(state, {
      type: 'createReport',
      id: 'r-900',
      details: { name: 'A funnel', description: '', folderId: null, tags: ['x'] },
      def,
      from: 'new:funnel',
      at: NOW,
    })
    expect(state.reports[0]).toMatchObject({ id: 'r-900', ownerId: 'amara', name: 'A funnel' })
    expect(state.drafts['new:funnel']).toBeUndefined()
  })

  it('deletes a report with its pin, and a restore puts both back', () => {
    const before = seeded()
    const after = reducer(before, { type: 'deleteReports', ids: ['r-signups'] })
    expect(after.reports.some((report) => report.id === 'r-signups')).toBe(false)
    expect(after.pins.some((pin) => pin.reportId === 'r-signups')).toBe(false)
    const back = reducer(after, {
      type: 'restore',
      patch: { reports: before.reports, pins: before.pins },
    })
    expect(back.reports).toEqual(before.reports)
    expect(back.pins).toEqual(before.pins)
  })

  it('moves a pin within the list and no further', () => {
    const state = seeded()
    const first = state.pins[0]?.reportId ?? ''
    expect(reducer(state, { type: 'movePin', reportId: first, by: -1 })).toBe(state)
    const moved = reducer(state, { type: 'movePin', reportId: first, by: 1 })
    expect(moved.pins[1]?.reportId).toBe(first)
  })

  it('pins a report once', () => {
    const state = seeded()
    expect(reducer(state, { type: 'pin', reportId: 'r-signups' })).toBe(state)
    expect(reducer(state, { type: 'pin', reportId: 'r-uses' }).pins).toHaveLength(7)
  })

  it('saves a segment over the one with its id, or adds it', () => {
    const state = seeded()
    const first = state.segments[0]
    if (first === undefined) return
    const renamed = reducer(state, { type: 'saveSegment', segment: { ...first, name: 'Renamed' } })
    expect(renamed.segments).toHaveLength(state.segments.length)
    expect(renamed.segments[0]?.name).toBe('Renamed')
    const added = reducer(state, { type: 'saveSegment', segment: { ...first, id: 's-new' } })
    expect(added.segments).toHaveLength(state.segments.length + 1)
  })

  it('resets the data and keeps who is signed in and their settings', () => {
    let state = seeded()
    state = reducer(state, { type: 'preferences', patch: { currency: 'EUR' } })
    state = reducer(state, { type: 'deleteReports', ids: state.reports.map((r) => r.id) })
    state = reducer(state, { type: 'reset', at: NOW })
    expect(state.reports.length).toBeGreaterThan(24)
    expect(state.accountId).toBe('noor')
    expect(state.settings.preferences.currency).toBe('EUR')
  })
})

describe('folders', () => {
  it('names a folder by its path and finds the folders under it', () => {
    const { folders } = seeded()
    expect(folderPath(folders, 'f-features')).toBe('Product / Feature adoption')
    expect(folderPath(folders, null)).toBe('')
    expect(folderWithin(folders, 'f-product')).toEqual(new Set(['f-product', 'f-features']))
  })
})
