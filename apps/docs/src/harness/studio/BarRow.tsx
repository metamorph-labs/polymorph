import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import styles from './bar-row.module.css'

/**
 * Studio's bar as one row: the page's `<h1>` at the bar's size and the badge beside it, the open
 * project's name and its save mark, the commands, and what follows them. Harness, because no
 * member draws an `<h1>` at any size but a page's (PageHeader's title has one size, by law), and
 * no member lays out a row whose commands give way before the project's name does.
 *
 * The row never wraps. The title, the badge, the name and what follows the commands keep their
 * width, and the name takes at most half the row. The commands, a Toolbar, are at the end of the
 * row and as wide as all of them need, or as wide as the row leaves: the Toolbar measures that
 * room and keeps what does not fit behind its more control. The save mark has what room is left
 * and is cut with an ellipsis.
 *
 * The width all the commands need is measured here from the Toolbar's items, which keep their
 * width while the Toolbar folds them away, as `toolbarFit` reads them. So the commands' width
 * never depends on how many of them the Toolbar shows, and the Toolbar is offered the room to show
 * more as the row widens.
 */
export interface BarRowProps {
  /** The page's `<h1>`. */
  title: string
  /** Beside the title: a Badge. */
  beside?: ReactNode
  /** The open project's name, an InlineEdit. */
  name?: ReactNode
  /** The save mark: Text kept to one line. */
  status?: ReactNode
  /** The commands: a Toolbar. */
  commands: ReactNode
  /** After the commands: a Menu. */
  end?: ReactNode
}

const ITEMS = ':scope > [data-toolbar-part="item"], :scope > [data-toolbar-part="separator"]'

const px = (value: string): number => Number.parseFloat(value) || 0

/** The width a Toolbar needs to show every item, with its gaps and its padding. */
function wholeWidth(toolbar: HTMLElement): number {
  const items = [...toolbar.querySelectorAll<HTMLElement>(ITEMS)]
  const style = getComputedStyle(toolbar)
  const widths = items.reduce((sum, item) => sum + item.getBoundingClientRect().width, 0)
  return (
    widths +
    px(style.columnGap) * Math.max(0, items.length - 1) +
    px(style.paddingInlineStart) +
    px(style.paddingInlineEnd) +
    px(style.borderInlineStartWidth) +
    px(style.borderInlineEndWidth)
  )
}

export function BarRow({ title, beside, name, status, commands, end }: BarRowProps) {
  const box = useRef<HTMLDivElement>(null)
  const [whole, setWhole] = useState<number | null>(null)

  // Measured before the first paint, and again a frame after an item changes size or the items
  // change, so the new width is laid out after the Toolbar has read the old one.
  useLayoutEffect(() => {
    const element = box.current
    const toolbar = element?.querySelector<HTMLElement>('[role="toolbar"]')
    if (element === null || toolbar === null || toolbar === undefined) return undefined
    const measure = () => setWhole(Math.ceil(wholeWidth(toolbar)))
    measure()
    let frame = 0
    const later = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    const sizes = new ResizeObserver(later)
    const watch = () => {
      sizes.disconnect()
      for (const item of toolbar.querySelectorAll<HTMLElement>(ITEMS)) sizes.observe(item)
    }
    watch()
    const children = new MutationObserver(() => {
      watch()
      later()
    })
    children.observe(toolbar, { childList: true })
    return () => {
      cancelAnimationFrame(frame)
      sizes.disconnect()
      children.disconnect()
    }
  }, [])

  return (
    <div className={styles.row}>
      <div className={styles.identity}>
        <h1 className={styles.title}>{title}</h1>
        {beside}
      </div>
      {name === undefined ? null : <div className={styles.name}>{name}</div>}
      {/* Drawn when empty too: it takes the room the others leave, so the commands are at the end. */}
      <div className={styles.status}>{status}</div>
      <div
        ref={box}
        className={styles.commands}
        style={whole === null ? undefined : { flexBasis: whole }}
      >
        {commands}
      </div>
      {end === undefined ? null : <div className={styles.end}>{end}</div>}
    </div>
  )
}
