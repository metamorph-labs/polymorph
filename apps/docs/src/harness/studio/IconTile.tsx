import type { IconDrawing } from '@polymorph/engine'
import { createElement } from 'react'

import styles from './icon-tile.module.css'

/**
 * One of a design project's icons, drawn on a tile at the large icon size: the drawing the icon
 * compiler made of its SVG file, in the text colour, as the Icon member draws a brand icon.
 *
 * Harness, because the Icon member draws the icons a page has registered, and Studio's own page
 * does not register a project's: a project that redraws `delete` would redraw Studio's own delete
 * buttons. The drawing holds only the shapes and attributes the compiler keeps.
 */
export interface IconTileProps {
  drawing: IconDrawing
  /** What the icon is called, which a screen reader reads. */
  label: string
}

/** A drawing's attribute as React names it: `stroke-linecap` as `strokeLinecap`. */
const reactName = (name: string) =>
  name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())

export function IconTile({ drawing, label }: IconTileProps) {
  return (
    <span className={styles.tile} role="img" aria-label={label}>
      <svg
        className={styles.glyph}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable={false}
      >
        {drawing.map(([tag, attributes], index) =>
          createElement(tag, {
            key: index,
            ...Object.fromEntries(
              Object.entries(attributes).map(([name, value]) => [reactName(name), value]),
            ),
          }),
        )}
      </svg>
    </span>
  )
}
