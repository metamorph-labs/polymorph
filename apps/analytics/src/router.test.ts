import { describe, expect, it } from 'vitest'

import { matchRoute, paths } from './router'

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
