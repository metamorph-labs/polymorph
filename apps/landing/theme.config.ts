import type { PolymorphThemeOptions } from '@polymorph/engine/vite'

/**
 * The pairings Fennel offers, as the theme plugin takes them. Each system is worn with its own
 * default palette, so `pairings` is empty: the account's Appearance section switches the system
 * and the palette follows. The documents are the house systems and palettes in `design/`, read in
 * place.
 */
const SYSTEMS = ['press', 'journal', 'plain', 'desktop', 'dew', 'pastel', 'terminal']
const PALETTES = ['carmine', 'umber', 'neutral', 'azure', 'verdigris', 'amethyst', 'petrol']

export const THEME_OPTIONS: PolymorphThemeOptions = {
  systems: SYSTEMS.map((name) => `../../design/systems/${name}.json`),
  palettes: PALETTES.map((name) => `../../design/palettes/${name}.json`),
  defaultSystem: 'press',
  pairings: [],
}
