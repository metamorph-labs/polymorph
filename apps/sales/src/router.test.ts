import { describe, expect, it } from 'vitest'

import { matchRoute, paths } from './router'

describe('the router', () => {
  it('reads every address the app writes', () => {
    expect(matchRoute(paths.overview)).toEqual({ name: 'overview' })
    expect(matchRoute(paths.signIn)).toEqual({ name: 'signIn' })
    expect(matchRoute(paths.pipeline)).toEqual({ name: 'pipeline' })
    expect(matchRoute(paths.deal('d-1001'))).toEqual({ name: 'deal', dealId: 'd-1001' })
    expect(matchRoute(paths.forecast)).toEqual({ name: 'forecast' })
    expect(matchRoute(paths.accounts)).toEqual({ name: 'accounts' })
    expect(matchRoute(paths.account('a-18'))).toEqual({ name: 'account', accountId: 'a-18' })
    expect(matchRoute(paths.team)).toEqual({ name: 'team' })
    expect(matchRoute(paths.settings)).toEqual({ name: 'settings' })
  })

  it('finds nothing at an address the app does not write', () => {
    expect(matchRoute('/nowhere')).toEqual({ name: 'notFound' })
    expect(matchRoute('/deals')).toEqual({ name: 'notFound' })
    expect(matchRoute('/deals/d-1001/extra')).toEqual({ name: 'notFound' })
    expect(matchRoute('/team/tobias')).toEqual({ name: 'notFound' })
  })
})
