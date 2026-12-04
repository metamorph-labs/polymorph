import type { PolymorphThemeOptions } from '@polymorph/engine/vite'

/**
 * The pairings Linden Desk offers, as the theme plugin takes them. The top bar's switch chooses the
 * system and the palette apart, so every system is compiled with every palette. The documents
 * are the house systems and palettes in `design/`, read in place, and the app installs each
 * system's fonts.
 */
const SYSTEMS = [
  'dew',
  'plain',
  'pastel',
  'journal',
  'pebble',
  'press',
  'desktop',
  'terminal',
  'flint',
  'pop',
  'glassmorphic',
  'harbor',
]
const PALETTES = [
  'verdigris',
  'neutral',
  'amethyst',
  'umber',
  'azure',
  'carmine',
  'petrol',
  'cobalt',
  'orchid',
  'ember',
  'ochre',
  'iris',
  'zinc',
]

export const THEME_OPTIONS: PolymorphThemeOptions = {
  systems: SYSTEMS.map((name) => `../../design/systems/${name}.json`),
  palettes: PALETTES.map((name) => `../../design/palettes/${name}.json`),
  defaultSystem: 'dew',
  // The site serves every demo from one origin, and a browser keeps one store for an origin.
  // The name keeps this app's theme choice apart from the site's and the other demos'.
  storage: 'scheduler',
  pairings: 'all',
}
