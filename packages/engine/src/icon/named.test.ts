import { describe, expect, it } from 'vitest'

import {
  canNameRole,
  ELEMENTS_MODULE,
  glyphTable,
  keptToken,
  leftOutToken,
  namedRoles,
  withDrawings,
} from './named'
import { ICON_ROLES } from './roles'

/**
 * Which roles an application's code names (`./named.ts`): what the Vite plugin reads to decide
 * which drawings a page's glyph table keeps.
 */

const read = namedRoles(['search', 'sort', 'sort-asc', 'sort-desc', 'open-external', 'delete'])
const named = (code: string) => [...read(code)].sort()

describe('namedRoles', () => {
  it('reads a role written as a whole string, in any quotes', () => {
    expect(named(`h(Icon, { name: 'search' })`)).toEqual(['search'])
    expect(named(`jsx(Icon, { name: "delete" })`)).toEqual(['delete'])
    expect(named('const role = `search`')).toEqual(['search'])
  })

  it('reads a role in markup a string holds, with its quotes escaped or not', () => {
    expect(named(`const html = '<poly-icon name="search"></poly-icon>'`)).toEqual(['search'])
    expect(named(`const html = "<poly-icon name=\\"delete\\"></poly-icon>"`)).toEqual(['delete'])
  })

  it('reads the longer of two roles that start alike, and both where both are written', () => {
    expect(named(`icon: 'sort-asc'`)).toEqual(['sort-asc'])
    expect(named(`['sort', 'sort-asc']`)).toEqual(['sort', 'sort-asc'])
  })

  it('reads every role a part up to a hyphen may build', () => {
    expect(named("name: 'sort-' + order")).toEqual(['sort-asc', 'sort-desc'])
    expect(named('name: `sort-${order}`')).toEqual(['sort-asc', 'sort-desc'])
    expect(named('name: `${verb}-external`')).toEqual(['open-external'])
    expect(named("name: verb + '-external'")).toEqual(['open-external'])
  })

  it('reads no role from a word inside a longer string or an identifier', () => {
    expect(named(`const search = 'searching for a sort order'`)).toEqual([])
    expect(named(`element.addEventListener('research', sort)`)).toEqual([])
  })

  it('reads every house role where a module lists them', () => {
    const all = namedRoles(ICON_ROLES)
    expect([...all(JSON.stringify(ICON_ROLES))].sort()).toEqual([...ICON_ROLES].sort())
  })

  it('reads each call from the start of the code it is given', () => {
    expect(named(`'search'`)).toEqual(['search'])
    expect(named(`'search'`)).toEqual(['search'])
  })
})

describe('glyphTable', () => {
  it('finds the table of each foundation the plugin prunes, installed or in this repository', () => {
    expect(
      glyphTable(
        '/app/node_modules/@polymorph/react/dist/icon/map.js',
        'var x = {};\nexport { x as ICON_MAP };',
      ),
    ).toBe('ICON_MAP')
    expect(
      glyphTable(
        '/app/node_modules/@polymorph/vue/dist/icon/glyphs.js',
        'export const GLYPHS = {}',
      ),
    ).toBe('GLYPHS')
    expect(
      glyphTable('/repo/packages/svelte/src/icon/glyphs.ts?v=1', 'export const GLYPHS = {}'),
    ).toBe('GLYPHS')
    expect(
      glyphTable(
        '/app/node_modules/@polymorph/solid/dist/source/icon/glyphs.js',
        'export const GLYPHS = {}',
      ),
    ).toBe('GLYPHS')
  })

  it('finds none in another module, or in a foundation no build prunes', () => {
    expect(glyphTable('/app/src/icon/glyphs.ts', 'export const GLYPHS = {}')).toBeNull()
    expect(
      glyphTable(
        '/app/node_modules/@polymorph/angular/dist/icon/glyphs.js',
        'export const GLYPHS = {}',
      ),
    ).toBeNull()
    expect(
      glyphTable('/app/node_modules/@polymorph/react/dist/icon/Icon.js', 'export { Icon }'),
    ).toBeNull()
  })
})

describe('which modules are read', () => {
  it('reads the application and the members, and not a runtime the members are built on', () => {
    expect(canNameRole('/app/src/App.tsx')).toBe(true)
    expect(canNameRole('/app/node_modules/@polymorph/react-ui/dist/controls/Button.js')).toBe(true)
    expect(canNameRole('/app/node_modules/@acme/navigation/index.js')).toBe(true)
    expect(canNameRole('/app/node_modules/react-dom/cjs/react-dom-client.production.js')).toBe(
      false,
    )
    expect(
      canNameRole('/app/node_modules/.pnpm/svelte@5.0.0/node_modules/svelte/src/index.js'),
    ).toBe(false)
    expect(canNameRole('/app/node_modules/@zag-js/dialog/dist/index.mjs')).toBe(false)
  })

  it('knows a module of the elements’ foundation, whose pages name roles in markup', () => {
    expect(ELEMENTS_MODULE.test('/app/node_modules/@polymorph/elements/dist/index.js')).toBe(true)
    expect(ELEMENTS_MODULE.test('/repo/packages/elements/src/loader.ts')).toBe(true)
    expect(ELEMENTS_MODULE.test('/app/node_modules/@polymorph/elements-ui/dist/index.js')).toBe(
      false,
    )
  })
})

describe('withDrawings', () => {
  const drawings = { search: [['circle', { r: '6' }]], delete: [['path', { d: 'M4 7h16' }]] }
  const parsed = (code: string, name: string): unknown =>
    // The placeholder becomes the text of a JSON string, inside the `JSON.parse` call the module wrote.
    new Function(`${code}; return ${name}`)()

  it('writes the named drawings into the table and the others into the chunk', () => {
    const code =
      `const kept = JSON.parse("${keptToken(1)}");` +
      `const left = JSON.parse('${leftOutToken(1)}')`
    const written = withDrawings(code, 1, drawings, new Set(['search']))
    expect(parsed(written, 'kept')).toEqual({ search: drawings.search })
    expect(parsed(written, 'left')).toEqual({ delete: drawings.delete })
  })

  it('leaves another table’s placeholder as it is', () => {
    const code = `const kept = JSON.parse("${keptToken(2)}")`
    expect(withDrawings(code, 1, drawings, new Set())).toBe(code)
  })
})
