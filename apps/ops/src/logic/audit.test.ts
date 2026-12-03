import { describe, expect, it } from 'vitest'

import { seedState } from '../state/state'
import { auditWindow, filterAudit } from './audit'

const events = seedState(Date.UTC(2026, 11, 3, 12, 0, 0)).audit

describe('auditWindow', () => {
  it('starts at the head with no way back', () => {
    const head = auditWindow(events, null, 20)
    expect(head.events).toEqual(events.slice(0, 20))
    expect(head.previous).toBeNull()
    expect(head.first).toBe(1)
  })

  it('walks to the end by its own cursors and back again', () => {
    let window = auditWindow(events, null, 20)
    let seen = window.events.length
    while (window.next !== null) {
      window = auditWindow(events, { after: window.next }, 20)
      seen += window.events.length
    }
    expect(seen).toBe(events.length)
    const back = auditWindow(events, { before: window.previous ?? '' }, 20)
    expect(back.first).toBe(Math.max(1, window.first - 20))
  })

  it('falls back to the head when the cursor names nothing', () => {
    expect(auditWindow(events, { after: 'gone' }, 20).first).toBe(1)
  })
})

describe('filterAudit', () => {
  it('keeps a person, a kind, or the entries that hold a text', () => {
    const mine = filterAudit(events, { actorId: 'tomasz', kind: null, query: '' })
    expect(mine.length).toBeGreaterThan(0)
    expect(mine.every((event) => event.actorId === 'tomasz')).toBe(true)
    const tokens = filterAudit(events, { actorId: null, kind: 'token', query: '' })
    expect(tokens.every((event) => event.action.startsWith('token.'))).toBe(true)
    expect(filterAudit(events, { actorId: null, kind: null, query: 'zzz' })).toEqual([])
  })
})
