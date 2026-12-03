import { describe, expect, it } from 'vitest'

import { matchRoute, paths } from './router'

describe('matchRoute', () => {
  it('reads every address the app writes', () => {
    expect(matchRoute(paths.home)).toEqual({ name: 'home' })
    expect(matchRoute(paths.signIn)).toEqual({ name: 'signIn' })
    expect(matchRoute(paths.space('design'))).toEqual({
      name: 'space',
      spaceId: 'design',
      pageId: null,
    })
    expect(matchRoute(paths.space('design', 'des-maps'))).toEqual({
      name: 'space',
      spaceId: 'design',
      pageId: 'des-maps',
    })
    expect(matchRoute('/pages/des-maps')).toEqual({ name: 'page', pageId: 'des-maps' })
    expect(matchRoute(paths.edit('des-maps'))).toEqual({ name: 'edit', pageId: 'des-maps' })
    expect(matchRoute(paths.history('des-maps'))).toEqual({
      name: 'history',
      pageId: 'des-maps',
      version: null,
    })
    expect(matchRoute(paths.history('des-maps', 2))).toEqual({
      name: 'history',
      pageId: 'des-maps',
      version: 2,
    })
    expect(matchRoute('/new')).toEqual({ name: 'new' })
    expect(matchRoute('/search')).toEqual({ name: 'search' })
    expect(matchRoute(paths.activity)).toEqual({ name: 'activity' })
    expect(matchRoute(paths.people)).toEqual({ name: 'people' })
    expect(matchRoute(paths.person('noor'))).toEqual({ name: 'person', personId: 'noor' })
    expect(matchRoute(paths.templates)).toEqual({ name: 'templates' })
    expect(matchRoute(paths.archive)).toEqual({ name: 'archive' })
    expect(matchRoute(paths.help)).toEqual({ name: 'help' })
    expect(matchRoute(paths.settings())).toEqual({ name: 'settings', section: 'general' })
    expect(matchRoute(paths.settings('data'))).toEqual({ name: 'settings', section: 'data' })
  })

  it('reads an address that names nothing as not found', () => {
    for (const path of [
      '/nowhere',
      '/pages',
      '/pages/a/b',
      '/pages/a/history/x',
      '/settings/general',
      '/settings/odd',
      '/%E0%A4%A',
    ]) {
      expect(matchRoute(path), path).toEqual({ name: 'notFound' })
    }
  })
})

describe('paths', () => {
  it('writes a version, a query and a new page’s start into the address', () => {
    expect(paths.page('a b', 3)).toBe('/pages/a%20b?v=3')
    expect(paths.search('night bus')).toBe('/search?q=night+bus')
    expect(paths.search()).toBe('/search')
    expect(paths.create({ space: 'design', template: 'spec' })).toBe(
      '/new?space=design&template=spec',
    )
    expect(paths.create()).toBe('/new')
  })
})
