/**
 * The drawings an attachment shows: one SVG beside this module for each picture the seed attaches.
 * The build gives each file its own address, so a drawing is a file of its own and not text in a
 * script. An attachment names its drawing by the file's name without the extension.
 */
const files = import.meta.glob<string>('./*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

/** What each drawing shows, its alternative text. */
const ALT: Record<string, string> = {
  'kitchen-plan':
    'Revised ground floor plan of the kitchen extension: an island in the middle, a pantry in the corner, a rooflight over the dining table and wide doors to the garden.',
  'timber-frame':
    'The garden studio’s timber frame standing on its base, with studs, a door opening and roof joists against a pale sky.',
  'glazing-detail':
    'A section sketch of the sliding door’s threshold: the frame on a steel angle, a drainage channel and the floor finish meeting the sill.',
  'tile-board':
    'A sample board with six tiles: two greens, a terracotta, a white glaze, a speckled grey and a blue, each with a grout swatch.',
  'marathon-route':
    'A route map of the marathon: one loop through a park and along a river, with the start, the finish and the water stations marked.',
  'boiler-gauge':
    'A close view of the boiler’s pressure gauge, its needle just under 0.5 bar in the red zone.',
  'seating-chart':
    'A seating plan for the wedding reception: ten round tables around a dance floor and a long top table.',
  moodboard:
    'A moodboard for the café: swatches of terracotta, sage and cream, a terrazzo sample, an oak strip, a brass bar and a pendant lamp.',
}

/** The names of the drawings, without their extension. */
export const DRAWINGS: readonly string[] = Object.keys(ALT)

/** The drawing named `art`, without its extension, or undefined when there is none. */
export function pictureOf(art: string): { src: string; alt?: string } | undefined {
  const src = files[`./${art}.svg`]
  if (src === undefined) return undefined
  const alt = ALT[art]
  return alt === undefined ? { src } : { src, alt }
}
