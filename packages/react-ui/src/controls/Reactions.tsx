'use client'

import { useCallback, useRef, useState } from 'react'

import {
  checkAgentReaction,
  dataAttrs,
  memberAttr,
  reactionAdds,
  reactionPills,
  reactionsWords,
  useAgentMember,
  type ReactionPill,
} from '@polymorph/react'
import styles from '@polymorph/recipes/controls/reactions.module.css'

import { Popover, PopoverPanelMember } from '../overlays/Popover'
import { Tooltip, TooltipProvider } from '../overlays/Tooltip'
import { Button } from './Button'
import { EmojiPicker, type EmojiPickerMessages } from './EmojiPicker'

/**
 * The row of reactions under a message or a comment (`design/components/reactions.md`): one
 * pill per emoji with how many reacted, pressed where the person has, and a button at the end
 * that opens an EmojiPicker to add one.
 *
 * It is not ToggleGroup or a row of pressed Buttons: a pill's count is data the app keeps, and
 * its name is a sentence that says the count and whether the person reacted, not "👍 3". It is
 * not Badge, which takes no press. Thumbs up and down that rate an assistant's reply are two
 * Buttons with `pressed`, because nobody else's opinion is counted there.
 *
 * The row holds no state of its own beyond the picker's open state: the app keeps the counts,
 * and a press or a choice reports the emoji through `onToggle`. The sentences, the pills drawn
 * and what a choice reports come from the engine (`reactionPills`, `reactionAdds`), so every
 * framework's Reactions names and adds the same way.
 */

/** One reaction: an emoji, how many reacted with it, and whether the person did. */
export interface Reaction {
  emoji: string
  count: number
  /** The person reading the row reacted with this emoji: its pill is pressed. */
  reacted?: boolean
  /** Who reacted, for the pill's tip. The app writes "You" for the person. */
  names?: readonly string[]
}

/**
 * The words the row writes itself, with the words of the picker it opens. Pass every key or
 * none, so one row never mixes two languages.
 */
export interface ReactionsMessages extends EmojiPickerMessages {
  /** A pill's name, one sentence: "3 people reacted with 👍, including you". */
  reaction: (emoji: string, count: number, reacted: boolean) => string
  /** A pill's tip, from the names the app gives and the whole count: "Ana, Ben, and 3 others". */
  names: (names: readonly string[], count: number) => string
  /** The add button's name, and the name of the picker it opens: "Add reaction". */
  add: string
}

export interface ReactionsProps {
  /** The row's name, as a group: "Reactions". */
  label: string
  /** The reactions, in the order they are drawn. One whose count is not above zero is not drawn. */
  reactions: readonly Reaction[]
  /**
   * The emoji a pill's press, or a choice in the picker, toggles. Without it the row is shown
   * and takes no press, and has no add button.
   */
  onToggle?: (emoji: string) => void
  /** Every pill and the add button are disabled, as while the message is being sent. */
  disabled?: boolean
  messages?: ReactionsMessages
}

/** A pill's face: the emoji and its count, which the pill's name says in a sentence. */
function Face({ pill }: { pill: ReactionPill }) {
  return (
    <>
      <span className={styles.emoji}>{pill.emoji}</span>
      <span className={styles.count}>{pill.count}</span>
    </>
  )
}

export function Reactions({
  label,
  reactions,
  onToggle,
  disabled = false,
  messages,
}: ReactionsProps) {
  const pills = reactionPills(reactions, messages)
  const words = reactionsWords(messages)
  const interactive = onToggle !== undefined
  const [open, setOpen] = useState(false)

  // The row registers its own handle and withholds what it draws: the add Button, and the
  // picker's Popover and EmojiPicker, whose panel portals out of the row. An agent toggles an
  // emoji as a pill's press or a choice in the picker does.
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement | null>(null)
  const holdPanel = useCallback((panel: HTMLElement | null) => {
    panelRef.current = panel
  }, [])
  useAgentMember({
    member: 'Reactions',
    element: () => rootRef.current,
    state: () => ({
      reactions: pills.map((pill) => ({
        emoji: pill.emoji,
        count: pill.count,
        reacted: pill.reacted,
      })),
      disabled,
    }),
    actions: {
      toggle: {
        argument: 'text',
        run: (emoji) => {
          checkAgentReaction(reactions, emoji, interactive)
          onToggle?.(emoji)
        },
      },
    },
    withholds: () => [rootRef.current, panelRef.current],
  })

  if (pills.length === 0 && !interactive) return null

  return (
    <TooltipProvider>
      <div
        ref={rootRef}
        role="group"
        aria-label={label}
        className={styles.root}
        {...dataAttrs({ disabled })}
        {...memberAttr('Reactions')}
      >
        {pills.map((pill) => {
          if (!interactive) {
            // Shown: one image named by the sentence, as a shown Rating is.
            return (
              <span
                key={pill.emoji}
                role="img"
                aria-label={pill.name}
                className={styles.pill}
                data-reacted={pill.reacted ? '' : undefined}
                data-reactions-part="pill"
              >
                <Face pill={pill} />
              </span>
            )
          }
          const button = (
            <button
              key={pill.emoji}
              type="button"
              aria-pressed={pill.reacted}
              aria-label={pill.name}
              disabled={disabled}
              className={styles.pill}
              data-reacted={pill.reacted ? '' : undefined}
              data-reactions-part="pill"
              onClick={() => onToggle(pill.emoji)}
            >
              <Face pill={pill} />
            </button>
          )
          // A disabled control takes no focus, so a tip on it could never be read.
          return pill.tip === undefined || disabled ? (
            button
          ) : (
            <Tooltip key={pill.emoji} content={pill.tip}>
              {button}
            </Tooltip>
          )
        })}
        {interactive ? (
          <PopoverPanelMember panel={holdPanel}>
            <Popover
              label={words.add}
              open={open}
              onOpenChange={setOpen}
              trigger={
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  icon="add"
                  label={words.add}
                  disabled={disabled}
                />
              }
            >
              <EmojiPicker
                label={words.add}
                messages={messages}
                onSelect={(emoji) => {
                  setOpen(false)
                  if (reactionAdds(reactions, emoji)) onToggle(emoji)
                }}
              />
            </Popover>
          </PopoverPanelMember>
        ) : null}
      </div>
    </TooltipProvider>
  )
}
