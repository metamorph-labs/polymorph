import type { PolymorphThemeOptions } from '@polymorph/engine/vite'

/**
 * The pairings Understory offers, as the theme plugin takes them. Each system is worn with its own
 * default palette, so `pairings` is empty: Settings switches the system and the palette follows.
 * The documents are the house systems and palettes in `design/`, read in place.
 */
const SYSTEMS = ['pebble', 'journal', 'plain', 'press', 'dew', 'pop', 'terminal']
const PALETTES = ['azure', 'umber', 'neutral', 'carmine', 'verdigris', 'orchid', 'petrol']

export const THEME_OPTIONS: PolymorphThemeOptions = {
  systems: SYSTEMS.map((name) => `../../design/systems/${name}.json`),
  palettes: PALETTES.map((name) => `../../design/palettes/${name}.json`),
  defaultSystem: 'pebble',
  pairings: [],
}
