import type { MouseEvent } from 'react'

import { Image, Skeleton, type LightboxImage } from '@polymorph/react-ui'

import { artUrl } from '../art/pictures'
import type { Picture, Source, Version } from '../data/types'
import { currentOf } from '../logic/library'
import { heldOf, useHeld, useHeldBytes } from '../state/blobs'

export type Shown =
  | { status: 'loading' }
  | { status: 'ready'; url: string }
  /** The library lists the file and does not have it. */
  | { status: 'missing' }

function shownOf(source: Source, held: ReturnType<typeof useHeld>): Shown {
  if (source.kind === 'art') {
    const url = artUrl(source.key)
    return url === '' ? { status: 'missing' } : { status: 'ready', url }
  }
  if (source.kind === 'missing') return { status: 'missing' }
  if (held.status === 'ready') return { status: 'ready', url: held.url }
  return { status: held.status }
}

/** Where a version's file can be drawn from, kept current while the browser's store reads it. */
export function useShown(source: Source): Shown {
  const held = useHeld(source.kind === 'blob' ? source.id : null)
  return shownOf(source, held)
}

export interface PictureImageProps {
  picture: Picture
  /** The version to draw. Absent, the picture as it is now. */
  version?: Version
  /** The frame's width over its height. Absent, the version's own. */
  aspectRatio?: number
  fit?: 'cover' | 'contain'
  eager?: boolean
  onClick?: (event: MouseEvent<HTMLElement>) => void
  loadingLabel: string
}

/**
 * A picture from the library. While the browser's store reads its file the frame holds a
 * skeleton, and a file the library has lost shows Image's own failed state under its name.
 */
export function PictureImage({
  picture,
  version,
  aspectRatio,
  fit = 'cover',
  eager = false,
  onClick,
  loadingLabel,
}: PictureImageProps) {
  const drawn = version ?? currentOf(picture)
  const shown = useShown(drawn.source)
  const ratio = aspectRatio ?? drawn.width / drawn.height
  if (shown.status === 'loading') {
    return <Skeleton shape="rect" aspectRatio={ratio} label={loadingLabel} />
  }
  return (
    <Image
      src={shown.status === 'ready' ? shown.url : ''}
      alt={picture.alt === '' ? picture.name : picture.alt}
      aspectRatio={ratio}
      fit={fit}
      loading={eager ? 'eager' : 'lazy'}
      onClick={onClick}
    />
  )
}

/**
 * The pictures a Lightbox steps through, in order. A file the store is still reading has no
 * address yet, and the Lightbox shows Image's loading state for it until it does.
 */
export function useLightboxImages(pictures: readonly Picture[]): LightboxImage[] {
  // Read so that the list is made again when a file arrives.
  useHeldBytes()
  return pictures.map((picture) => {
    const source = currentOf(picture).source
    const shown = shownOf(
      source,
      source.kind === 'blob' ? heldOf(source.id) : { status: 'missing' },
    )
    return {
      src: shown.status === 'ready' ? shown.url : '',
      alt: picture.alt === '' ? picture.name : picture.alt,
    }
  })
}
