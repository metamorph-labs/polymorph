import { describe, expect, it } from 'vitest'

import { readDeploy } from '../logic/deploys'
import { openIncidents, reducer, seedState, type Action, type AppState } from './state'

const NOW = Date.UTC(2026, 11, 3, 12, 0, 0)
const reduce = reducer({})
const start = (): AppState => ({ ...seedState(NOW), accountId: 'imani' })
const run = (state: AppState, ...actions: Action[]) => actions.reduce(reduce, state)

describe('the seeded state', () => {
  const state = start()

  it('holds weeks of deploys, a few past incidents, rules, tokens and a long trail', () => {
    expect(state.deploys.length).toBeGreaterThan(100)
    expect(state.incidents.length).toBe(5)
    expect(openIncidents(state.incidents)).toEqual([])
    expect(state.rules.length).toBe(9)
    expect(state.tokens.length).toBe(5)
    expect(state.audit.length).toBeGreaterThan(100)
  })

  it('is the same for the same moment', () => {
    expect(seedState(NOW)).toEqual(seedState(NOW))
  })
})

describe('deploys', () => {
  it('starts one, pauses it, resumes it, and writes each to the trail', () => {
    const before = start()
    const draft = {
      serviceId: 'billing',
      env: 'production' as const,
      version: '9.9.9',
      strategy: 'rolling' as const,
      bakeSeconds: 60,
      note: 'A test',
    }
    const state = run(
      before,
      { type: 'startDeploy', id: 'd-9000', draft, previousVersion: '9.9.8', at: NOW },
      { type: 'pauseDeploy', id: 'd-9000', at: NOW + 5_000 },
      { type: 'resumeDeploy', id: 'd-9000', at: NOW + 65_000 },
    )
    const deploy = state.deploys.find((held) => held.id === 'd-9000')
    expect(deploy?.pausedMs).toBe(60_000)
    expect(deploy?.pausedAt).toBeNull()
    expect(state.audit.slice(0, 3).map((event) => event.action)).toEqual([
      'deploy.resumed',
      'deploy.paused',
      'deploy.started',
    ])
    expect(state.audit.length).toBe(before.audit.length + 3)
  })

  it('rolls a finished deploy back with a new deploy of the version before', () => {
    const before = start()
    const faulty = before.deploys.find(
      (held) => held.regression !== null && held.env === 'production',
    )
    if (faulty === undefined) throw new Error('the seed has a faulty deploy')
    const state = run(before, { type: 'rollBack', id: faulty.id, rollbackId: 'd-9001', at: NOW })
    const rollback = state.deploys.find((held) => held.id === 'd-9001')
    expect(rollback?.strategy).toBe('rollback')
    expect(rollback?.version).toBe(faulty.previousVersion)
    expect(rollback?.rollbackOf).toBe(faulty.id)
    expect(state.deploys.find((held) => held.id === faulty.id)?.rolledBackBy).toBe('d-9001')
    expect(readDeploy(rollback as NonNullable<typeof rollback>, NOW + 60_000).status).toBe(
      'succeeded',
    )
  })
})

describe('incidents', () => {
  const draft = {
    title: 'Quotes failing',
    severity: 'sev1' as const,
    env: 'production' as const,
    serviceIds: ['rates'],
    summary: 'Errors rose.',
  }

  it('declares one, updates it, resolves it, and reopens it as it was', () => {
    const declared = run(start(), { type: 'declare', id: 'INC-142', draft, at: NOW })
    expect(openIncidents(declared.incidents).map((incident) => incident.id)).toEqual(['INC-142'])
    const updated = run(declared, {
      type: 'updateIncident',
      id: 'INC-142',
      status: 'identified',
      text: 'Found it.',
      at: NOW + 1,
    })
    const resolved = run(updated, {
      type: 'updateIncident',
      id: 'INC-142',
      status: 'resolved',
      text: 'Fixed.',
      at: NOW + 2,
    })
    expect(openIncidents(resolved.incidents)).toEqual([])
    expect(resolved.incidents[0]?.resolvedAt).toBe(NOW + 2)
    const reopened = run(resolved, { type: 'reopenIncident', id: 'INC-142', at: NOW + 3 })
    expect(reopened.incidents[0]?.status).toBe('identified')
    expect(reopened.incidents[0]?.updates.length).toBe(2)
    expect(reopened.incidents[0]?.resolvedAt).toBeNull()
  })

  it('leaves a resolved incident alone when it is updated', () => {
    const state = start()
    expect(
      run(state, {
        type: 'updateIncident',
        id: 'INC-141',
        status: 'monitoring',
        text: 'x',
        at: NOW,
      }),
    ).toBe(state)
  })
})

describe('rules and tokens', () => {
  it('deletes a rule and restores it to its place', () => {
    const before = start()
    const rule = before.rules[2]
    if (rule === undefined) throw new Error('the seed has rules')
    const state = run(
      before,
      { type: 'deleteRule', id: rule.id, at: NOW },
      { type: 'restoreRule', rule, index: 2, at: NOW + 1 },
    )
    expect(state.rules).toEqual(before.rules)
  })

  it('switches a rule off and mutes one', () => {
    const state = run(
      start(),
      { type: 'toggleRule', id: 'r-1', on: false, at: NOW },
      { type: 'muteRule', id: 'r-2', until: NOW + 3_600_000, at: NOW },
    )
    expect(state.rules.find((rule) => rule.id === 'r-1')?.enabled).toBe(false)
    expect(state.rules.find((rule) => rule.id === 'r-2')?.mutedUntil).toBe(NOW + 3_600_000)
  })

  it('rotates a token to a new secret, and revokes and restores one', () => {
    const before = start()
    const token = before.tokens[0]
    if (token === undefined) throw new Error('the seed has tokens')
    const rotated = run(before, { type: 'rotateToken', id: token.id, at: NOW })
    expect(rotated.tokens[0]?.secret).not.toBe(token.secret)
    expect(rotated.tokens[0]?.lastUsedAt).toBeNull()
    const back = run(
      before,
      { type: 'revokeToken', id: token.id, at: NOW },
      { type: 'restoreToken', token, index: 0, at: NOW + 1 },
    )
    expect(back.tokens).toEqual(before.tokens)
  })
})

describe('settings and reset', () => {
  it('renames the account that is signed in', () => {
    const state = run(start(), { type: 'rename', name: ' Imani O. ' })
    expect(state.settings.names.imani).toBe('Imani O.')
  })

  it('puts the seeded data back and keeps the account', () => {
    const state = run(
      start(),
      { type: 'toggleRule', id: 'r-1', on: false, at: NOW },
      { type: 'reset', at: NOW },
    )
    expect(state.rules.find((rule) => rule.id === 'r-1')?.enabled).toBe(true)
    expect(state.accountId).toBe('imani')
  })
})
