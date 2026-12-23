import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import styles from './bar-row.module.css'

/**
 * Studio's bar: the page's `<h1>` at the bar's size and the badge beside it, the open project's
 * name with its menu and its save mark, the switch between the areas, the commands, and what
 * follows them. Harness, because no member draws an `<h1>` at any size but a page's (PageHeader's
 * title has one size, by law), and no member lays out a row whose commands give way before the
 * project's name does.
 *
 * It is one row, and on a narrow bar the switch has a row of its own under it, so a person on a
 * phone still sees where they are. The title, the switch and what follows the commands keep their
 * width. The commands, a Toolbar, are as wide as all of them need, or as wide as the row leaves:
 * the Toolbar measures that room and keeps what does not fit behind its more control. The save
 * mark is drawn whole or not at all: a bar too narrow for it leaves it to the project's menu, which
 * says the same words, because a mark cut to its first letters says nothing.
 *
 * The width all the commands need is measured here from the Toolbar's items, which keep their
 * width while the Toolbar folds them away, as `toolbarFit` reads them. So the commands' width
 * never depends on how many of them the Toolbar shows, and the Toolbar is offered the room to show
 * more as the row widens.
 */
export interface BarRowProps {
  /** The page's `<h1>`. */
  title: string
  /** Beside the title: a Badge. A narrow bar leaves it out. */
  beside?: ReactNode
  /** The open project's name, an InlineEdit. */
  name?: ReactNode
  /** The project's menu, after its name. */
  menu?: ReactNode
  /** The save mark: Text kept to one line. */
  status?: ReactNode
  /** The switch between the areas: a SegmentedControl. */
  areas?: ReactNode
  /** The commands: a Toolbar. */
  commands?: ReactNode
  /** After the commands: a Button, a Menu. */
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

export function BarRow({ title, beside, name, menu, status, areas, commands, end }: BarRowProps) {
  const box = useRef<HTMLDivElement>(null)
  const [whole, setWhole] = useState<number | null>(null)
  const hasCommands = commands !== undefined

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
  }, [hasCommands])

  return (
    <div className={styles.bar}>
      <div className={styles.row}>
        <div className={styles.lead}>
          <h1 className={styles.title}>{title}</h1>
          {beside === undefined ? null : <div className={styles.beside}>{beside}</div>}
          {name === undefined ? null : <div className={styles.name}>{name}</div>}
          {menu === undefined ? null : <div className={styles.fixed}>{menu}</div>}
          {status === undefined ? null : <div className={styles.status}>{status}</div>}
        </div>
        {areas === undefined ? null : <div className={styles.areas}>{areas}</div>}
        <div className={styles.rest}>
          {hasCommands ? (
            <div
              ref={box}
              className={styles.commands}
              style={whole === null ? undefined : { inlineSize: whole }}
            >
              {commands}
            </div>
          ) : null}
          {end === undefined ? null : <div className={styles.end}>{end}</div>}
        </div>
      </div>
    </div>
  )
}
