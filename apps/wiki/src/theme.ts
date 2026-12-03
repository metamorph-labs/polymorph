import { getSystem, setPalette, setSystem } from '@polymorph/engine/runtime'
import { catalogue, defaultSystem, ensurePairing } from 'virtual:polymorph/theme'

/**
 * The themes Settings offers: each system the build compiled, worn with its own palette. A
 * system's name is its label, with a capital.
 */
export const THEMES: readonly { value: string; label: string }[] = Object.keys(
  catalogue.systems,
).map((name) => ({ value: name, label: name.charAt(0).toUpperCase() + name.slice(1) }))

/** The system the page wears now. */
export function currentTheme(): string {
  return getSystem() ?? defaultSystem
}

/** Wears a system with its own palette, once the pairing's stylesheet has loaded. */
export async function chooseTheme(system: string): Promise<void> {
  const palette = catalogue.systems[system]
  if (palette === undefined) return
  await ensurePairing(system, palette)
  setSystem(system)
  setPalette(palette)
}
