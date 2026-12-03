import type { PolymorphThemeOptions } from '@polymorph/engine/vite'

/**
 * The pairings Linden Desk offers, as the theme plugin takes them. Each system is worn with its
 * own default palette, so `pairings` is empty: Settings switches the system and the palette
 * follows. The documents are the house systems and palettes in `design/`, read in place. Every
 * system here draws with a font the app installs.
 */
const SYSTEMS = ['dew', 'plain', 'pastel', 'journal', 'pebble', 'press']
const PALETTES = ['verdigris', 'neutral', 'amethyst', 'umber', 'azure', 'carmine']

export const THEME_OPTIONS: PolymorphThemeOptions = {
  systems: SYSTEMS.map((name) => `../../design/systems/${name}.json`),
  palettes: PALETTES.map((name) => `../../design/palettes/${name}.json`),
  defaultSystem: 'dew',
  pairings: [],
}
