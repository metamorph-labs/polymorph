import type { PolymorphThemeOptions } from '@polymorph/engine/vite'

/**
 * The pairings Plumbline offers, as the theme plugin takes them. Settings chooses the system and
 * the palette apart, so every system is compiled with every palette. The documents are the house
 * systems and palettes in `design/`, read in place.
 *
 * `harbor` is the default, with its own palette, `ember`. No other demo app opens in it, so the
 * gallery shows each system once.
 */
const SYSTEMS = [
  'harbor',
  'pastel',
  'plain',
  'flint',
  'desktop',
  'journal',
  'press',
  'terminal',
  'pebble',
  'dew',
  'pop',
  'glassmorphic',
]
const PALETTES = [
  'ember',
  'amethyst',
  'neutral',
  'azure',
  'cobalt',
  'umber',
  'carmine',
  'petrol',
  'verdigris',
  'ochre',
  'orchid',
  'iris',
  'zinc',
]

export const THEME_OPTIONS: PolymorphThemeOptions = {
  systems: SYSTEMS.map((name) => `../../design/systems/${name}.json`),
  palettes: PALETTES.map((name) => `../../design/palettes/${name}.json`),
  defaultSystem: 'harbor',
  // The site serves every demo from one origin, and a browser keeps one store for an origin.
  // The name keeps this app's theme choice apart from the site's and the other demos'.
  storage: 'sales',
  pairings: 'all',
}
