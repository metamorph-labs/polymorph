import { describe, expect, it } from 'vitest'

import { at, matchRoute, paths, under } from './router'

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

  it('writes an address under a base other than the root', () => {
    expect(at('/', '/demos/sales')).toBe('/demos/sales/')
    expect(at('/deals/d-1001', '/demos/sales')).toBe('/demos/sales/deals/d-1001')
    expect(at('/pipeline', '')).toBe('/pipeline')
  })

  it('reads a path under a base other than the root', () => {
    expect(under('/demos/sales', '/demos/sales')).toBe('/')
    expect(matchRoute('/demos/sales/', '/demos/sales')).toEqual({ name: 'overview' })
    expect(matchRoute('/demos/sales/sign-in', '/demos/sales')).toEqual({ name: 'signIn' })
    expect(matchRoute(at('/accounts/a-18', '/demos/sales'), '/demos/sales')).toEqual({
      name: 'account',
      accountId: 'a-18',
    })
  })

  it('finds nothing at a path outside the base', () => {
    expect(under('/pipeline', '/demos/sales')).toBeNull()
    expect(under('/demos/salesroom', '/demos/sales')).toBeNull()
    for (const path of ['/', '/pipeline', '/demos', '/demos/trips/settings', '/demos/salesroom']) {
      expect(matchRoute(path, '/demos/sales')).toEqual({ name: 'notFound' })
    }
  })
})
