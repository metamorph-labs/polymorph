import { getPalette, getSystem, setPalette, setSystem } from '@polymorph/engine/runtime'
import { catalogue, defaultSystem, ensurePairing } from 'virtual:polymorph/theme'

const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1)

/** The systems Settings offers: each one the build compiled. A system's name is its label. */
export const SYSTEMS: readonly { value: string; label: string }[] = Object.keys(
  catalogue.systems,
).map((name) => ({ value: name, label: capital(name) }))

/** The palettes Settings offers: each one the build compiled. */
export const PALETTES: readonly { value: string; label: string }[] = catalogue.palettes.map(
  (name) => ({ value: name, label: capital(name) }),
)

/** The system the page wears now. */
export function currentSystem(): string {
  return getSystem() ?? defaultSystem
}

/** The palette the page wears now. */
export function currentPalette(): string {
  return getPalette() ?? catalogue.systems[currentSystem()] ?? PALETTES[0]?.value ?? ''
}

/** Wears a pairing once its stylesheet has loaded. */
export async function choosePairing(system: string, palette: string): Promise<void> {
  await ensurePairing(system, palette)
  setSystem(system)
  setPalette(palette)
}
