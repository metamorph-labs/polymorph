import { memberAttr, type SpaceStep, type TextStep } from '@polymorph/react'

import styles from '@polymorph/recipes/structure/skeleton.module.css'

/**
 * Loading placeholder that holds the layout while content arrives
 * (`design/components/skeleton.md`).
 *
 * Sizes come from the scale, not measurements: a `text` skeleton is exactly the
 * line box of its text step, so nothing jumps when the text arrives. No
 * `width="240px"`, on purpose. A width is a space step, the full width, or a
 * share of it (`SkeletonFraction`), so a paragraph's ragged last line can be
 * drawn. A `rect` takes the ratio of the picture it stands in for
 * (`aspectRatio`), so the picture takes its place without a jump.
 *
 * At `none` and under reduced motion the sweep stops and the fill remains,
 * because the placeholder itself is the loading signal.
 */

export type SkeletonShape = 'text' | 'rect' | 'circle'

/**
 * A share of the width that holds the skeleton: the widths a Grid of two, three
 * or four columns gives a cell, and their complements.
 */
export type SkeletonFraction = 'quarter' | 'third' | 'half' | 'twoThirds' | 'threeQuarters'

/** A space step, the full width, or a share of it. */
export type SkeletonWidth = SpaceStep | 'full' | SkeletonFraction

interface Common {
  /**
   * Set when the skeleton stands for a named region; makes the root a
   * `role="status"` with this name. Otherwise it is hidden, because a grey box
   * means nothing to a screen reader.
   */
  label?: string
}

/**
 * A union, because `size` gives a rect or circle its height, and a circle
 * without one would be full width and zero height. So
 * `<Skeleton shape="circle" />` is a type error. A rect takes `aspectRatio` in
 * place of `size`, and never both.
 */
export type SkeletonProps = Common &
  (
    | {
        shape?: 'text'
        /** The step whose line box this stands in for. */
        textStep?: TextStep
        /** A space step, the full width of whatever holds it, or a share of that width. */
        width?: SkeletonWidth
      }
    | { shape: 'rect'; size: SpaceStep; aspectRatio?: undefined; width?: SkeletonWidth }
    | {
        shape: 'rect'
        /**
         * Width over height, in place of `size`: the ratio Image takes, so a
         * picture's placeholder is the picture's box.
         */
        aspectRatio: number
        size?: undefined
        width?: SkeletonWidth
      }
    | { shape: 'circle'; size: SpaceStep }
  )

export function Skeleton(props: SkeletonProps) {
  const { shape = 'text', label } = props
  const named = label !== undefined

  // The `in` guard narrows the union for *access*, but the `md` default must
  // apply outside it, or a Skeleton with no props would paint nothing.
  const textStep =
    shape === 'text' ? ('textStep' in props ? (props.textStep ?? 'md') : 'md') : undefined
  const width =
    shape === 'circle' ? undefined : (('width' in props ? props.width : undefined) ?? 'full')
  const size = 'size' in props ? props.size : undefined
  const given = 'aspectRatio' in props ? props.aspectRatio : undefined
  // A rect's ratio holds its box in place of a size step. A size wins, and a
  // ratio that is not above zero gives no box.
  const ratio =
    shape === 'rect' &&
    size === undefined &&
    given !== undefined &&
    given > 0 &&
    Number.isFinite(given)
      ? given
      : undefined

  return (
    <div
      className={styles.skeleton}
      data-shape={shape}
      data-text-step={textStep}
      data-width={width}
      data-size={size === undefined ? undefined : String(size)}
      data-ratio={ratio === undefined ? undefined : ''}
      // Data, not a decision: the ratio is the picture's own, as on Image.
      style={ratio === undefined ? undefined : { aspectRatio: ratio }}
      role={named ? 'status' : undefined}
      aria-label={label}
      aria-hidden={named ? undefined : true}
      {...memberAttr('Skeleton')}
    />
  )
}
