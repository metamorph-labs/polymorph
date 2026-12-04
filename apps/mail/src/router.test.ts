import { describe, expect, it } from 'vitest'

import { mailPath, matchRoute, paths, withBase, withoutBase } from './router'

describe('routes', () => {
  it('reads the mailbox addresses', () => {
    expect(matchRoute('/')).toEqual({
      name: 'mail',
      view: { kind: 'folder', folder: 'inbox' },
      conversationId: null,
    })
    expect(matchRoute('/mail/starred/c-12')).toEqual({
      name: 'mail',
      view: { kind: 'folder', folder: 'starred' },
      conversationId: 'c-12',
    })
    expect(matchRoute('/mail/label/clients/c-3')).toEqual({
      name: 'mail',
      view: { kind: 'label', labelId: 'clients' },
      conversationId: 'c-3',
    })
  })

  it('reads the other areas', () => {
    expect(matchRoute('/compose/d1')).toEqual({ name: 'compose', draftId: 'd1' })
    expect(matchRoute('/thread/c-1')).toEqual({ name: 'thread', conversationId: 'c-1' })
    expect(matchRoute('/contacts/p-2')).toEqual({ name: 'contact', contactId: 'p-2' })
    expect(matchRoute('/settings/filters')).toEqual({ name: 'settings', section: 'filters' })
    expect(matchRoute('/search')).toEqual({ name: 'search' })
  })

  it('names nothing for an address it does not know', () => {
    for (const path of ['/mail/nowhere', '/settings/general', '/compose', '/mail/inbox/a/b']) {
      expect(matchRoute(path)).toEqual({ name: 'notFound' })
    }
  })

  it('writes the address every route reads back', () => {
    const view = { kind: 'label', labelId: 'a b' } as const
    expect(matchRoute(mailPath(view, 'c/1'))).toEqual({
      name: 'mail',
      view,
      conversationId: 'c/1',
    })
    expect(matchRoute(paths.settings('labels'))).toEqual({ name: 'settings', section: 'labels' })
    expect(paths.settings()).toBe('/settings')
  })
})

describe('the base', () => {
  const base = '/demos/mail'

  it('is empty when the app is served at the root, so an address is its path', () => {
    expect(paths.inbox).toBe('/mail/inbox')
    expect(withBase('/mail/inbox')).toBe('/mail/inbox')
    expect(withoutBase('/mail/inbox')).toBe('/mail/inbox')
  })

  it('starts every address the app writes', () => {
    expect(withBase('/mail/inbox/c-12', base)).toBe('/demos/mail/mail/inbox/c-12')
    expect(withBase('/search?q=rent', base)).toBe('/demos/mail/search?q=rent')
    expect(withBase('/', base)).toBe('/demos/mail/')
  })

  it('is taken off an address the app reads', () => {
    expect(withoutBase('/demos/mail/mail/inbox/c-12', base)).toBe('/mail/inbox/c-12')
    expect(withoutBase('/demos/mail/', base)).toBe('/')
    expect(withoutBase('/demos/mail', base)).toBe('/')
  })

  it('reads an address under the base as the route its path names', () => {
    const inbox = { name: 'mail', view: { kind: 'folder', folder: 'inbox' }, conversationId: null }
    expect(matchRoute('/demos/mail/', base)).toEqual(inbox)
    expect(matchRoute('/demos/mail', base)).toEqual(inbox)
    expect(matchRoute('/demos/mail/mail', base)).toEqual(inbox)
    expect(matchRoute('/demos/mail/mail/starred/c-12', base)).toEqual({
      name: 'mail',
      view: { kind: 'folder', folder: 'starred' },
      conversationId: 'c-12',
    })
    expect(matchRoute('/demos/mail/settings/filters', base)).toEqual({
      name: 'settings',
      section: 'filters',
    })
    expect(matchRoute('/demos/mail/nowhere', base)).toEqual({ name: 'notFound' })
  })

  it('names nothing for an address outside the base', () => {
    expect(withoutBase('/mail/inbox', base)).toBeNull()
    expect(withoutBase('/demos/mail-two/search', base)).toBeNull()
    expect(matchRoute('/mail/inbox', base)).toEqual({ name: 'notFound' })
    expect(matchRoute('/', base)).toEqual({ name: 'notFound' })
    expect(matchRoute('/demos/other/search', base)).toEqual({ name: 'notFound' })
  })
})
