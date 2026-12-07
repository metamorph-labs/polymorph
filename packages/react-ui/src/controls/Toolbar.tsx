'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import {
  type IconRole,
  memberAttr,
  toolbarFocusIn,
  toolbarFocusOut,
  toolbarKeydown,
  toolbarStop,
  useAgentMember,
  watchToolbarFit,
  watchToolbarStop,
} from '@polymorph/react'
import styles from '@polymorph/recipes/controls/toolbar.module.css'

import { Menu, type MenuEntry } from '../overlays/Menu'
import { Separator } from '../structure/Separator'
import { Button } from './Button'

/**
 * A labelled row of commands that is one tab stop (`design/components/toolbar.md`).
 *
 * The arrow keys move between its commands, and the commands that do not fit
 * its container move into a "more" Menu at the row's end. It is not a
 * FilterBar, whose fields wrap onto more lines, and not a Menubar, whose titles
 * each open a menu. A few commands that need no row of their own are Buttons
 * in an Inline, each its own tab stop.
 *
 * Commands are data, as Menu's entries are, so every renderer and a screen a
 * model writes draw the same row. The keys and the measure are the engine's
 * (`conventions/toolbar.ts`, `conventions/toolbar-fit.ts`), which every
 * framework's Toolbar calls.
 */

/** A command in the row: a ghost Button, and a Menu entry while it does not fit. */
export interface ToolbarCommand {
  kind?: 'item'
  /** Stable across renders; an agent presses a command by it. */
  id: string
  /** The words on the Button, or its name and name tip when it shows an icon. */
  label: string
  /** With an icon the command draws its icon alone, and `label` names it. */
  icon?: IconRole
  /** Makes the command a toggle; the application flips it in `onSelect`. */
  pressed?: boolean
  /** `danger` for a command that destroys something, which an agent asks a person about. */
  tone?: 'neutral' | 'danger'
  disabled?: boolean
  onSelect: () => void
}

/** A rule between two groups of commands. */
export interface ToolbarSeparator {
  kind: 'separator'
}

export type ToolbarItem = ToolbarCommand | ToolbarSeparator

export type ToolbarSize = 'sm' | 'md'

export interface ToolbarProps {
  /** The toolbar's accessible name: "Formatting", not "Toolbar". */
  label: string
  /** The commands and separators, in reading order. */
  items: ToolbarItem[]
  /** The commands' control height. No `lg`: a toolbar sits beside the content it acts on. */
  size?: ToolbarSize
  /** Names the control that opens the commands that do not fit. */
  overflowLabel?: string
}

/** A command, or a separator, as the more Menu draws it. A toggle is a checkbox entry. */
function entry(item: ToolbarItem): MenuEntry {
  if (item.kind === 'separator') return { kind: 'separator' }
  const disabled = item.disabled === true ? { disabled: true } : {}
  if (item.pressed !== undefined)
    return {
      kind: 'checkbox',
      label: item.label,
      checked: item.pressed,
      onCheckedChange: () => item.onSelect(),
      ...disabled,
    }
  return {
    label: item.label,
    onSelect: () => item.onSelect(),
    ...(item.icon === undefined ? {} : { icon: item.icon }),
    ...(item.tone === undefined ? {} : { tone: item.tone }),
    ...disabled,
  }
}

const isCommand = (item: ToolbarItem): item is ToolbarCommand => item.kind !== 'separator'

export function Toolbar({ label, items, size = 'md', overflowLabel = 'More' }: ToolbarProps) {
  const root = useRef<HTMLDivElement | null>(null)

  // The roving tab stop: one control holds `tabindex="0"`, written again whenever a control is
  // added, removed, disabled or leaves the row (`watchToolbarStop`).
  const [stop] = useState(toolbarStop)
  useLayoutEffect(() => watchToolbarStop(root.current, stop), [stop])

  // How many items fit. Every item is drawn on the first render; the first measure runs before
  // the browser paints, so the row is never seen with items it cannot hold, and so does the
  // measure of new items. A later change of size (a resize, a font) is applied at once, before
  // the next paint.
  const [fitted, setFitted] = useState(Number.POSITIVE_INFINITY)
  useLayoutEffect(() => {
    let measured = false
    const release = watchToolbarFit(root.current, (count) => {
      if (measured) flushSync(() => setFitted(count))
      else setFitted(count)
    })
    measured = true
    return release
  }, [items])

  const shown = Math.min(fitted, items.length)
  // The menu never starts with a separator: the row's cut never ends on one.
  const first = items.findIndex((item, at) => at >= shown && isCommand(item))
  const overflow = first === -1 ? [] : items.slice(first).map(entry)

  // An agent reads the commands, those in the more Menu among them, and presses one by its id:
  // the command's own `onSelect` runs, as a person's press or choice runs it. The Buttons and the
  // Menu are the row's own parts, so they are withheld.
  useAgentMember({
    member: 'Toolbar',
    element: () => root.current,
    state: () => ({
      commands: items.filter(isCommand).map((command) => ({
        id: command.id,
        label: command.label,
        ...(command.disabled === true ? { disabled: true } : {}),
        ...(command.tone === 'danger' ? { destructive: true } : {}),
      })),
      pressed: items
        .filter(isCommand)
        .filter((command) => command.pressed === true)
        .map((command) => command.id),
    }),
    actions: {
      press: {
        argument: 'id',
        run: (id) =>
          items
            .filter(isCommand)
            .find((command) => command.id === id)
            ?.onSelect(),
      },
    },
    withholds: () => root.current,
  })

  return (
    <div
      ref={root}
      className={styles.root}
      role="toolbar"
      aria-label={label}
      data-size={size}
      {...memberAttr('Toolbar')}
      // The arrows, Home and End move between the enabled controls the row shows. Escape is not
      // the toolbar's: it reaches the Dialog or the page around it. A key from the more Menu,
      // which is drawn outside the row, is left alone.
      onKeyDown={(event) => {
        if (root.current === null || event.key === 'Escape') return
        toolbarKeydown(root.current, event.nativeEvent, stop, () => {})
      }}
      onFocus={(event) => {
        if (root.current !== null) toolbarFocusIn(root.current, event.nativeEvent, stop)
      }}
      onBlur={(event) => {
        if (root.current !== null) toolbarFocusOut(root.current, event.nativeEvent, stop)
      }}
    >
      {items.map((item, at) => {
        // An item that does not fit stays, unseen and inert, so it can be measured again.
        const seat = at >= shown ? { 'data-overflowed': '', inert: true } : {}
        return item.kind === 'separator' ? (
          <div
            key={`separator-${at}`}
            className={styles.separator}
            data-toolbar-part="separator"
            {...seat}
          >
            <Separator orientation="vertical" />
          </div>
        ) : (
          <div key={item.id} className={styles.item} data-toolbar-part="item" {...seat}>
            <Button
              variant="ghost"
              tone={item.tone ?? 'neutral'}
              size={size}
              label={item.label}
              {...(item.icon === undefined ? {} : { icon: item.icon, iconOnly: true })}
              {...(item.pressed === undefined ? {} : { pressed: item.pressed })}
              disabled={item.disabled === true}
              onClick={() => item.onSelect()}
            />
          </div>
        )
      })}
      {overflow.length === 0 ? null : (
        <div className={styles.more} data-toolbar-part="more">
          <Menu
            align="end"
            items={overflow}
            trigger={
              <Button
                variant="ghost"
                tone="neutral"
                size={size}
                iconOnly
                icon="overflow"
                label={overflowLabel}
              />
            }
          />
        </div>
      )}
    </div>
  )
}
