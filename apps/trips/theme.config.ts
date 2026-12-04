import type { PolymorphThemeOptions } from '@polymorph/engine/vite'

/**
 * The pairings Outbound offers, as the theme plugin takes them. Each system is worn with its own
 * default palette, so `pairings` is empty: Settings switches the system and the palette follows.
 * The documents are the house systems and palettes in `design/`, read in place.
 */
const SYSTEMS = ['plain', 'pebble', 'journal', 'press', 'pastel', 'pop', 'terminal']
const PALETTES = ['neutral', 'azure', 'umber', 'carmine', 'amethyst', 'orchid', 'petrol']

export const THEME_OPTIONS: PolymorphThemeOptions = {
  systems: SYSTEMS.map((name) => `../../design/systems/${name}.json`),
  palettes: PALETTES.map((name) => `../../design/palettes/${name}.json`),
  defaultSystem: 'plain',
  // The site serves every demo from one origin, and a browser keeps one store for an origin.
  // The name keeps this app's theme choice apart from the site's and the other demos'.
  storage: 'trips',
  pairings: [],
}
