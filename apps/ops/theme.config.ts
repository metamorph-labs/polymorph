import type { PolymorphThemeOptions } from '@polymorph/engine/vite'

/**
 * The pairings Nightjar offers, as the theme plugin takes them. Settings chooses the system and
 * the palette apart, so every system is compiled with every palette. The documents are the house
 * systems and palettes in `design/`, read in place.
 *
 * `terminal` is the default: its own default mode is dark, so a first visit opens dark, which is
 * how an operations console is read on a wall or at night.
 */
const SYSTEMS = [
  'terminal',
  'desktop',
  'plain',
  'harbor',
  'dew',
  'press',
  'pebble',
  'pastel',
  'journal',
  'flint',
  'pop',
  'glassmorphic',
]
const PALETTES = [
  'petrol',
  'azure',
  'neutral',
  'ember',
  'verdigris',
  'carmine',
  'ochre',
  'iris',
  'amethyst',
  'umber',
  'cobalt',
  'orchid',
  'zinc',
]

export const THEME_OPTIONS: PolymorphThemeOptions = {
  systems: SYSTEMS.map((name) => `../../design/systems/${name}.json`),
  palettes: PALETTES.map((name) => `../../design/palettes/${name}.json`),
  defaultSystem: 'terminal',
  // The site serves every demo from one origin, and a browser keeps one store for an origin.
  // The name keeps this app's theme choice apart from the site's and the other demos'.
  storage: 'ops',
  pairings: 'all',
}
