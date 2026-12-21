import { Icon } from '@polymorph/react-ui'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type Ref,
} from 'react'

import styles from './layer-tree.module.css'

/**
 * Studio's layers: a screen's elements as a tree a person selects from, by pointer or by keyboard.
 *
 * It follows the tree pattern of the ARIA Authoring Practices with several items selected at
 * once. The arrow keys move through the rows and the selection follows, Shift with an arrow,
 * Home or End extends it, and Control or Command with an arrow moves without selecting. Right
 * opens a branch or steps into it, Left closes it or steps out. Typing a name's first letters
 * moves to the next row that starts with them. Space selects the row, and with Control or
 * Command adds it or takes it out. Enter and a double press open a row (`onActivate`). A press
 * selects a row, with Shift the rows up to it, and with Control or Command adds or takes out one.
 * Every other key on a row is the owner's (`onKey`), as Delete or moving a row are.
 *
 * A press held on a row and moved a few pixels starts a drag of it (`onDragStart`). While
 * something is dragged, the tree draws where it would go (`drop`): a line before or after a row,
 * at that row's level and after everything the row holds, or an outline of the row of an element
 * it goes into. A row that refuses it is outlined in the danger tone (`refused`).
 *
 * Rows are drawn flat, each with its level, its place among its siblings and its count, so no
 * nested list holds them and the fill of a selected row spans the tree's width at every level.
 *
 * Harness, because the Tree member picks one item, has no type-ahead and moves nothing, on
 * purpose (`design/components/tree.md`), and a layers panel needs all three.
 */

export interface LayerTreeItem {
  id: string
  /** What the row is called: a member's name, a block's name or a place's. */
  label: string
  /** What it holds, in a few muted words after the label: its text. */
  detail?: string
  /** Words a screen reader says after the label, and a pointer shows as a tip: "Not drawn now". */
  note?: string
  /** A place in an element, which holds rows and is never selected. */
  place?: boolean
  /** Drawn muted, as what the screen does not draw now. */
  muted?: boolean
  children?: readonly LayerTreeItem[]
}

export interface LayerTreeProps {
  /** Names the tree: "Layers of Sign in". */
  label: string
  items: readonly LayerTreeItem[]
  /** The selected rows' ids, in the order they were selected. */
  selected: readonly string[]
  /** The row drawn as under the pointer, as on the stage. */
  hovered?: string | null
  /** The branches that are closed. Every other branch is open. */
  collapsed: ReadonlySet<string>
  onCollapsedChange: (collapsed: ReadonlySet<string>) => void
  /** A new selection, in the order its rows were selected. */
  onSelect: (ids: string[]) => void
  /** The row under the pointer, or `null` once the pointer leaves the rows. */
  onHover?: (id: string | null) => void
  /** Enter on a row, or a double press. */
  onActivate?: (id: string) => void
  /** A key the tree does not take, on the row with focus. Returns whether the owner took it. */
  onKey?: (event: KeyboardEvent<HTMLElement>, id: string) => boolean
  /** Where a dragged element would go: a line before or after a row, or a row it goes into. */
  drop?: { id: string; at: 'before' | 'after' | 'into' } | null
  /** The row of an element that refuses what is dragged. */
  refused?: string | null
  /** A press held on a row and moved a few pixels: a drag of the row starts. */
  onDragStart?: (id: string, event: PointerEvent<HTMLElement>) => void
  /** The tree, for an owner that finds the row under a point. */
  ref?: Ref<HTMLDivElement>
}

/** How far a held press moves, in CSS pixels, before it is a drag. */
const DRAG_DISTANCE = 4

/** A row as drawn: its item and where it sits. */
interface Row {
  item: LayerTreeItem
  level: number
  position: number
  count: number
  parent: string | null
  branch: boolean
}

/** The rows that show: each item, and the items of the branches that are open. */
function visibleRows(items: readonly LayerTreeItem[], collapsed: ReadonlySet<string>): Row[] {
  const rows: Row[] = []
  const walk = (level: readonly LayerTreeItem[], depth: number, parent: string | null) => {
    level.forEach((item, index) => {
      const branch = (item.children?.length ?? 0) > 0
      rows.push({ item, level: depth, position: index + 1, count: level.length, parent, branch })
      if (branch && !collapsed.has(item.id)) walk(item.children ?? [], depth + 1, item.id)
    })
  }
  walk(items, 1, null)
  return rows
}

/** Each item's parent, by id, over the whole tree, open or not. */
function parents(items: readonly LayerTreeItem[]): Map<string, string> {
  const found = new Map<string, string>()
  const walk = (level: readonly LayerTreeItem[], parent: string | null) => {
    for (const item of level) {
      if (parent !== null) found.set(item.id, parent)
      walk(item.children ?? [], item.id)
    }
  }
  walk(items, null)
  return found
}

/** How long a pause ends the letters typed to find a row, in milliseconds. */
const TYPE_AHEAD_PAUSE = 600

export function LayerTree({
  label,
  items,
  selected,
  hovered = null,
  collapsed,
  onCollapsedChange,
  onSelect,
  onHover,
  onActivate,
  onKey,
  drop = null,
  refused = null,
  onDragStart,
  ref,
}: LayerTreeProps) {
  const tree = useRef<HTMLDivElement>(null)
  // The row a held press started on, until it moves far enough to be a drag or lets go.
  const pressed = useRef<{ id: string; pointerId: number; x: number; y: number } | null>(null)
  const rows = useMemo(() => visibleRows(items, collapsed), [items, collapsed])
  const parentOf = useMemo(() => parents(items), [items])
  const chosen = useMemo(() => new Set(selected), [selected])
  const [focus, setFocus] = useState<string | null>(null)
  // The row a range is selected from: the last one selected alone.
  const anchor = useRef<string | null>(null)
  const typed = useRef({ letters: '', at: 0 })

  // The row with the tab stop: the focused row while it shows, else the last selected, else the first.
  const shown = (id: string | null) => id !== null && rows.some((row) => row.item.id === id)
  const current = shown(focus)
    ? focus
    : ([...selected].reverse().find((id) => shown(id)) ?? rows[0]?.item.id ?? null)

  // A row selected elsewhere, as on the stage, is shown: the branches that hold it open, and the
  // tree scrolls to it.
  const last = selected.at(-1)
  useEffect(() => {
    if (last === undefined) return
    const closedAbove: string[] = []
    for (let up = parentOf.get(last); up !== undefined; up = parentOf.get(up)) {
      if (collapsed.has(up)) closedAbove.push(up)
    }
    if (closedAbove.length > 0) {
      const next = new Set(collapsed)
      for (const id of closedAbove) next.delete(id)
      onCollapsedChange(next)
      return
    }
    rowElement(tree.current, last)?.scrollIntoView({ block: 'nearest' })
  }, [last, collapsed, parentOf, onCollapsedChange])

  // Whether focus is on a row. A row removed with focus on it takes the focus with it, and the
  // browser tells no one, so focus goes to the row that now has the tab stop.
  const holding = useRef(false)

  // Whether the tree made the last change of selection itself. A selection made elsewhere while
  // focus is in the tree, as by a key its owner took to duplicate a row, takes focus to the row
  // last selected, so the keys act where the selection is.
  const own = useRef(false)
  useEffect(() => {
    const mine = own.current
    own.current = false
    const element = tree.current
    if (mine || !holding.current || last === undefined || element === null) return
    const focused = document.activeElement
    const on = focused instanceof HTMLElement ? focused.dataset['layer'] : undefined
    if (on !== undefined && chosen.has(on)) return
    // The row's focus handler makes it the row with the tab stop.
    const target = rowElement(element, last)
    if (target !== null) target.focus()
    else requestAnimationFrame(() => rowElement(tree.current, last)?.focus())
  }, [chosen, last])
  useEffect(() => {
    const element = tree.current
    if (!holding.current || element === null || current === null) return
    if (element.contains(document.activeElement)) return
    rowElement(element, current)?.focus()
  }, [rows, current])

  /** Moves focus to a row, which is drawn by then or on the next frame. */
  const focusRow = (id: string) => {
    setFocus(id)
    const element = rowElement(tree.current, id)
    if (element !== null) element.focus()
    else requestAnimationFrame(() => rowElement(tree.current, id)?.focus())
  }

  const selectable = (row: Row | undefined) => row !== undefined && row.item.place !== true

  /** Selects the rows from the anchor to `id`, in the order they show. */
  const range = (id: string): string[] => {
    const from = rows.findIndex((row) => row.item.id === (anchor.current ?? id))
    const to = rows.findIndex((row) => row.item.id === id)
    const [low, high] = from <= to ? [from, to] : [to, from]
    return rows
      .slice(Math.max(low, 0), high + 1)
      .filter(selectable)
      .map((row) => row.item.id)
  }

  /** Hands the owner a selection the tree made. */
  const choose = (ids: string[]) => {
    own.current = true
    onSelect(ids)
  }

  /** Selects one row alone, unless it is a place. */
  const selectOnly = (row: Row) => {
    if (!selectable(row)) return
    anchor.current = row.item.id
    choose([row.item.id])
  }

  const toggle = (id: string) => {
    anchor.current = id
    choose(chosen.has(id) ? selected.filter((each) => each !== id) : [...selected, id])
  }

  const setOpen = (id: string, open: boolean) => {
    const next = new Set(collapsed)
    if (open) next.delete(id)
    else next.add(id)
    onCollapsedChange(next)
  }

  /** Moves to a row, as an arrow key does with its modifiers. */
  const moveTo = (row: Row | undefined, event: KeyboardEvent<HTMLElement>) => {
    if (row === undefined) return
    focusRow(row.item.id)
    if (event.metaKey || event.ctrlKey) return
    if (event.shiftKey) choose(range(row.item.id))
    else selectOnly(row)
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const id = current
    if (id === null) return
    if (onKey?.(event, id) === true) {
      event.preventDefault()
      return
    }
    const index = rows.findIndex((row) => row.item.id === id)
    const row = rows[index]
    if (row === undefined) return
    const plain = !event.altKey
    // Any other key ends the letters typed to find a row.
    if (event.key.length !== 1 || event.key === ' ') typed.current = { letters: '', at: 0 }
    switch (event.key) {
      case 'ArrowDown':
        if (!plain) return
        moveTo(rows[index + 1], event)
        break
      case 'ArrowUp':
        if (!plain) return
        moveTo(rows[index - 1], event)
        break
      case 'Home':
        moveTo(rows[0], event)
        break
      case 'End':
        moveTo(rows.at(-1), event)
        break
      case 'ArrowRight': {
        if (!row.branch) return
        if (collapsed.has(id)) setOpen(id, true)
        else moveTo(rows[index + 1], event)
        break
      }
      case 'ArrowLeft': {
        if (row.branch && !collapsed.has(id)) setOpen(id, false)
        else if (row.parent !== null)
          moveTo(
            rows.find((each) => each.item.id === row.parent),
            event,
          )
        break
      }
      case ' ':
        if (event.metaKey || event.ctrlKey) {
          if (selectable(row)) toggle(id)
        } else selectOnly(row)
        break
      case 'Enter':
        onActivate?.(id)
        break
      default: {
        if (event.key.length !== 1 || event.metaKey || event.ctrlKey || event.altKey) return
        const now = event.timeStamp
        const letters =
          now - typed.current.at > TYPE_AHEAD_PAUSE
            ? event.key.toLowerCase()
            : typed.current.letters + event.key.toLowerCase()
        typed.current = { letters, at: now }
        // One letter typed again goes on to the next row it starts. The search starts at the row
        // after this one for a first letter, and at this one as more letters narrow it, so typing
        // a name goes no further than the row it names.
        const again = [...letters].every((letter) => letter === letters[0])
        const sought = again ? letters.charAt(0) : letters
        const start = sought.length === 1 ? index + 1 : index
        const ordered = [...rows.slice(start), ...rows.slice(0, start)]
        const match = ordered.find((each) =>
          `${each.item.label} ${each.item.detail ?? ''}`.toLowerCase().startsWith(sought),
        )
        if (match === undefined) return
        focusRow(match.item.id)
        selectOnly(match)
      }
    }
    event.preventDefault()
  }

  function onRowClick(event: MouseEvent<HTMLElement>, row: Row) {
    const id = row.item.id
    setFocus(id)
    if (!selectable(row)) return
    if (event.shiftKey) choose(range(id))
    else if (event.metaKey || event.ctrlKey) toggle(id)
    else selectOnly(row)
  }

  // Where the drop is drawn: a line on the edge of a row, indented to the level of the row it is
  // beside, or the row it goes into. A row inside a closed branch is drawn at the branch's row.
  const line = useMemo(() => {
    if (drop === null) return null
    let id = drop.id
    let at = drop.at
    while (!rows.some((row) => row.item.id === id)) {
      const up = parentOf.get(id)
      if (up === undefined) return null
      id = up
      at = 'into'
    }
    const index = rows.findIndex((row) => row.item.id === id)
    const row = rows[index] as Row
    if (at === 'into') return { row: id, edge: 'into' as const, level: row.level }
    if (at === 'before') return { row: id, edge: 'before' as const, level: row.level }
    let last = index
    while ((rows[last + 1]?.level ?? 0) > row.level) last += 1
    return { row: rows[last]?.item.id ?? id, edge: 'after' as const, level: row.level }
  }, [drop, rows, parentOf])

  return (
    <div
      ref={(element) => {
        tree.current = element
        if (typeof ref === 'function') ref(element)
        else if (ref !== undefined && ref !== null) ref.current = element
      }}
      className={styles.tree}
      data-dropping={drop === null ? undefined : ''}
      role="tree"
      aria-label={label}
      aria-multiselectable="true"
      onKeyDown={onKeyDown}
      onFocus={() => {
        holding.current = true
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) holding.current = false
      }}
      onPointerLeave={() => onHover?.(null)}
    >
      {rows.map((row) => {
        const { item } = row
        const open = row.branch ? !collapsed.has(item.id) : undefined
        const words = [item.label, item.detail, item.note].filter(
          (word): word is string => word !== undefined && word !== '',
        )
        return (
          <div
            key={item.id}
            className={styles.row}
            role="treeitem"
            data-layer={item.id}
            data-place={item.place === true ? '' : undefined}
            data-muted={item.muted === true ? '' : undefined}
            data-hovered={hovered === item.id && drop === null ? '' : undefined}
            data-drop={line?.row === item.id && line.edge === 'into' ? 'into' : undefined}
            data-refused={refused === item.id ? '' : undefined}
            aria-label={words.join(', ')}
            aria-level={row.level}
            aria-posinset={row.position}
            aria-setsize={row.count}
            aria-expanded={open}
            aria-selected={selectable(row) ? chosen.has(item.id) : undefined}
            tabIndex={item.id === current ? 0 : -1}
            title={item.note}
            style={{ paddingInlineStart: `calc(${String(row.level - 1)} * var(--pm-space-4))` }}
            onFocus={() => setFocus(item.id)}
            onClick={(event) => onRowClick(event, row)}
            onDoubleClick={() => onActivate?.(item.id)}
            onPointerEnter={() => {
              if (drop === null) onHover?.(item.place === true ? null : item.id)
            }}
            onPointerDown={(event) => {
              pressed.current =
                onDragStart === undefined ||
                event.button !== 0 ||
                event.pointerType === 'touch' ||
                !selectable(row)
                  ? null
                  : {
                      id: item.id,
                      pointerId: event.pointerId,
                      x: event.clientX,
                      y: event.clientY,
                    }
            }}
            onPointerMove={(event) => {
              const held = pressed.current
              if (held === null || held.pointerId !== event.pointerId) return
              if (Math.hypot(event.clientX - held.x, event.clientY - held.y) < DRAG_DISTANCE) return
              pressed.current = null
              onDragStart?.(held.id, event)
            }}
            onPointerUp={() => {
              pressed.current = null
            }}
          >
            {line?.row === item.id && line.edge !== 'into' ? (
              <span
                className={styles.dropLine}
                data-edge={line.edge}
                style={{ insetInlineStart: `calc(${String(line.level - 1)} * var(--pm-space-4))` }}
              />
            ) : null}
            <span
              className={styles.toggle}
              onClick={(event) => {
                if (!row.branch) return
                event.stopPropagation()
                setOpen(item.id, collapsed.has(item.id))
              }}
            >
              {row.branch ? (
                <span className={styles.chevron}>
                  <Icon name="next" size="sm" />
                </span>
              ) : null}
            </span>
            <span className={styles.label}>{item.label}</span>
            {item.detail === undefined ? null : (
              <span className={styles.detail}>{item.detail}</span>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** The row of an item, by its id. */
function rowElement(tree: HTMLElement | null, id: string): HTMLElement | null {
  if (tree === null) return null
  for (const row of tree.querySelectorAll<HTMLElement>('[data-layer]')) {
    if (row.dataset['layer'] === id) return row
  }
  return null
}
