import { describe, expect, it } from 'vitest'

import { mapLinks } from './parts/links'
import { contentHref, matchRoute, paths, withBase, withoutBase } from './router'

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

describe('the base', () => {
  const base = '/demos/wiki'

  it('is empty when the app is served at the root, so an address is its path', () => {
    expect(paths.home).toBe('/')
    expect(paths.activity).toBe('/activity')
    expect(withBase('/activity')).toBe('/activity')
    expect(withoutBase('/activity')).toBe('/activity')
    expect(contentHref('/pages/des-maps')).toBe('/pages/des-maps')
  })

  it('starts every address the app writes', () => {
    expect(withBase('/pages/des-maps?v=2', base)).toBe('/demos/wiki/pages/des-maps?v=2')
    expect(withBase('/', base)).toBe('/demos/wiki/')
  })

  it('is taken off an address the app reads', () => {
    expect(withoutBase('/demos/wiki/pages/des-maps', base)).toBe('/pages/des-maps')
    expect(withoutBase('/demos/wiki/', base)).toBe('/')
    expect(withoutBase('/demos/wiki', base)).toBe('/')
  })

  it('reads an address under the base as the route its path names', () => {
    expect(matchRoute('/demos/wiki/', base)).toEqual({ name: 'home' })
    expect(matchRoute('/demos/wiki', base)).toEqual({ name: 'home' })
    expect(matchRoute('/demos/wiki/pages/des-maps/history/2', base)).toEqual({
      name: 'history',
      pageId: 'des-maps',
      version: 2,
    })
    expect(matchRoute('/demos/wiki/nowhere', base)).toEqual({ name: 'notFound' })
  })

  it('reads an address outside the base as not found', () => {
    expect(withoutBase('/activity', base)).toBeNull()
    expect(withoutBase('/demos/wiki-two/activity', base)).toBeNull()
    expect(matchRoute('/activity', base)).toEqual({ name: 'notFound' })
    expect(matchRoute('/', base)).toEqual({ name: 'notFound' })
    expect(matchRoute('/demos/other/activity', base)).toEqual({ name: 'notFound' })
  })

  it('starts a link a page holds to another page, and leaves a link to another site', () => {
    expect(contentHref('/pages/hb-time-off', base)).toBe('/demos/wiki/pages/hb-time-off')
    expect(contentHref('https://example.com/a', base)).toBe('https://example.com/a')
    expect(contentHref('//example.com/a', base)).toBe('//example.com/a')
    expect(contentHref('mailto:someone@example.com', base)).toBe('mailto:someone@example.com')
  })
})

describe('mapLinks', () => {
  it('rewrites the address of every link in a document and changes nothing else', () => {
    const doc = {
      format: 1,
      blocks: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'See ' },
            {
              type: 'text',
              text: 'Time off',
              marks: [{ type: 'bold' }, { type: 'link', href: '/pages/hb-time-off' }],
            },
          ],
        },
        {
          type: 'bulletList',
          items: [
            [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: 'Maps',
                    marks: [{ type: 'link', href: '/pages/des-maps' }],
                  },
                ],
              },
            ],
          ],
        },
      ],
    }
    const drawn = mapLinks(doc, (href) => contentHref(href, '/demos/wiki'))
    expect(JSON.stringify(drawn)).toBe(
      JSON.stringify(doc)
        .replace('"/pages/hb-time-off"', '"/demos/wiki/pages/hb-time-off"')
        .replace('"/pages/des-maps"', '"/demos/wiki/pages/des-maps"'),
    )
    expect(doc.blocks[0]?.content?.[1]?.marks?.[1]).toEqual({
      type: 'link',
      href: '/pages/hb-time-off',
    })
  })
})
