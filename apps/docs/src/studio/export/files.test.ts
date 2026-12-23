import { applyAll, type Project } from '@polymorph/project'
import type { Registry } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import registryJson from '../../../../../registry/registry.json'
import { readAsset, setSlot } from '../assets/files'
import { smallProject } from '../storage/project.fixture'
import { checkDesignTokens } from './dtcg'
import { bytesOf, exportFiles } from './files'

/**
 * What an export holds: the theme files as the project's folder holds them, the pairing's
 * stylesheet and tokens, the icon declaration with its icons, the fonts the system's slots name
 * with the rules that load them, and a README that says what each is.
 */

const REGISTRY = registryJson as unknown as Registry
const PAIRING = { system: 'plain', palette: 'neutral' }
const WOFF2 = new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0, 1, 0, 0])
const ICON = new TextEncoder().encode(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 4h16"/></svg>',
)

/** The small project with a font in its body slot and an icon that replaces `delete`. */
function branded(): Project {
  let project = smallProject()
  const font = readAsset(
    project,
    'font',
    { name: 'BrandSans-Bold.woff2', bytes: WOFF2 },
    { shareable: false },
  )
  const icon = readAsset(project, 'icon', { name: 'delete.svg', bytes: ICON })
  if (!font.ok || !icon.ok) throw new Error('the fixtures read')
  const ops = [font.op, icon.op, setSlot(project.systems.plain!, 'body', 'Brand Sans')]
  const result = applyAll(project, ops, { registry: REGISTRY })
  if (!result.ok) throw new Error(result.faults.map((fault) => fault.message).join('; '))
  project = result.project
  return project
}

const text = (files: { path: string; contents: string | Uint8Array }[], path: string) =>
  new TextDecoder().decode(bytesOf(files.find((file) => file.path === path)!))

describe('exportFiles', () => {
  it('holds the theme files, the stylesheet, the tokens and a README', () => {
    const result = exportFiles(smallProject(), PAIRING, REGISTRY)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.files.map((file) => file.path)).toEqual([
      'systems/plain.json',
      'palettes/neutral.json',
      'plain-neutral.css',
      'tokens.json',
      'README.md',
    ])
    expect(text(result.files, 'plain-neutral.css')).toContain('[data-system="plain"]')
    expect(checkDesignTokens(JSON.parse(text(result.files, 'tokens.json')))).toEqual([])
    expect(text(result.files, 'README.md')).not.toContain('icons.json')
  })

  it('holds the icons, the fonts the slots name and the rules that load them', () => {
    const result = exportFiles(branded(), PAIRING, REGISTRY)
    if (!result.ok) throw new Error(result.reason)
    const paths = result.files.map((file) => file.path)
    expect(paths).toContain('icons.json')
    expect(paths).toContain('icons/delete.svg')
    expect(paths).toContain('fonts/brand-sans-bold.woff2')
    expect(JSON.parse(text(result.files, 'icons.json'))).toEqual({
      icons: {},
      roles: { delete: 'icons/delete.svg' },
    })
    expect(text(result.files, 'fonts.css')).toBe(
      [
        '@font-face {',
        '  font-family: "Brand Sans";',
        '  src: url("fonts/brand-sans-bold.woff2") format("woff2");',
        '  font-weight: 700;',
        '  font-style: normal;',
        '  font-display: swap;',
        '}',
        '',
      ].join('\n'),
    )
    expect(text(result.files, 'README.md')).toContain(
      'Check each font’s licence before you share this export.',
    )
    const tokens = JSON.parse(text(result.files, 'tokens.json')) as {
      font: { body: { $value: string[] } }
    }
    expect(tokens.font.body.$value[0]).toBe('Brand Sans')
  })

  it('writes the same files for the same project, and says why a missing pairing has none', () => {
    const a = exportFiles(branded(), PAIRING, REGISTRY)
    const b = exportFiles(branded(), PAIRING, REGISTRY)
    if (!a.ok || !b.ok) throw new Error('the export is made')
    expect(a.files.map((file) => [file.path, [...bytesOf(file)].join()])).toEqual(
      b.files.map((file) => [file.path, [...bytesOf(file)].join()]),
    )
    expect(exportFiles(smallProject(), { system: 'gone', palette: 'neutral' }, REGISTRY)).toEqual({
      ok: false,
      reason: 'This look is no longer in the project.',
    })
  })
})
