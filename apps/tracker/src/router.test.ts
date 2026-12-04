import { describe, expect, it } from 'vitest'

import { matchRoute, paths, withBase, withoutBase } from './router'

describe('matchRoute', () => {
  it('names each page by its path', () => {
    expect(matchRoute('/')).toEqual({ name: 'home' })
    expect(matchRoute(paths.myWork)).toEqual({ name: 'myWork' })
    expect(matchRoute(paths.issues)).toEqual({ name: 'issues' })
    expect(matchRoute(paths.newIssue)).toEqual({ name: 'newIssue' })
    expect(matchRoute(paths.issue('MOB-12'))).toEqual({ name: 'issue', issueId: 'MOB-12' })
    expect(matchRoute(paths.board())).toEqual({ name: 'board', projectId: null })
    expect(matchRoute(paths.board('web'))).toEqual({ name: 'board', projectId: 'web' })
    expect(matchRoute(paths.cycle('cycle-24'))).toEqual({ name: 'cycles', cycleId: 'cycle-24' })
    expect(matchRoute(paths.project('heat'))).toEqual({ name: 'project', projectId: 'heat' })
    expect(matchRoute(paths.person('ines'))).toEqual({ name: 'team', personId: 'ines' })
    expect(matchRoute(paths.note('n1'))).toEqual({ name: 'inbox', noteId: 'n1' })
    expect(matchRoute(paths.settings)).toEqual({ name: 'settings' })
    expect(matchRoute(paths.signIn)).toEqual({ name: 'signIn' })
  })

  it('ignores a trailing slash', () => {
    expect(matchRoute('/issues/')).toEqual({ name: 'issues' })
  })

  it('names nothing for a path it does not know', () => {
    expect(matchRoute('/nope')).toEqual({ name: 'notFound' })
    expect(matchRoute('/issues/MOB-1/extra')).toEqual({ name: 'notFound' })
    expect(matchRoute('/settings/profile')).toEqual({ name: 'notFound' })
  })
})

describe('the base', () => {
  const base = '/demos/tracker'

  it('is empty when the app is served at the root, so an address is its path', () => {
    expect(paths.issues).toBe('/issues')
    expect(withBase('/issues')).toBe('/issues')
    expect(withoutBase('/issues')).toBe('/issues')
  })

  it('starts every address the app writes', () => {
    expect(withBase('/issues/MOB-12', base)).toBe('/demos/tracker/issues/MOB-12')
    expect(withBase('/', base)).toBe('/demos/tracker/')
  })

  it('is taken off an address the app reads', () => {
    expect(withoutBase('/demos/tracker/issues/MOB-12', base)).toBe('/issues/MOB-12')
    expect(withoutBase('/demos/tracker/', base)).toBe('/')
    expect(withoutBase('/demos/tracker', base)).toBe('/')
  })

  it('names each page by its path under the base', () => {
    expect(matchRoute('/demos/tracker/', base)).toEqual({ name: 'home' })
    expect(matchRoute('/demos/tracker', base)).toEqual({ name: 'home' })
    expect(matchRoute('/demos/tracker/my-work', base)).toEqual({ name: 'myWork' })
    expect(matchRoute('/demos/tracker/issues/MOB-12', base)).toEqual({
      name: 'issue',
      issueId: 'MOB-12',
    })
    expect(matchRoute('/demos/tracker/nope', base)).toEqual({ name: 'notFound' })
  })

  it('names nothing for an address outside the base', () => {
    expect(withoutBase('/issues', base)).toBeNull()
    expect(withoutBase('/demos/tracker-two/issues', base)).toBeNull()
    expect(matchRoute('/issues', base)).toEqual({ name: 'notFound' })
    expect(matchRoute('/', base)).toEqual({ name: 'notFound' })
    expect(matchRoute('/demos/other/issues', base)).toEqual({ name: 'notFound' })
  })
})
