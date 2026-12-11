import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  compileIcons,
  iconFaultLines,
  iconsModule,
  iconsTypes,
  iconsTypeScriptModule,
  normaliseSvg,
} from './src/icon/compile'

/**
 * The brand icon compiler (`@polymorph/engine/icons`), over the damson example's declaration
 * and over drawings that break each of `design/icons.md`'s rules. It lives at the package root,
 * not in `src/`, because `src/**` is the engine's browser project and this is a node test about
 * files.
 */

const DAMSON = resolve(import.meta.dirname, '../../design/examples/damson/icons.json')

const read = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : null)

/** A declaration and its files held in memory, for the faults. */
function compiled(declaration: unknown, files: Record<string, string> = {}) {
  return compileIcons(
    { file: 'design/icons.json', text: JSON.stringify(declaration) },
    (file) => files[file] ?? null,
  )
}

/** One drawing on the 24 grid, around the given elements. */
const svg = (inner: string, root = 'viewBox="0 0 24 24"') =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${root}>${inner}</svg>`

/** The faults of one SVG file declared as the brand's `damson`. */
const faultsOf = (text: string) =>
  compiled({ icons: { damson: 'icons/damson.svg' } }, { 'design/icons/damson.svg': text }).faults

describe('the damson declaration', () => {
  const result = compileIcons({ file: DAMSON, text: read(DAMSON) }, read)

  it('compiles with no fault', () => {
    expect(iconFaultLines(result.faults)).toEqual([])
  })

  it('draws each file as its shapes, with the gateway’s own paint and box left out', () => {
    expect(result.drawings).toEqual({
      delete: [
        ['path', { d: 'M4 7h16' }],
        ['path', { d: 'M9.5 7V4.5h5V7' }],
        ['path', { d: 'M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5l1-12.5' }],
      ],
      search: [
        ['circle', { cx: '13.5', cy: '10.5', r: '6.5' }],
        ['line', { x1: '8.9', y1: '15.1', x2: '4', y2: '20' }],
      ],
      damson: [
        ['path', { d: 'M12 8c-4.5-1.5-8 1.5-8 6s3.5 7.5 8 7.5 8-3 8-7.5-3.5-7.5-8-6z' }],
        ['path', { d: 'M12 8V4.5' }],
        [
          'path',
          { d: 'M12.5 5c1.5-2 4-2.5 6-2c-0.5 2.5-3 4-6 2z', fill: 'currentColor', stroke: 'none' },
        ],
      ],
    })
  })

  it('names the brand’s own icons, and every file it read', () => {
    expect(result.names).toEqual(['damson'])
    expect(result.files.map((file) => file.split('/').slice(-2).join('/'))).toEqual([
      'icons/trash.svg',
      'icons/search.svg',
      'icons/damson.svg',
    ])
  })

  it('writes the registration, and the types that make damson an icon role', () => {
    const module_ = iconsModule(result.drawings)
    expect(module_).toContain('import { defineIcons } from "@polymorph/engine"')
    expect(module_).toContain('"damson": [["path",{"d":"M12 8c-4.5')
    expect(iconsModule(result.drawings, './polymorph/polymorph.js')).toContain(
      'import { defineIcons } from "./polymorph/polymorph.js"',
    )

    const types = iconsTypes(result.names, ['The damson icons.'])
    expect(types).toContain('export {}')
    expect(types).toContain("declare module '@polymorph/engine' {")
    expect(types).toContain('    damson: true')

    const typescript = iconsTypeScriptModule(result, ['The damson icons.'])
    expect(typescript).toContain("import { defineIcons } from '@polymorph/engine'")
    expect(typescript).toContain('defineIcons({')
    expect(typescript).toContain('    damson: true')
  })

  it('writes no augmentation for a set that adds no name', () => {
    expect(iconsTypes([], ['None.'])).not.toContain('declare module')
    expect(iconsTypeScriptModule({ drawings: {}, names: [] }, ['None.'])).not.toContain(
      'declare module',
    )
  })
})

describe('the declaration', () => {
  it('refuses a role that is not a house role, and says to declare it under icons', () => {
    expect(iconFaultLines(compiled({ roles: { trashcan: 'icons/trash.svg' } }).faults)).toEqual([
      'design/icons.json: roles.trashcan is not an icon role, so nothing would draw it. Name a role the system card lists, or move it under "icons" as a name of the brand\'s own.',
    ])
  })

  it('refuses a house role under icons, and says to move it under roles', () => {
    expect(iconFaultLines(compiled({ icons: { delete: 'icons/trash.svg' } }).faults)).toEqual([
      'design/icons.json: icons.delete is a house role, so its drawing is declared under "roles". Move it there.',
    ])
  })

  it('refuses a name that is not lower-case kebab', () => {
    expect(compiled({ icons: { Damson: 'icons/damson.svg' } }).faults[0]?.message).toMatch(
      /^icons\.Damson is not a lower-case name\./,
    )
  })

  it('refuses a missing file, naming it, the key that names it and the fix', () => {
    expect(iconFaultLines(compiled({ icons: { damson: 'icons/plum.svg' } }).faults)).toEqual([
      'design/icons/plum.svg: the file is missing, and icons.damson in design/icons.json names it. Add it, or correct the path, which is relative to the declaration.',
    ])
  })

  it('refuses a file that is not an SVG', () => {
    expect(compiled({ icons: { damson: 'icons/damson.png' } }).faults[0]?.message).toBe(
      'icons.damson names "icons/damson.png", which is not an SVG file. Name the .svg file that draws it.',
    )
  })

  it('refuses a key it does not know, and text that is not JSON, without throwing', () => {
    expect(compiled({ glyphs: {} }).faults[0]?.message).toMatch(
      /^"glyphs" is not a key of an icon declaration\./,
    )
    expect(compiled({ roles: { delete: 3 } }).faults[0]?.message).toMatch(
      /^roles\.delete is not a path\./,
    )
    const broken = compileIcons({ file: 'design/icons.json', text: '{ roles' }, () => null)
    expect(broken.faults[0]?.message).toMatch(/^it is not JSON/)
    const missing = compileIcons({ file: 'design/icons.json', text: null }, () => null)
    expect(missing.faults[0]?.message).toMatch(/^the declaration is missing\./)
  })

  it('joins each path to the declaration’s directory', () => {
    const result = compiled(
      { icons: { damson: '../shared/./damson.svg' } },
      { 'shared/damson.svg': svg('<path d="M4 4h16"/>') },
    )
    expect(result.faults).toEqual([])
    expect(result.files).toEqual(['shared/damson.svg'])
  })
})

describe('a drawing', () => {
  it('refuses a viewBox other than the 24 grid', () => {
    expect(faultsOf(svg('<path d="M8 8h32"/>', 'viewBox="0 0 48 48"'))).toEqual([
      {
        file: 'design/icons/damson.svg',
        message:
          'its viewBox is "0 0 48 48", and an icon is drawn on the 24 by 24 grid. Draw it at 24 by 24, with viewBox="0 0 24 24".',
      },
    ])
    expect(faultsOf('<svg><path d="M4 4h16"/></svg>')[0]?.message).toMatch(
      /^its <svg> has no viewBox/,
    )
  })

  it('refuses a paint that is not currentColor or none', () => {
    expect(faultsOf(svg('<path d="M4 4h16" stroke="#6b2d5c"/>'))[0]?.message).toBe(
      'a <path> paints stroke="#6b2d5c", and an icon takes the colour of its text. Write stroke="currentColor", or "none".',
    )
    expect(
      faultsOf(svg('<path d="M4 4h16"/>', 'viewBox="0 0 24 24" fill="red"'))[0]?.message,
    ).toMatch(/^its <svg> paints fill="red"/)
  })

  it('refuses a transform, a style, a class and a handler', () => {
    expect(
      faultsOf(svg('<g transform="rotate(45 12 12)"><path d="M4 4h16"/></g>'))[0]?.message,
    ).toBe(
      'a <g> has a transform, which the gateway does not draw. Apply it to the shapes in the editor, and save again.',
    )
    expect(faultsOf(svg('<path d="M4 4h16" style="stroke:red"/>'))[0]?.message).toMatch(
      /^a <path> has a style attribute\./,
    )
    expect(faultsOf(svg('<path d="M4 4h16" class="a"/>'))[0]?.message).toMatch(
      /^a <path> has a class/,
    )
    expect(faultsOf(svg('<path d="M4 4h16" onclick="go()"/>'))[0]?.message).toMatch(
      /^a <path> has an onclick attribute, and an icon runs no script\./,
    )
  })

  it('refuses reused shapes, pictures, text and scripts', () => {
    const faults = faultsOf(
      svg(
        '<defs><circle id="c" r="2"/></defs><use href="#c"/><image href="a.png"/>' +
          '<text>D</text><script>go()</script>',
      ),
    ).map((fault) => fault.message)
    expect(faults).toEqual([
      expect.stringMatching(/^it holds a <defs>, /),
      expect.stringMatching(/^it holds a <use>, /),
      expect.stringMatching(/^it holds a <image>, /),
      expect.stringMatching(/^it holds a <text>, which draws in whatever font the page has\./),
      expect.stringMatching(/^it holds a <script>, and an icon runs no script\./),
    ])
  })

  it('refuses a stroke width of its own, which is the theme’s', () => {
    expect(faultsOf(svg('<path d="M4 4h16" stroke-width="1.5"/>'))[0]?.message).toBe(
      'a <path> sets stroke-width="1.5", and the theme sets every icon\'s stroke width. Remove it.',
    )
  })

  it('flattens a group with no transform, carrying its paint to its shapes', () => {
    const { drawing, faults } = normaliseSvg(
      svg(
        '<g fill="currentColor" stroke="none"><circle cx="12" cy="12" r="3"/><path d="M4 4h16" stroke="currentColor" fill="none"/></g>',
      ),
    )
    expect(faults).toEqual([])
    expect(drawing).toEqual([
      ['circle', { cx: '12', cy: '12', r: '3', fill: 'currentColor', stroke: 'none' }],
      ['path', { d: 'M4 4h16' }],
    ])
  })

  it('draws a file as an SVG viewer does: filled where it states no fill, stroked only where it says', () => {
    // A root that fills: the shape is filled and takes no stroke from the gateway.
    expect(
      normaliseSvg(svg('<path d="M4 4h16v16H4z"/>', 'viewBox="0 0 24 24" fill="currentColor"')),
    ).toEqual({
      drawing: [['path', { d: 'M4 4h16v16H4z', fill: 'currentColor', stroke: 'none' }]],
      faults: [],
    })
    // A file that states no paint is filled by SVG's default, so it is drawn filled.
    expect(normaliseSvg(svg('<path d="M4 4h16v16H4z"/>'))).toEqual({
      drawing: [['path', { d: 'M4 4h16v16H4z', fill: 'currentColor', stroke: 'none' }]],
      faults: [],
    })
    // A stroke alone, with the default fill left on: filled and stroked.
    expect(
      normaliseSvg(svg('<path d="M4 4h16v16H4z"/>', 'viewBox="0 0 24 24" stroke="currentColor"'))
        .drawing,
    ).toEqual([['path', { d: 'M4 4h16v16H4z', fill: 'currentColor' }]])
    // The outline an icon editor exports is the gateway's own paint, so nothing is written.
    expect(
      normaliseSvg(
        svg('<path d="M4 4h16"/>', 'viewBox="0 0 24 24" fill="none" stroke="currentColor"'),
      ).drawing,
    ).toEqual([['path', { d: 'M4 4h16' }]])
  })

  it('keeps a character reference past Unicode’s last code point as written, without throwing', () => {
    const { drawing, faults } = normaliseSvg(
      svg(
        '<path id="&#x110000;&#1114112;" d="M4 4h16"/>',
        'viewBox="0 0 24 24" fill="none" stroke="currentColor"',
      ),
    )
    expect(faults).toEqual([])
    expect(drawing).toEqual([['path', { d: 'M4 4h16' }]])
  })

  it('leaves out what draws nothing: a title, an editor’s data, ids and the root’s size', () => {
    const { drawing, faults } = normaliseSvg(
      '<?xml version="1.0"?><!-- drawn by hand -->' +
        svg(
          '<title>Plum</title><metadata/><path id="p" data-name="body" d="M4 4h16 &amp;"/>',
          'viewBox="0,0,24,24" width="48" height="48" inkscape:version="1" fill="none" stroke="currentColor" stroke-width="2"',
        ),
    )
    expect(faults).toEqual([])
    expect(drawing).toEqual([['path', { d: 'M4 4h16 &' }]])
  })

  it('refuses markup that is not well formed, a drawing of nothing and a second root, without throwing', () => {
    expect(normaliseSvg('<svg viewBox="0 0 24 24"><path d="M4 4h16"/>').faults[0]).toMatch(
      /^<svg> is never closed/,
    )
    expect(normaliseSvg(svg('</g>')).faults[0]).toMatch(/^it closes <g> where <svg> is open/)
    expect(normaliseSvg(svg('')).faults[0]).toMatch(/^it draws no shape\./)
    expect(normaliseSvg('<path d="M4 4h16"/>').faults[0]).toMatch(/^it holds no single <svg>/)
    expect(normaliseSvg(svg('<circle cx="1"/>')).faults[0]).toMatch(
      /^a <circle> has no r, so it draws nothing\./,
    )
    expect(normaliseSvg('<svg viewBox="0 0 24 24"><path d=unquoted/></svg>').faults[0]).toMatch(
      /^it is not well-formed SVG at character/,
    )
  })
})
