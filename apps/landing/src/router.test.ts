import { describe, expect, it } from 'vitest'

import { isEntry, isProduct, matchRoute, paths } from './router'

describe('the router', () => {
  it('names each public address', () => {
    expect(matchRoute('/')).toEqual({ name: 'home' })
    expect(matchRoute('/pricing')).toEqual({ name: 'pricing' })
    expect(matchRoute('/customers/atelier-nord')).toEqual({ name: 'story', slug: 'atelier-nord' })
    expect(matchRoute('/help/reminders')).toEqual({ name: 'article', slug: 'reminders' })
    expect(matchRoute('/terms/')).toEqual({ name: 'terms' })
  })

  it('names each product address, and its account sections', () => {
    expect(matchRoute('/app')).toEqual({ name: 'dashboard' })
    expect(matchRoute('/app/invoices/inv-1')).toEqual({ name: 'invoice', id: 'inv-1' })
    expect(matchRoute('/app/account')).toEqual({ name: 'account', section: 'profile' })
    expect(matchRoute('/app/account/plan')).toEqual({ name: 'account', section: 'plan' })
  })

  it('calls anything else not found', () => {
    for (const path of ['/nowhere', '/app/nothing', '/app/account/else', '/pricing/extra']) {
      expect(matchRoute(path)).toEqual({ name: 'notFound' })
    }
  })

  it('writes the addresses it reads', () => {
    expect(matchRoute(paths.account('data'))).toEqual({ name: 'account', section: 'data' })
    expect(matchRoute(paths.invoice('inv-9'))).toEqual({ name: 'invoice', id: 'inv-9' })
    expect(paths.account()).toBe('/app/account')
    expect(paths.invoices('overdue')).toBe('/app/invoices?status=overdue')
  })

  it('tells the product and the entry pages from the public site', () => {
    expect(isProduct(matchRoute('/app/clients'))).toBe(true)
    expect(isProduct(matchRoute('/pricing'))).toBe(false)
    expect(isEntry(matchRoute('/sign-in'))).toBe(true)
    expect(isEntry(matchRoute('/app'))).toBe(false)
  })
})
