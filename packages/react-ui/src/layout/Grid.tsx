import { createElement } from 'react'

import styles from '@polymorph/recipes/layout/layout.module.css'
import { type LayoutChildren, memberAttr, spacingAttrs, type SpacingProps } from '@polymorph/react'

/**
 * Equal-track grid (`design/components/grid.md`) for card fields, stat rows and
 * form pairs.
 *
 * It is deliberately simple. Tracks are equal, gaps are tokens, and there are no
 * breakpoint props. The number of columns at each width is a pattern-scope
 * decision that belongs to the archetype, because spreading it across instances
 * makes layouts inconsistent.
 *
 * `minColumns` is the floor under that count: a grid of thumbnails stays two or
 * three across on a phone, and its cells grow narrower to fit.
 */

export type GridColumns = 1 | 2 | 3 | 4 | 6 | 12
export type GridAlign = 'stretch' | 'start' | 'center' | 'end'
export type GridElement = 'div' | 'section' | 'ul'
export type GridMinColumns = 1 | 2 | 3 | 4

export interface GridProps extends SpacingProps, LayoutChildren {
  columns?: GridColumns
  /**
   * The fewest columns the grid draws, however narrow its container: thumbnails two or three
   * across on a phone. Never more than `columns`. Default 1, the ladder alone.
   */
  minColumns?: GridMinColumns
  align?: GridAlign
  as?: GridElement
}

export function Grid({
  columns = 2,
  minColumns = 1,
  align = 'stretch',
  as = 'div',
  children,
  ...spacing
}: GridProps) {
  // The floor is never above the ceiling, and a floor of one is the ladder alone.
  const floor = Math.min(minColumns, columns)
  return createElement(
    as,
    {
      className: `${styles.layout} ${styles.grid}`,
      'data-columns': String(columns),
      'data-min-columns': floor > 1 ? String(floor) : undefined,
      'data-align': align,
      ...spacingAttrs(spacing),
      ...memberAttr('Grid'),
    },
    children,
  )
}
