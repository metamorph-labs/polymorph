import { describe, expect, it } from 'vitest'

import { matchRoute, paths, withBase, withoutBase } from './router'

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

describe('the base', () => {
  const base = '/demos/ops'

  it('is empty when the app is served at the root, so an address is its path', () => {
    expect(paths.deploys).toBe('/deploys')
    expect(paths.overview).toBe('/')
    expect(withBase('/deploys')).toBe('/deploys')
    expect(withoutBase('/deploys')).toBe('/deploys')
  })

  it('starts every address the app writes', () => {
    expect(withBase('/deploys/d-1243', base)).toBe('/demos/ops/deploys/d-1243')
    expect(withBase('/deploys/new?service=rates', base)).toBe(
      '/demos/ops/deploys/new?service=rates',
    )
    expect(withBase('/', base)).toBe('/demos/ops/')
  })

  it('is taken off an address the app reads', () => {
    expect(withoutBase('/demos/ops/deploys/d-1243', base)).toBe('/deploys/d-1243')
    expect(withoutBase('/demos/ops/', base)).toBe('/')
    expect(withoutBase('/demos/ops', base)).toBe('/')
  })

  it('reads an address under the base as the page its path names', () => {
    expect(matchRoute('/demos/ops/', base)).toEqual({ name: 'overview' })
    expect(matchRoute('/demos/ops', base)).toEqual({ name: 'overview' })
    expect(matchRoute('/demos/ops/services/rates/config', base)).toEqual({
      name: 'service',
      serviceId: 'rates',
      tab: 'config',
    })
    expect(matchRoute('/demos/ops/nowhere', base)).toEqual({ name: 'notFound' })
  })

  it('reads an address outside the base as not found', () => {
    expect(withoutBase('/deploys', base)).toBeNull()
    expect(withoutBase('/demos/ops-two/deploys', base)).toBeNull()
    expect(matchRoute('/deploys', base)).toEqual({ name: 'notFound' })
    expect(matchRoute('/', base)).toEqual({ name: 'notFound' })
    expect(matchRoute('/demos/other/deploys', base)).toEqual({ name: 'notFound' })
  })
})
