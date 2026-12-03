import { describe, expect, it } from 'vitest'

import { matchRoute, paths } from './router'

describe('the router', () => {
  it('names the route of every address the app writes', () => {
    expect(matchRoute(paths.home)).toEqual({ name: 'home' })
    expect(matchRoute(paths.signIn)).toEqual({ name: 'signIn' })
    expect(matchRoute('/library')).toEqual({ name: 'library' })
    expect(matchRoute('/library/add')).toEqual({ name: 'add' })
    expect(matchRoute(paths.photo('a b'))).toEqual({ name: 'photo', pictureId: 'a b' })
    expect(matchRoute(paths.edit('quay'))).toEqual({ name: 'edit', pictureId: 'quay' })
    expect(matchRoute(paths.albums())).toEqual({ name: 'albums', albumId: null })
    expect(matchRoute(paths.albums('tideline'))).toEqual({ name: 'albums', albumId: 'tideline' })
    expect(matchRoute(paths.episodes)).toEqual({ name: 'episodes' })
    expect(matchRoute(paths.newEpisode)).toEqual({ name: 'newEpisode' })
    expect(matchRoute('/episodes/terns')).toEqual({ name: 'episode', episodeId: 'terns' })
    expect(matchRoute(paths.settings())).toEqual({ name: 'settings', section: 'appearance' })
    expect(matchRoute(paths.settings('data'))).toEqual({ name: 'settings', section: 'data' })
  })

  it('names no route for an address nothing lives at', () => {
    for (const path of ['/nowhere', '/photos', '/photos/a/b/c', '/settings/nope', '/%E0%A4%A']) {
      expect(matchRoute(path), path).toEqual({ name: 'notFound' })
    }
  })

  it('writes a filter into the library’s address and leaves empty values out', () => {
    expect(paths.library({ q: 'low tide', album: null, view: 'starred' })).toBe(
      '/library?q=low+tide&view=starred',
    )
    expect(paths.library()).toBe('/library')
    expect(paths.add('tideline')).toBe('/library/add?album=tideline')
    expect(paths.episode('terns', 'takes')).toBe('/episodes/terns?tab=takes')
  })
})
