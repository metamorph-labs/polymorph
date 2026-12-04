import { describe, expect, it } from 'vitest'

import { fromAddress, matchRoute, paths, toAddress } from './router'

describe('the router', () => {
  it('names the route of every address the app writes', () => {
    expect(matchRoute(paths.projects)).toEqual({ name: 'projects' })
    expect(matchRoute(paths.signIn)).toEqual({ name: 'signIn' })
    expect(matchRoute(paths.project('night buses'))).toEqual({
      name: 'project',
      projectId: 'night buses',
    })
    expect(matchRoute('/projects/p-1/chat')).toEqual({
      name: 'chat',
      projectId: 'p-1',
      conversationId: null,
    })
    expect(matchRoute('/projects/p-1/chat/c-2')).toEqual({
      name: 'chat',
      projectId: 'p-1',
      conversationId: 'c-2',
    })
    expect(matchRoute('/projects/p-1/library/s-3')).toEqual({
      name: 'library',
      projectId: 'p-1',
      sourceId: 's-3',
    })
    expect(matchRoute(paths.artifacts)).toEqual({ name: 'artifacts' })
    expect(matchRoute('/artifacts/a-4')).toEqual({ name: 'artifact', artifactId: 'a-4' })
    expect(matchRoute('/history')).toEqual({ name: 'history' })
    expect(matchRoute(paths.settings)).toEqual({ name: 'settings' })
  })

  it('names no route for an address nothing lives at', () => {
    for (const path of ['/nowhere', '/projects', '/projects/p-1/notes', '/%E0%A4%A']) {
      expect(matchRoute(path), path).toEqual({ name: 'notFound' })
    }
  })

  it('writes what a page shows into its address and leaves empty values out', () => {
    expect(paths.project('p-1', 'sources')).toBe('/projects/p-1?tab=sources')
    expect(paths.project('p-1', 'conversations')).toBe('/projects/p-1')
    expect(paths.chat('p-1', 'c-2', 'a-4')).toBe('/projects/p-1/chat/c-2?artifact=a-4')
    expect(paths.library('p-1', 's-3', 2)).toBe('/projects/p-1/library/s-3?passage=2')
    expect(paths.history()).toBe('/history')
  })
})

describe('the router under a base', () => {
  const base = '/demos/research'

  it('writes an address with the base before the path and its query', () => {
    expect(toAddress('/projects/p-1?tab=sources', base)).toBe(
      '/demos/research/projects/p-1?tab=sources',
    )
    expect(toAddress('/', base)).toBe('/demos/research/')
    expect(toAddress('/history', '')).toBe('/history')
  })

  it('reads the path under the base', () => {
    expect(fromAddress('/demos/research/projects/p-1/chat/c-2', base)).toBe(
      '/projects/p-1/chat/c-2',
    )
    expect(matchRoute('/demos/research/projects/p-1/chat/c-2', base)).toEqual({
      name: 'chat',
      projectId: 'p-1',
      conversationId: 'c-2',
    })
    expect(matchRoute('/demos/research/settings', base)).toEqual({ name: 'settings' })
  })

  it('reads the base itself as the projects route, with and without its last slash', () => {
    expect(matchRoute('/demos/research/', base)).toEqual({ name: 'projects' })
    expect(matchRoute('/demos/research', base)).toEqual({ name: 'projects' })
  })

  it('names no route for an address outside the base', () => {
    expect(fromAddress('/history', base)).toBeNull()
    expect(matchRoute('/history', base)).toEqual({ name: 'notFound' })
    expect(matchRoute('/', base)).toEqual({ name: 'notFound' })
    expect(matchRoute('/demos/research-two/history', base)).toEqual({ name: 'notFound' })
  })
})
