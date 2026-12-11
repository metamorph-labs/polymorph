'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

import {
  attachBoard,
  BOARD_REST,
  boardPlacement,
  chooseBoardCard,
  dataAttrs,
  dataFlag,
  Icon,
  memberAttr,
  moveBoardCard,
  useAgentMember,
  type BoardStep,
} from '@polymorph/react'
import styles from '@polymorph/recipes/controls/board.module.css'
import { Button } from './Button'
import { routeClick } from './navigate'

/**
 * Named columns of cards a person moves within and between columns
 * (`design/components/board.md`). The columns are the stages of work on a kanban board, the
 * statuses of issues, or a list and another list a person moves things to.
 *
 * It is not SortableList, which puts one list in order; a Board with one column is a
 * SortableList. Its cards read as SortableList's rows do, from the same fields, and each has a
 * handle that moves it.
 *
 * A card moves three ways, and all three end in one `onChange` with where every card is and the
 * move: a drag of its handle with a mouse, a finger or a pen; the keys on the handle (Space or
 * Enter lifts, the arrows move it within its column and to the columns beside it, Space or Enter
 * drops, Escape puts back); and a press on the handle and then on the Buttons the held card
 * draws, which needs no drag. The moves are the engine's (`attachBoard`), which every renderer
 * shares. Nothing in the document moves while a card is held, so this component draws only what
 * the engine reports: which card is held, and what the live region says.
 *
 * A card with an `href` or an `onSelect` opens, as a List item does: its title is the link or
 * the button, stretched over the card, and the handle and the trailing part are drawn above it
 * and keep their own presses. A drag starts only on the handle, so a press on the title is never
 * a drag, and a pointer that moves past the slop on the title does not open the card: the engine
 * stops that click before the card's own handler.
 */

export interface BoardItem {
  /** The card's stable id, unique on the board, which `value` is written in. */
  id: string
  /** The card's name: its text, and the name its handle is given from. */
  title: string
  /** One supporting line under the title. */
  description?: string
  /** A short trailing fact the application has already formatted: a date, a count. */
  meta?: string
  /** The card opens a page: the title is a link whose target covers the card. */
  href?: string
  /**
   * The card is picked. Without an `href` the title is a button whose target covers the card.
   * With one it is also called on every click of the link, one that opens a new tab included, so
   * a router uses the board's `onNavigate` there.
   */
  onSelect?: () => void
  /** One mark before the text: an Avatar, an Icon or an Image. Not a control. */
  leading?: ReactNode
  /**
   * One governed member after the text: a Badge, a Button, a Menu, a Switch, or an Inline of a
   * few of them. A control takes its own press. A press on anything else in it is a press on
   * the card.
   */
  trailing?: ReactNode
  /** The card cannot be moved: its handle is disabled, and it moves only as the cards around it do. */
  disabled?: boolean
}

export interface BoardColumn {
  /** The column's stable id, unique on the board and never a card's id. */
  id: string
  /** The column's name: its heading, and the name of its list. */
  title: string
  /** The cards it starts with, in order. */
  items: BoardItem[]
  /** One governed member at the end of the column's header: a Button or a Menu. */
  trailing?: ReactNode
  /** No card enters the column, leaves it or moves in it. */
  disabled?: boolean
}

/** One move, as `onChange` reports it: the card, and its column and index before and after. */
export interface BoardMove {
  /** The card that moved. */
  id: string
  /** Where it was: its column, and its index there counted from 0. */
  from: { column: string; index: number }
  /** Where it is now. */
  to: { column: string; index: number }
}

/** The words the board says itself: every key, or none. */
export interface BoardMessages {
  /** A card's handle, from the card's title; default "Move {title}". */
  handle: (title: string) => string
  /** How the handle is used, which a screen reader reads after its name. */
  instructions: string
  /** The held card's Button that moves it one place up; default "Move up". */
  moveUp: string
  /** The held card's Button that moves it one place down; default "Move down". */
  moveDown: string
  /** The held card's Button that moves it to the column before; default "Move to the previous column". */
  movePrevious: string
  /** The held card's Button that moves it to the column after; default "Move to the next column". */
  moveNext: string
  /**
   * The move to a named column, which a phone's menu and a screen reader's actions offer; default
   * "Move to {column}". The web draws no such move, so it never says this.
   */
  moveTo: (column: string) => string
  /** What a column with no card shows; default "No cards". */
  empty: string
  /** The count beside a column's title. */
  count: (count: number) => string
  /** Said when a card is lifted, with its column, where it is and how many cards that column has. */
  lifted: (title: string, column: string, position: number, count: number) => string
  /** Said each time the held card moves. */
  moved: (title: string, column: string, position: number, count: number) => string
  /** Said when the held card is dropped. */
  dropped: (title: string, column: string, position: number, count: number) => string
  /** Said when the held card is put back where it was. */
  cancelled: (title: string, column: string, position: number, count: number) => string
}

/** A column title's level: 2 renders `<h2>`, 3 `<h3>`, 4 `<h4>`. Every level draws the same. */
export type BoardHeadingLevel = 2 | 3 | 4

export interface BoardProps {
  /** Names the board for a reader: "Sprint 14", not "Board". */
  label: string
  /** The columns, in order, each with the cards it starts with. */
  columns: BoardColumn[]
  /**
   * Each column's card ids, in order; controlled when given. Without it the board holds where
   * each card is, starting from each column's `items`. An id no card has, or one already placed,
   * is passed over, and a card it does not place stays in its own column, after the placed ones.
   */
  value?: Readonly<Record<string, readonly string[]>>
  /** Called with where every card is, and the move, when a move changes it. */
  onChange?: (value: Record<string, string[]>, move: BoardMove) => void
  /**
   * The app's router, for the cards with an `href`, as on Link (`link.md` §Routing): a click that
   * would navigate this tab calls it in place of the browser.
   */
  onNavigate?: (href: string) => void
  /** Columns side by side, or stacked. A board narrower than `36rem` stacks them either way. */
  orientation?: 'horizontal' | 'vertical'
  /** The element of the columns' titles. */
  headingLevel?: BoardHeadingLevel
  /** No card moves: every handle is disabled. */
  disabled?: boolean
  /** The words the board says itself, for a host in another language. */
  messages?: BoardMessages
}

const DEFAULT_MESSAGES: BoardMessages = {
  handle: (title) => `Move ${title}`,
  instructions:
    'Press Space or Enter to lift the card, the arrow keys to move it in its column and to the columns beside it, Space or Enter to drop it, and Escape to put it back.',
  moveUp: 'Move up',
  moveDown: 'Move down',
  movePrevious: 'Move to the previous column',
  moveNext: 'Move to the next column',
  moveTo: (column) => `Move to ${column}`,
  empty: 'No cards',
  count: (count) => `${count}`,
  lifted: (title, column, position, count) =>
    `${title} lifted, in ${column}, position ${position} of ${count}.`,
  moved: (title, column, position, count) =>
    `${title} moved to ${column}, position ${position} of ${count}.`,
  dropped: (title, column, position, count) =>
    `${title} dropped in ${column}, position ${position} of ${count}.`,
  cancelled: (title, column, position, count) =>
    `${title} put back in ${column}, position ${position} of ${count}.`,
}

export function Board({
  label,
  columns,
  value,
  onChange,
  onNavigate,
  orientation = 'horizontal',
  headingLevel = 2,
  disabled = false,
  messages = DEFAULT_MESSAGES,
}: BoardProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const uid = useId()
  const instructionsId = `${uid}-instructions`

  // Where each card is while the caller does not hold it. It follows every move, whoever holds
  // the board, so a caller that stops passing `value` finds the cards as the last move left them.
  const [own, setOwn] = useState<Readonly<Record<string, readonly string[]>> | undefined>(undefined)
  const placed = boardPlacement(columns, value ?? own)

  const [step, setStep] = useState<BoardStep>(BOARD_REST)

  // The engine calls the latest commit, so a move reports to the `onChange` of the render the
  // person sees.
  const commit = (next: Record<string, string[]>, move: BoardMove) => {
    setOwn(next)
    onChange?.(next, move)
  }
  const commitRef = useRef(commit)
  useEffect(() => {
    commitRef.current = commit
  })

  const empty = placed.length === 0
  useEffect(
    () => attachBoard(boardRef.current, setStep, (next, move) => commitRef.current(next, move)),
    [empty],
  )

  // The spec's `agent` fence. The columns are read in the order they are drawn, each with its
  // cards; the places are every card and then every column, which `move` names; and `move` goes
  // through the engine, which commits as a drop does. The cards that open are those with a link
  // or a button, and `choose` presses it, as a person's press does.
  useAgentMember({
    member: 'Board',
    element: () => rootRef.current,
    state: () => ({
      columns: placed.map((entry) => ({
        id: entry.column.id,
        title: entry.column.title,
        ...(entry.column.disabled === true ? { disabled: true } : {}),
        cards: entry.items.map((item) => ({
          id: item.id,
          title: item.title,
          ...(item.disabled === true ? { disabled: true } : {}),
        })),
      })),
      places: [
        ...placed.flatMap((entry) =>
          entry.items.map((item) => ({
            id: item.id,
            label: item.title,
            ...(entry.column.disabled === true || item.disabled === true ? { disabled: true } : {}),
          })),
        ),
        ...placed.map((entry) => ({
          id: entry.column.id,
          label: entry.column.title,
          ...(entry.column.disabled === true ? { disabled: true } : {}),
        })),
      ],
      cards: placed.flatMap((entry) =>
        entry.items
          .filter((item) => item.href !== undefined || item.onSelect !== undefined)
          .map((item) => ({ id: item.id, label: item.title })),
      ),
      disabled,
    }),
    actions: {
      move: {
        argument: 'ids',
        among: 'places',
        run: (ids) => moveBoardCard(boardRef.current, ids),
      },
      choose: {
        argument: 'id',
        among: 'cards',
        run: (id) => chooseBoardCard(boardRef.current, id),
      },
    },
  })

  // A board with no column draws nothing: an EmptyState stands in its place.
  if (empty) return null

  const heldId = step.held ? step.id : null
  const cardTitle = (id: string | null) =>
    placed.flatMap((entry) => entry.items).find((item) => item.id === id)?.title ?? ''
  const columnTitle = (id: string | null) =>
    placed.find((entry) => entry.column.id === id)?.column.title ?? ''
  const said =
    step.phase === null
      ? ''
      : messages[step.phase](
          cardTitle(step.id),
          columnTitle(step.column),
          step.position,
          step.count,
        )
  const Heading = headingLevel === 4 ? 'h4' : headingLevel === 3 ? 'h3' : 'h2'

  return (
    <div
      ref={rootRef}
      className={styles.root}
      role="group"
      aria-label={label}
      data-orientation={orientation}
      {...dataAttrs({ disabled })}
      {...memberAttr('Board')}
    >
      {/* The columns, which scroll sideways when they do not fit: the element the engine takes
          the moves on. */}
      <div ref={boardRef} className={styles.board}>
        {placed.map((entry, index) => {
          const { column, items } = entry
          const titleId = `${uid}-column-${index}`
          const closed = disabled || column.disabled === true
          return (
            <section
              key={column.id}
              className={styles.column}
              data-board-column={column.id}
              {...dataAttrs({ disabled: column.disabled === true })}
            >
              <div className={styles.header}>
                <Heading id={titleId} className={styles.heading}>
                  {column.title}
                </Heading>
                {/* The list says its count, so the count is for the eye alone. */}
                <span className={styles.count} aria-hidden="true">
                  {messages.count(items.length)}
                </span>
                {column.trailing === undefined ? null : (
                  <span className={styles.action}>{column.trailing}</span>
                )}
              </div>
              {/* The role is written because a browser drops a list's semantics when its markers
                  are removed, and this list draws none. */}
              <ul
                className={styles.list}
                role="list"
                aria-labelledby={titleId}
                data-board-list={column.id}
              >
                {items.map((item) => {
                  const held = item.id === heldId
                  const fixed = closed || item.disabled === true
                  const opens = item.href !== undefined || item.onSelect !== undefined
                  return (
                    <li
                      key={item.id}
                      className={styles.item}
                      data-board-item={item.id}
                      {...dataAttrs({ disabled: fixed })}
                      {...dataFlag('interactive', opens)}
                      {...dataFlag('lifted', held)}
                      {...dataFlag('dragging', held && step.dragging)}
                    >
                      <button
                        type="button"
                        className={styles.handle}
                        data-board-part="handle"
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
                        <CardTitle item={item} onNavigate={onNavigate} />
                        {item.description === undefined ? null : (
                          <span className={styles.description}>{item.description}</span>
                        )}
                      </span>
                      {/* One box for the meta and the trailing part, so they wrap to the next
                          line together. A held card draws its Buttons in its place. */}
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
                          <span className={styles.across} data-board-part="previous">
                            <Button
                              variant="ghost"
                              tone="neutral"
                              size="sm"
                              iconOnly
                              icon="previous"
                              label={messages.movePrevious}
                              disabled={step.previous === null}
                            />
                          </span>
                          <span data-board-part="up">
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
                          <span data-board-part="down">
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
                          <span className={styles.across} data-board-part="next">
                            <Button
                              variant="ghost"
                              tone="neutral"
                              size="sm"
                              iconOnly
                              icon="next"
                              label={messages.moveNext}
                              disabled={step.next === null}
                            />
                          </span>
                        </span>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
              {items.length === 0 ? <p className={styles.empty}>{messages.empty}</p> : null}
              {/* Where a dragged card will land in this column, drawn by the engine. */}
              <span className={styles.slot} data-board-part="slot" aria-hidden="true" />
            </section>
          )
        })}
      </div>
      <span id={instructionsId} hidden>
        {messages.instructions}
      </span>
      <span className={styles.status} role="status">
        {said}
      </span>
    </div>
  )
}

/**
 * The card's title: the one element that takes the card's press, whose `::after` covers the
 * card, or its text where the card only reads. The browser does not drag the link: a drag on a
 * board moves a card, and only from its handle.
 */
function CardTitle({
  item,
  onNavigate,
}: {
  item: BoardItem
  onNavigate: ((href: string) => void) | undefined
}) {
  const { href, onSelect, title } = item
  if (href !== undefined) {
    const route = routeClick(href, onNavigate)
    return (
      <a
        className={`${styles.title} ${styles.primary}`}
        href={href}
        draggable={false}
        data-board-part="title"
        onClick={(event) => {
          onSelect?.()
          route(event)
        }}
      >
        {title}
      </a>
    )
  }
  if (onSelect !== undefined) {
    return (
      <button
        type="button"
        className={`${styles.title} ${styles.primary}`}
        data-board-part="title"
        onClick={onSelect}
      >
        {title}
      </button>
    )
  }
  return <span className={styles.title}>{title}</span>
}
