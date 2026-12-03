import type { PolymorphThemeOptions } from '@polymorph/engine/vite'

/**
 * The pairings Plumbline offers, as the theme plugin takes them. Settings chooses the system and
 * the palette apart, so every system is compiled with every palette. The documents are the house
 * systems and palettes in `design/`, read in place.
 *
 * `pastel` is the default, with its own palette, `amethyst`: soft raised cards and a humanist
 * face keep a page of figures calm.
 */
const SYSTEMS = [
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
  'harbor',
]
const PALETTES = [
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
  'ember',
  'iris',
  'zinc',
]

export const THEME_OPTIONS: PolymorphThemeOptions = {
  systems: SYSTEMS.map((name) => `../../design/systems/${name}.json`),
  palettes: PALETTES.map((name) => `../../design/palettes/${name}.json`),
  defaultSystem: 'pastel',
  pairings: 'all',
}
