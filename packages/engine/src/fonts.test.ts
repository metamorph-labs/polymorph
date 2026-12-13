import { FONT_CATALOGUE, fontPackage } from '@polymorph/theme'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { checkFonts, fontPackageOf, leadingFamily, watchFonts } from './fonts'

/**
 * The development warning for a font the active system names and the page has not loaded
 * (`fonts.ts`), in a real browser, because it reads the browser's font loading and measures text
 * on a canvas. Each test names families of its own, because a family is checked once per page.
 */

/** Gives `<html>` a system whose roles name the families given, as a theme's sheet does. */
function wear(system: string, fonts: Partial<Record<'body' | 'heading' | 'mono', string>>) {
  const sheet = document.createElement('style')
  const declarations = Object.entries(fonts).map(([role, stack]) => `--pm-font-${role}: ${stack};`)
  sheet.textContent = `:root[data-system="${system}"] { ${declarations.join(' ')} }`
  document.head.append(sheet)
  document.documentElement.setAttribute('data-system', system)
  return sheet
}

let worn: HTMLStyleElement[] = []
afterEach(() => {
  for (const sheet of worn) sheet.remove()
  worn = []
  document.documentElement.removeAttribute('data-system')
  vi.restoreAllMocks()
})

describe('a font the system names', () => {
  it('is reported once when no stylesheet loads it, with the package and the stylesheet', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    worn.push(
      wear('probe-missing', {
        body: '"Polymorph Absent Variable", "Polymorph Absent Variable (Arial)", sans-serif',
        heading: 'var(--pm-font-body)',
      }),
    )

    expect(await checkFonts()).toEqual(['Polymorph Absent Variable'])
    expect(warn).toHaveBeenCalledTimes(1)
    const message = String(warn.mock.calls[0]?.[0])
    expect(message).toContain('polymorph: probe-missing names the font "Polymorph Absent Variable"')
    expect(message).toContain('@fontsource-variable/polymorph-absent')
    expect(message).toContain(
      'https://cdn.jsdelivr.net/npm/@fontsource-variable/polymorph-absent@<version>/index.css',
    )

    // Checked once: a second check, or another system naming it, says nothing more.
    expect(await checkFonts()).toEqual([])
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('is reported when its stylesheet declares it and its file fails to load', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const face = new FontFace('Polymorph Broken', 'url(/polymorph-no-such-font.woff2)')
    document.fonts.add(face)
    worn.push(wear('probe-broken', { body: '"Polymorph Broken", serif' }))

    expect(await checkFonts()).toEqual(['Polymorph Broken'])
    expect(String(warn.mock.calls[0]?.[0])).toContain('@fontsource/polymorph-broken')
    document.fonts.delete(face)
  })

  it('is not reported when the page loaded it, or the operating system has it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    // A face loaded from a font this machine has, under a family name of its own.
    const face = new FontFace(
      'Polymorph Loaded',
      'local("Courier New"), local("Courier"), local("DejaVu Sans Mono"), local("Liberation Mono")',
    )
    document.fonts.add(face)
    await face.load()
    worn.push(
      wear('probe-loaded', {
        body: '"Polymorph Loaded", sans-serif',
        mono: '"Courier New", monospace',
      }),
    )

    expect(await checkFonts()).toEqual([])
    expect(warn).not.toHaveBeenCalled()
    document.fonts.delete(face)
  })

  it('is checked again when the page wears another system', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    worn.push(wear('probe-first', { body: 'sans-serif' }))
    const stop = watchFonts()
    worn.push(wear('probe-second', { body: '"Polymorph Later", sans-serif' }))

    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1))
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      'probe-second names the font "Polymorph Later"',
    )
    stop()
  })
})

describe('a font stack', () => {
  it('leads with the family a system names, and with nothing when it starts generic', () => {
    expect(leadingFamily('"Geist Variable", "Geist Variable (Arial)", ui-sans-serif')).toBe(
      'Geist Variable',
    )
    expect(leadingFamily(" 'Baloo 2', sans-serif")).toBe('Baloo 2')
    expect(leadingFamily('Inter, sans-serif')).toBe('Inter')
    expect(leadingFamily('ui-monospace, monospace')).toBeNull()
    expect(leadingFamily('system-ui')).toBeNull()
    expect(leadingFamily('')).toBeNull()
  })

  it('names the package the theme names for each family, as a system names them', () => {
    // Every family the engine measures, as a system file names it, and some it does not.
    const families = FONT_CATALOGUE.map((font) => font.family)
    expect(families.length).toBeGreaterThan(0)
    for (const family of [...families, 'Baloo 2', 'Plus Jakarta Sans Variable', 'IBM Plex Sans']) {
      expect(fontPackageOf(family), family).toBe(fontPackage(family))
    }
  })
})
