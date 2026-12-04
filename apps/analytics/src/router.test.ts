import { describe, expect, it } from 'vitest'

import { fromAddress, matchRoute, paths, toAddress } from './router'

describe('the router', () => {
  it('reads every address the app writes', () => {
    expect(matchRoute(paths.home)).toEqual({ name: 'home' })
    expect(matchRoute(paths.signIn)).toEqual({ name: 'signIn' })
    expect(matchRoute(paths.reports)).toEqual({ name: 'reports' })
    expect(matchRoute(paths.newReport('funnel'))).toEqual({ name: 'newReport', kind: 'funnel' })
    expect(matchRoute(paths.report('r-mrr'))).toEqual({ name: 'report', reportId: 'r-mrr' })
    expect(matchRoute(paths.accounts)).toEqual({ name: 'accounts', accountId: null })
    expect(matchRoute(paths.account('a-12'))).toEqual({ name: 'accounts', accountId: 'a-12' })
    expect(matchRoute(paths.segments)).toEqual({ name: 'segments' })
    expect(matchRoute(paths.newSegment)).toEqual({ name: 'segment', segmentId: null })
    expect(matchRoute(paths.segment('s-large'))).toEqual({ name: 'segment', segmentId: 's-large' })
    expect(matchRoute(paths.annotations)).toEqual({ name: 'annotations' })
    expect(matchRoute(paths.settings)).toEqual({ name: 'settings' })
  })

  it('finds nothing at an address the app does not write', () => {
    expect(matchRoute('/nowhere')).toEqual({ name: 'notFound' })
    expect(matchRoute('/reports/new/pie')).toEqual({ name: 'notFound' })
    expect(matchRoute('/reports/r-mrr/extra')).toEqual({ name: 'notFound' })
    expect(matchRoute('/reports/new')).toEqual({ name: 'notFound' })
  })
})

describe('the router under a base', () => {
  const base = '/demos/analytics'

  it('writes an address with the base before the path', () => {
    expect(toAddress('/reports', base)).toBe('/demos/analytics/reports')
    expect(toAddress('/', base)).toBe('/demos/analytics/')
    expect(toAddress('/reports', '')).toBe('/reports')
  })

  it('reads the path under the base', () => {
    expect(fromAddress('/demos/analytics/reports/r-mrr', base)).toBe('/reports/r-mrr')
    expect(matchRoute('/demos/analytics/reports/r-mrr', base)).toEqual({
      name: 'report',
      reportId: 'r-mrr',
    })
    expect(matchRoute('/demos/analytics/segments/new', base)).toEqual({
      name: 'segment',
      segmentId: null,
    })
  })

  it('reads the base itself as the home route, with and without its last slash', () => {
    expect(matchRoute('/demos/analytics/', base)).toEqual({ name: 'home' })
    expect(matchRoute('/demos/analytics', base)).toEqual({ name: 'home' })
  })

  it('finds nothing at an address outside the base', () => {
    expect(fromAddress('/reports', base)).toBeNull()
    expect(matchRoute('/reports', base)).toEqual({ name: 'notFound' })
    expect(matchRoute('/', base)).toEqual({ name: 'notFound' })
    expect(matchRoute('/demos/analytics-two/reports', base)).toEqual({ name: 'notFound' })
  })
})
