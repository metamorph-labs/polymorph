import styles from './hotspots.module.css'

/**
 * The places a press leads somewhere in Play: a box over each element of the screen that has an
 * arrow, placed from where the frame reported the element, at the frame's scale. A press on a box
 * follows the element's arrow; a press anywhere else reaches the screen, whose controls work as
 * they do in the product.
 *
 * The boxes show while the person asks where they can go (`shown`), and under the pointer. They are for a pointer: the list beside
 * the screen offers each place by keyboard and to a reader, so the layer is hidden from assistive
 * technology, as Studio's marks over a screen are.
 *
 * Harness, because no member draws over another document at its scale.
 */

/** A box of the page, in the page's own CSS pixels. */
export interface SpotRect {
  x: number
  y: number
  width: number
  height: number
}

export interface Hotspot {
  /** The element's lasting id. */
  id: string
  rect: SpotRect
}

export interface HotspotsProps {
  /** The frame's scale: a page pixel is `scale` pixels here. */
  scale: number
  spots: readonly Hotspot[]
  /** Whether every box shows. */
  shown: boolean
  onPress: (id: string) => void
}

export function Hotspots({ scale, spots, shown, onPress }: HotspotsProps) {
  return (
    <div className={styles.layer} aria-hidden="true" data-hotspots="">
      {spots.map((spot) => (
        <div
          key={spot.id}
          className={styles.spot}
          data-spot={spot.id}
          data-shown={shown ? '' : undefined}
          style={{
            left: spot.rect.x * scale,
            top: spot.rect.y * scale,
            width: spot.rect.width * scale,
            height: spot.rect.height * scale,
          }}
          onClick={() => onPress(spot.id)}
        />
      ))}
    </div>
  )
}
