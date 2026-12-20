import { applyAll, LIMITS, textOf, type Project, type System } from '@polymorph/project'
import type { Registry } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import registryJson from '../../../../../registry/registry.json'
import { PNG, smallProject } from '../storage/project.fixture'
import {
  faceOf,
  familyOf,
  freeIconName,
  iconDeclaration,
  projectIcons,
  readAsset,
  replaceEntry,
  setSlot,
  slotsUsing,
  systemFontFiles,
  usersOf,
} from './files'

/**
 * The brand's files as Studio reads them: a file is checked by its bytes and its size, an SVG is
 * sanitised and an icon must be one the compiler can draw, the names are free, a font's family and
 * face come from its name, and what is read is a project the core accepts.
 */

const REGISTRY = registryJson as unknown as Registry
const text = (value: string) => new TextEncoder().encode(value)

/** The first bytes of a WOFF2 file, which is all the checker reads of one. */
const WOFF2 = new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0, 1, 0, 0, 0, 0, 0, 0])

const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 4h16" onclick="alert(1)"/></svg>`

/** Applies what reading gives, as Studio dispatches it, and returns the project. */
function added(project: Project, ...reads: ReturnType<typeof readAsset>[]): Project {
  const ops = reads.map((read) => {
    if (!read.ok) throw new Error(read.fault)
    return read.op
  })
  const result = applyAll(project, ops, { registry: REGISTRY })
  if (!result.ok) throw new Error(result.faults.map((fault) => fault.message).join('; '))
  return result.project
}

describe('readAsset', () => {
  it('reads a font with its family, its sharing and a free file name', () => {
    const project = smallProject()
    const read = readAsset(
      project,
      'font',
      { name: 'BrandSans-SemiBold.woff2', bytes: WOFF2 },
      { id: 'ast_font0000', shareable: false },
    )
    expect(read.ok && read.asset).toEqual({
      id: 'ast_font0000',
      kind: 'font',
      name: 'BrandSans-SemiBold',
      file: 'brand-sans-semi-bold.woff2',
      family: 'Brand Sans',
      shareable: false,
    })
    const next = added(project, read)
    const again = readAsset(next, 'font', { name: 'BrandSans-SemiBold.woff2', bytes: WOFF2 })
    expect(again.ok && again.asset.file).toBe('brand-sans-semi-bold-2.woff2')
  })

  it('refuses a file of another kind, one whose bytes are not its name, and one too large', () => {
    const project = smallProject()
    expect(readAsset(project, 'font', { name: 'logo.png', bytes: PNG })).toEqual({
      ok: false,
      fault: 'logo.png is not a font file. Add a .woff2, .woff, .ttf, .otf file.',
    })
    const mismatch = readAsset(project, 'image', { name: 'photo.jpg', bytes: PNG })
    expect(!mismatch.ok && mismatch.fault).toBe(
      'photo.jpg is named .jpg, and what is inside it is a png file.',
    )
    const large = new Uint8Array(LIMITS.icon + 1)
    large.set(text('<svg'))
    const over = readAsset(project, 'icon', { name: 'big.svg', bytes: large })
    expect(!over.ok && over.fault).toMatch(/^big\.svg is too large\. An icon may be at most 64 KB/)
  })

  it('keeps an icon sanitised, and refuses one the compiler cannot draw', () => {
    const project = smallProject()
    const read = readAsset(project, 'icon', { name: 'Trash Can.svg', bytes: text(ICON) })
    expect(read.ok).toBe(true)
    if (!read.ok) return
    expect(read.asset.name).toBe('trash-can')
    const next = added(project, read)
    const kept = textOf(next.files[read.asset.id]!)!
    expect(kept).not.toContain('onclick')

    const wide = ICON.replace('0 0 24 24', '0 0 48 48')
    const refused = readAsset(project, 'icon', { name: 'wide.svg', bytes: text(wide) })
    expect(!refused.ok && refused.fault).toMatch(/^wide\.svg cannot be an icon: .*24 by 24 grid/)
  })

  it('names an icon freely, keeping an icon’s own name when it is renamed', () => {
    const project = added(
      smallProject(),
      readAsset(
        smallProject(),
        'icon',
        { name: 'star.svg', bytes: text(ICON) },
        { id: 'ast_star0000' },
      ),
    )
    expect(freeIconName(project, 'Star')).toBe('star-2')
    expect(freeIconName(project, 'Star', 'ast_star0000')).toBe('star')
    expect(freeIconName(project, '9 lives')).toBe('lives')
  })
})

describe('font names', () => {
  it('reads a family and a face from a file’s name', () => {
    expect(familyOf('Inter-Bold.woff2')).toBe('Inter')
    expect(familyOf('InterVariable.woff2')).toBe('Inter')
    expect(familyOf('IBMPlexSans-SemiBoldItalic.ttf')).toBe('IBM Plex Sans')
    expect(familyOf('inter-latin-400-normal.woff2')).toBe('Inter')
    expect(familyOf('Bold.otf')).toBe('Brand')
    expect(faceOf('Inter-Bold.woff2')).toEqual({ weight: '700', style: 'normal' })
    expect(faceOf('IBMPlexSans-SemiBoldItalic.ttf')).toEqual({ weight: '600', style: 'italic' })
    expect(faceOf('Inter[wght].woff2')).toEqual({ weight: '100 900', style: 'normal' })
    expect(faceOf('inter-latin-300-normal.woff2')).toEqual({ weight: '300', style: 'normal' })
    expect(faceOf('Brand.woff2')).toEqual({ weight: '400', style: 'normal' })
  })
})

describe('font slots', () => {
  it('sets a slot to a family, keeping its fallback and dropping its metrics', () => {
    const project = smallProject()
    const system = project.systems.plain as System
    const op = setSlot(system, 'body', 'Brand Sans')
    expect(op).toMatchObject({ type: 'system.set', name: 'plain', path: ['fonts', 'body'] })
    expect((op as { value: { family: string; metrics?: unknown } }).value.family).toBe('Brand Sans')
    expect((op as { value: { metrics?: unknown } }).value.metrics).toBe(undefined)

    const font = readAsset(project, 'font', { name: 'BrandSans.woff2', bytes: WOFF2 })
    const next = applyAll(added(project, font), [op], { registry: REGISTRY })
    expect(next.ok).toBe(true)
    if (!next.ok) return
    const changed = next.project.systems.plain as System
    expect(slotsUsing(changed, 'Brand Sans')).toEqual(['Body text', 'Headings'])
    expect(systemFontFiles(next.project, changed).map((file) => file.asset.family)).toEqual([
      'Brand Sans',
    ])
  })
})

describe('icons', () => {
  it('declares a house role’s name under roles, and any other under icons, and compiles them', () => {
    const project = added(
      smallProject(),
      readAsset(
        smallProject(),
        'icon',
        { name: 'delete.svg', bytes: text(ICON) },
        { id: 'ast_del00000' },
      ),
      readAsset(
        { ...smallProject(), assets: {} },
        'icon',
        { name: 'damson.svg', bytes: text(ICON) },
        { id: 'ast_dam00000' },
      ),
    )
    expect(iconDeclaration(project, REGISTRY)).toEqual({
      roles: { delete: 'icons/delete.svg' },
      icons: { damson: 'icons/damson.svg' },
    })
    const compiled = projectIcons(project, REGISTRY)
    expect(compiled.faults).toEqual([])
    expect(Object.keys(compiled.drawings).sort()).toEqual(['damson', 'delete'])
    expect(compiled.drawings.delete).toEqual([['path', { d: 'M4 4h16' }]])
  })
})

describe('changing an entry', () => {
  it('removes and adds the asset again under its id, keeping its bytes', () => {
    const project = smallProject()
    const image = Object.values(project.assets).find((asset) => asset.kind === 'image')!
    expect(usersOf(project, image.id)).toEqual(['WelcomeView'])
    const ops = replaceEntry(project, { ...image, name: 'Mark' })
    expect(ops.map((op) => op.type)).toEqual(['asset.remove', 'asset.add'])
    // A screen shows the image, so the core refuses to remove it.
    expect(applyAll(project, ops, { registry: REGISTRY }).ok).toBe(false)
  })
})
