import index from './index.json'

/**
 * The stays' pictures: the illustration set every Outbound app shares, one picture for each scene
 * the data file lists for a stay, in that order. The SVG files sit beside this module, copied by
 * `scripts/art.mjs`, and the build gives each its address: a file of its own, not text in a script. `index.json` is the set's own index and holds what each picture shows,
 * which is its alternative text.
 */
const files = import.meta.glob<string>('./*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

export interface Picture {
  /** What the scene is, in the data file's word: "courtyard". It names a slide. */
  subject: string
  src: string
  alt: string
}

/** A stay's pictures, first scene first. A stay the set does not know has none. */
export function picturesOf(stayId: string): Picture[] {
  return index.pictures
    .filter((picture) => picture.stayId === stayId)
    .sort((a, b) => a.index - b.index)
    .map((picture) => ({
      subject: picture.subject,
      src: files[`./${picture.svg}`] ?? '',
      alt: picture.alt,
    }))
}
