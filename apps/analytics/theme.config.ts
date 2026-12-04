import type { PolymorphThemeOptions } from '@polymorph/engine/vite'

/**
 * The pairings Tidemark offers, as the theme plugin takes them. Settings chooses the system and
 * the palette apart, so every system is compiled with every palette. The documents are the house
 * systems and palettes in `design/`, read in place.
 *
 * `flint` is the default, with its own palette, `cobalt`: crisp corners and layered planes suit a
 * page of charts and tables.
 */
const SYSTEMS = [
  'flint',
  'plain',
  'desktop',
  'journal',
  'press',
  'terminal',
  'pebble',
  'pastel',
  'dew',
  'pop',
  'glassmorphic',
  'harbor',
]
const PALETTES = [
  'cobalt',
  'neutral',
  'azure',
  'umber',
  'carmine',
  'petrol',
  'verdigris',
  'ochre',
  'amethyst',
  'orchid',
  'ember',
  'iris',
  'zinc',
]

export const THEME_OPTIONS: PolymorphThemeOptions = {
  systems: SYSTEMS.map((name) => `../../design/systems/${name}.json`),
  palettes: PALETTES.map((name) => `../../design/palettes/${name}.json`),
  defaultSystem: 'flint',
  // The site serves every demo from one origin, and a browser keeps one store for an origin.
  // The name keeps this app's theme choice apart from the site's and the other demos'.
  storage: 'analytics',
  pairings: 'all',
}
