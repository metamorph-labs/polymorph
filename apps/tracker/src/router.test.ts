import { describe, expect, it } from 'vitest'

import { matchRoute, paths } from './router'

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
