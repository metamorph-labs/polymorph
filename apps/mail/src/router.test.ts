import { describe, expect, it } from 'vitest'

import { mailPath, matchRoute, paths } from './router'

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
