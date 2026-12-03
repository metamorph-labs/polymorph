import { describe, expect, it } from 'vitest'

import { matchRoute, paths } from './router'

describe('matchRoute', () => {
  it('reads every address the app writes', () => {
    expect(matchRoute(paths.overview)).toEqual({ name: 'overview' })
    expect(matchRoute(paths.service('rates'))).toEqual({
      name: 'service',
      serviceId: 'rates',
      tab: 'overview',
    })
    expect(matchRoute(paths.service('rates', 'config'))).toEqual({
      name: 'service',
      serviceId: 'rates',
      tab: 'config',
    })
    expect(matchRoute(paths.logs)).toEqual({ name: 'logs', stream: null })
    expect(matchRoute(paths.stream('all'))).toEqual({ name: 'logs', stream: 'all' })
    expect(matchRoute('/deploys/new')).toEqual({ name: 'newDeploy' })
    expect(matchRoute(paths.deploy('d-1243'))).toEqual({ name: 'deploy', deployId: 'd-1243' })
    expect(matchRoute(paths.newIncident)).toEqual({ name: 'newIncident' })
    expect(matchRoute(paths.incident('INC-141'))).toEqual({
      name: 'incident',
      incidentId: 'INC-141',
    })
    expect(matchRoute(paths.newRule)).toEqual({ name: 'rule', ruleId: null })
    expect(matchRoute(paths.rule('r-1'))).toEqual({ name: 'rule', ruleId: 'r-1' })
    for (const name of [
      'services',
      'deploys',
      'incidents',
      'alerts',
      'access',
      'audit',
      'settings',
    ] as const) {
      expect(matchRoute(paths[name])).toEqual({ name })
    }
  })

  it('reads an address that names nothing as not found', () => {
    expect(matchRoute('/nowhere')).toEqual({ name: 'notFound' })
    expect(matchRoute('/services/rates/nothing')).toEqual({ name: 'notFound' })
    expect(matchRoute('/deploys/d-1/extra')).toEqual({ name: 'notFound' })
  })
})
