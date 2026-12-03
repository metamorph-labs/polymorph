import index from './index.json'

/**
 * The seeded library's pictures. `scripts/art.mjs` draws each as an SVG beside this module and
 * writes `index.json`, which says what each shows. The build gives each file its own address.
 */
const files = import.meta.glob<string>('./*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

export interface Art {
  key: string
  name: string
  alt: string
  album: string | null
  tags: string[]
  kind: string
  width: number
  height: number
  bytes: number
  palette: string[]
}

export const ART: readonly Art[] = index.pictures

/** A seeded edit of a picture: the file a second version of it shows. */
export interface ArtCrop {
  key: string
  of: string
  note: string
  width: number
  height: number
  bytes: number
}

export const CROPS: readonly ArtCrop[] = index.crops

/** The address of a seeded picture, or an empty string for a key the set does not hold. */
export function artUrl(key: string): string {
  return files[`./${key}.svg`] ?? ''
}
