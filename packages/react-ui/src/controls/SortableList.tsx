'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

import {
  attachSortable,
  dataAttrs,
  dataFlag,
  Icon,
  memberAttr,
  moveSortableRow,
  SORTABLE_REST,
  sortableOrder,
  useAgentMember,
  type SortableStep,
} from '@polymorph/react'
import styles from '@polymorph/recipes/controls/sortable-list.module.css'
import { Button } from './Button'

/**
 * A list a person puts in order (`design/components/sortable-list.md`). Priorities, the
 * columns of a table, the steps of a checklist and a playlist are such lists.
 *
 * It is not List. A List is read, followed or picked, and its order is the application's. A
 * SortableList's order is the person's, and each row has a handle that moves it. Its rows read
 * as a List's do, from the same fields, so a list becomes sortable without its data changing.
 *
 * A row moves three ways, and all three end in one `onChange` with the new order of ids: a drag
 * of its handle with a mouse, a finger or a pen; the keys on the handle (Space or Enter lifts,
 * the arrow keys move, Space or Enter drops, Escape puts back); and a press on the handle and
 * then on the Move up and Move down Buttons the held row draws, which needs no drag. The moves
 * are the engine's (`attachSortable`), which every renderer shares. Nothing in the document
 * moves while a row is held, so this component draws only what the engine reports: which row
 * is held, and what the live region says.
 */

export interface SortableListItem {
  /** The row's stable id, which the order is written in. */
  id: string
  /** The row's name: its text, and the name its handle is given from. */
  title: string
  /** One supporting line under the title. */
  description?: string
  /** A short trailing fact the application has already formatted: a time, a count. */
  meta?: string
  /** One mark before the text: an Avatar, an Icon or an Image. */
  leading?: ReactNode
  /** One governed member after the text: a Badge, a Button, a Menu or a Switch. */
  trailing?: ReactNode
  /** The row cannot be moved: its handle is disabled, and it moves only as the rows around it do. */
  disabled?: boolean
}

/** The words the list says itself: every key, or none. */
export interface SortableListMessages {
  /** A row's handle, from the row's title; default "Move {title}". */
  handle: (title: string) => string
  /** How the handle is used, which a screen reader reads after its name. */
  instructions: string
  /** The held row's Button that moves it one place up; default "Move up". */
  moveUp: string
  /** The held row's Button that moves it one place down; default "Move down". */
  moveDown: string
  /** Said when a row is lifted, with where it is and how many rows there are. */
  lifted: (title: string, position: number, count: number) => string
  /** Said each time the held row moves. */
  moved: (title: string, position: number, count: number) => string
  /** Said when the held row is dropped. */
  dropped: (title: string, position: number, count: number) => string
  /** Said when the held row is put back where it was. */
  cancelled: (title: string, position: number, count: number) => string
}

export interface SortableListProps {
  /** Names the list for a reader: "Column order", not "List". */
  label: string
  /** The rows, as data with stable ids, in the order they start in. */
  items: SortableListItem[]
  /**
   * The order, as ids; controlled when given. Without it the list holds the order, starting from
   * the order of `items`. An id no item has is passed over, and an item the order leaves out
   * follows the rest.
   */
  value?: readonly string[]
  /** Called with the new order of every row's id when a move changes it. */
  onChange?: (order: string[]) => void
  /** No row moves: every handle is disabled. */
  disabled?: boolean
  /** The words the list says itself, for a host in another language. */
  messages?: SortableListMessages
}

const DEFAULT_MESSAGES: SortableListMessages = {
  handle: (title) => `Move ${title}`,
  instructions:
    'Press Space or Enter to lift the row, the arrow keys to move it, Space or Enter to drop it, and Escape to put it back.',
  moveUp: 'Move up',
  moveDown: 'Move down',
  lifted: (title, position, count) => `${title} lifted, position ${position} of ${count}.`,
  moved: (title, position, count) => `${title} moved to position ${position} of ${count}.`,
  dropped: (title, position, count) => `${title} dropped at position ${position} of ${count}.`,
  cancelled: (title, position, count) => `${title} put back at position ${position} of ${count}.`,
}

export function SortableList({
  label,
  items,
  value,
  onChange,
  disabled = false,
  messages = DEFAULT_MESSAGES,
}: SortableListProps) {
  const listRef = useRef<HTMLUListElement>(null)
  const slotRef = useRef<HTMLSpanElement>(null)
  const instructionsId = useId()

  // The order the list holds when the caller does not. It follows every move, whoever holds the
  // order, so a caller that stops passing `value` finds the rows as the last move left them.
  const [own, setOwn] = useState<readonly string[] | undefined>(undefined)
  const rows = sortableOrder(items, value ?? own)

  const [step, setStep] = useState<SortableStep>(SORTABLE_REST)

  // The engine calls the latest commit, so a move reports to the `onChange` of the render the
  // person sees.
  const commit = (order: string[]) => {
    setOwn(order)
    onChange?.(order)
  }
  const commitRef = useRef(commit)
  useEffect(() => {
    commitRef.current = commit
  })

  const empty = rows.length === 0
  useEffect(
    () =>
      attachSortable(listRef.current, slotRef.current, setStep, (order) =>
        commitRef.current(order),
      ),
    [empty],
  )

  // The spec's `agent` fence. The items are read in the order the rows are drawn, and `move`
  // takes the place of one row for another through the engine, which commits as a drop does.
  useAgentMember({
    member: 'SortableList',
    element: () => listRef.current,
    state: () => ({
      items: rows.map((item) => ({
        id: item.id,
        label: item.title,
        ...(item.disabled === true ? { disabled: true } : {}),
      })),
      disabled,
    }),
    actions: {
      move: { argument: 'ids', run: (ids) => moveSortableRow(listRef.current, ids) },
    },
  })

  // An empty list draws nothing: a view with nothing to order is an EmptyState, as for List.
  if (empty) return null

  const heldId = step.held ? step.id : null
  const titleOf = (id: string | null) => rows.find((item) => item.id === id)?.title ?? ''
  const said =
    step.phase === null ? '' : messages[step.phase](titleOf(step.id), step.position, step.count)

  return (
    <div className={styles.root} {...dataAttrs({ disabled })} {...memberAttr('SortableList')}>
      {/* The role is written because a browser drops a list's semantics when its markers are
          removed, and this list draws none. */}
      <ul ref={listRef} className={styles.list} role="list" aria-label={label}>
        {rows.map((item) => {
          const held = item.id === heldId
          const fixed = disabled || item.disabled === true
          return (
            <li
              key={item.id}
              className={styles.item}
              data-sortable-item={item.id}
              {...dataAttrs({ disabled: fixed })}
              {...dataFlag('lifted', held)}
              {...dataFlag('dragging', held && step.dragging)}
            >
              <button
                type="button"
                className={styles.handle}
                data-sortable-list-part="handle"
                aria-label={messages.handle(item.title)}
                aria-describedby={instructionsId}
                aria-pressed={held}
                disabled={fixed}
              >
                <Icon name="drag" size="sm" />
              </button>
              {item.leading === undefined ? null : (
                <span className={styles.leading}>{item.leading}</span>
              )}
              <span className={styles.text}>
                <span className={styles.title}>{item.title}</span>
                {item.description === undefined ? null : (
                  <span className={styles.description}>{item.description}</span>
                )}
              </span>
              {/* One box for the meta and the trailing part, so they wrap to the next line
                  together, as in List. A held row draws its Buttons in its place. */}
              {item.meta === undefined && item.trailing === undefined ? null : (
                <span className={styles.end}>
                  {item.meta === undefined ? null : (
                    <span className={styles.meta}>{item.meta}</span>
                  )}
                  {item.trailing === undefined ? null : (
                    <span className={styles.trailing}>{item.trailing}</span>
                  )}
                </span>
              )}
              {held && !step.dragging ? (
                <span className={styles.moves}>
                  <span data-sortable-list-part="up">
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      iconOnly
                      icon="up"
                      label={messages.moveUp}
                      disabled={step.position <= 1}
                    />
                  </span>
                  <span data-sortable-list-part="down">
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      iconOnly
                      icon="down"
                      label={messages.moveDown}
                      disabled={step.position >= step.count}
                    />
                  </span>
                </span>
              ) : null}
            </li>
          )
        })}
      </ul>
      {/* Where a dragged row will land, drawn by the engine while a pointer drags. */}
      <span ref={slotRef} className={styles.slot} aria-hidden="true" />
      <span id={instructionsId} hidden>
        {messages.instructions}
      </span>
      <span className={styles.status} role="status">
        {said}
      </span>
    </div>
  )
}
