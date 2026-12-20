import type { Palette, System } from '@polymorph/project'
import {
  composeTheme,
  DATA_ATTRS,
  emitThemeCSS,
  FONT_ROLES,
  fontSlot,
  resolveTheme,
} from '@polymorph/theme'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'

import { FAMILY_LOADERS } from '../../fonts'

/**
 * A pairing drawn on the page under a name of its own, for the samples beside the controls and the
 * looks the mood words propose. The project's documents keep their own names, which may be the
 * names of the site's own systems (`plain`, `neutral`), so a sample renames them before it emits
 * their stylesheet. Each sample owns one `<style>` element and removes it when it unmounts.
 */

let samples = 0

/** The stylesheet of a system and a palette under a sample's name, or `null` when it cannot resolve. */
export function sampleCSS(system: System, palette: Palette, name: string): string | null {
  try {
    return emitThemeCSS(resolveTheme(composeTheme({ ...system, name }, { ...palette, name })))
  } catch {
    return null
  }
}

/** Starts loading the families a system names that the site can load. */
function loadFonts(system: System): void {
  for (const role of FONT_ROLES) {
    const family = fontSlot(system.fonts, role).family
    FAMILY_LOADERS[family]?.().catch(() => {})
  }
}

/** The attributes that put an element in a sample's pairing, and whether the pairing resolved. */
export interface Sample {
  attributes: Record<string, string>
  resolved: boolean
}

/**
 * Installs a pairing's stylesheet for a sample and returns the attributes that scope an element
 * to it. The stylesheet follows the documents as they change.
 */
export function useSample(system: System | undefined, palette: Palette | undefined): Sample {
  const [name] = useState(() => {
    samples += 1
    return `studio-sample-${String(samples)}`
  })
  const css = useMemo(
    () => (system === undefined || palette === undefined ? null : sampleCSS(system, palette, name)),
    [system, palette, name],
  )
  const sheet = useRef<HTMLStyleElement | null>(null)
  useLayoutEffect(() => {
    const style = document.createElement('style')
    style.dataset.studioSample = name
    document.head.append(style)
    sheet.current = style
    return () => {
      style.remove()
      sheet.current = null
    }
  }, [name])
  useLayoutEffect(() => {
    if (sheet.current !== null) sheet.current.textContent = css ?? ''
    if (system !== undefined) loadFonts(system)
  }, [css, system])
  return {
    attributes: { [DATA_ATTRS.system]: name, [DATA_ATTRS.palette]: name },
    resolved: css !== null,
  }
}
