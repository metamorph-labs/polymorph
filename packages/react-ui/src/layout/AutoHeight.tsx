'use client'

import { useLayoutEffect, useRef, type ReactNode } from 'react'

import { followHeight, memberAttr } from '@polymorph/react'
import styles from '@polymorph/recipes/layout/auto-height.module.css'

/**
 * A wrapper that eases from its old height to its new one when its content changes for a reason
 * the product names in `when` (`design/components/auto-height.md`). An error message appearing in
 * a form section, a step adding fields, a loading state replaced by content.
 *
 * It is not Collapsible, which opens and closes one region from zero behind a trigger a person
 * presses. AutoHeight has no trigger and never reaches zero on its own: it moves between two
 * natural heights, and only when `when` changes. Any other change of its content's height lands at
 * once, so a window resize, a font loading or text streaming in never animates. It draws nothing
 * and changes nothing about how its children are laid out at rest.
 *
 * The measuring and the animation are the engine's `followHeight`, which every framework's member
 * calls the same way. A layout effect calls it, so the height is read after React has written the
 * update and before the browser draws it.
 */

export interface AutoHeightProps {
  /**
   * The reason a change of the content's height eases: the step, the error, the load state.
   * Compared with the value before with `Object.is`; the height moves only after an update in
   * which it changed. An object made anew on each render is a change on each update, so pass a
   * text, a number or a value kept between renders.
   */
  when: string | number | boolean | object | null
  /** The content, laid out at its final size at once and interactive throughout. */
  children?: ReactNode
}

export function AutoHeight({ when, children }: AutoHeightProps) {
  const root = useRef<HTMLDivElement>(null)

  // The spec's Motion: `autoheight.resize`, after each update in which `when` changed. The first
  // run records `when` and moves nothing, so a first mount and a hydration never animate.
  useLayoutEffect(() => followHeight(root.current, when), [when])

  return (
    <div ref={root} className={styles.root} {...memberAttr('AutoHeight')}>
      {children}
    </div>
  )
}
