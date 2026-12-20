import { useSyncExternalStore } from 'react'

import { getPalette, getSystem, setPalette, setSystem } from '@polymorph/engine/runtime'
import { catalogue, defaultSystem, ensurePairing } from 'virtual:polymorph/theme'

interface Option {
  value: string
  label: string
}

interface Pairing {
  system: string
  palette: string
}

const option = (name: string): Option => ({
  value: name,
  label: name.charAt(0).toUpperCase() + name.slice(1),
})

/** The systems the build compiled. A system's name is its label, with a capital. */
export const THEMES: readonly Option[] = Object.keys(catalogue.systems).map(option)

/** The palettes the build compiled. Any of them is worn with any system. */
export const PALETTES: readonly Option[] = catalogue.palettes.map(option)

/** The pairing a person chose whose stylesheet is still loading. */
let asked: Pairing | null = null
const listeners = new Set<() => void>()

function tell(): void {
  listeners.forEach((listener) => listener())
}

function listen(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The pairing the page shows as chosen: the one asked for, else the one the document wears. */
function chosen(): Pairing {
  if (asked !== null) return asked
  const system = getSystem() ?? defaultSystem
  return { system, palette: getPalette() ?? catalogue.systems[system] ?? '' }
}

/** One string, so a reader of the store compares by value. No name holds a slash. */
const chosenId = (): string => `${chosen().system}/${chosen().palette}`

/** The system the page wears now. */
export function currentTheme(): string {
  return chosen().system
}

/**
 * The chosen system and palette, read again whenever either changes. Every place that offers
 * the choice reads this, so a change in one shows in the others.
 */
export function useTheme(): Pairing {
  const [system = '', palette = ''] = useSyncExternalStore(listen, chosenId, chosenId).split('/')
  return { system, palette }
}

/** Wears a pairing once its stylesheet has loaded. A later choice overtakes one still loading. */
async function wear(next: Pairing): Promise<void> {
  if (!(next.system in catalogue.systems) || !catalogue.palettes.includes(next.palette)) return
  asked = next
  tell()
  try {
    await ensurePairing(next.system, next.palette)
    if (asked !== next) return
    setSystem(next.system)
    setPalette(next.palette)
  } finally {
    if (asked === next) {
      asked = null
      tell()
    }
  }
}

/**
 * Wears a system. The palette follows to the new system's own while the page wears its
 * system's own palette or one the build did not compile, and stays where a person chose another.
 */
export function chooseTheme(system: string): Promise<void> {
  const now = chosen()
  const follows =
    now.palette === catalogue.systems[now.system] || !catalogue.palettes.includes(now.palette)
  return wear({ system, palette: follows ? (catalogue.systems[system] ?? '') : now.palette })
}

/** Wears a palette with the system the page has. */
export function choosePalette(palette: string): Promise<void> {
  return wear({ system: chosen().system, palette })
}
