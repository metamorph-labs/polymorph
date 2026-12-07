'use client'

import { useId, useRef, useState } from 'react'

import {
  emojiPickerModel,
  emojiPickerWords,
  emojiRows,
  memberAttr,
  offersEmoji,
  roveEmojiGrid,
  roveEmojiTabs,
  useAgentMember,
} from '@polymorph/react'
import styles from '@polymorph/recipes/controls/emoji-picker.module.css'

/**
 * A grid of emoji in categories, for answering with one (`design/components/emoji-picker.md`).
 * Choosing an emoji calls `onSelect` with the character. It is a panel: a caller places it in a
 * Popover, as Reactions places it under its add button.
 *
 * It is not a field. It holds no value and posts nothing, so it is not ColorInput or Select.
 * It is not Reactions, which is the row of emoji already chosen under a message.
 *
 * Its table names no emoji. Each emoji's button is named by the character, which a screen
 * reader reads by its name in the reader's own language. The table, the categories and the
 * keys come from the engine (`emojiPickerModel`, `roveEmojiGrid`, `roveEmojiTabs`), so every
 * framework's EmojiPicker offers the same emoji and steps the same way.
 */

/** One group of emoji the picker offers: a stable id, its name, and its emoji in order. */
export interface EmojiCategory {
  id: string
  label: string
  emojis: readonly string[]
}

/**
 * The words the picker writes itself: the name of the row of categories and the name of each
 * built-in category. Pass every key or none, so one picker never mixes two languages.
 */
export interface EmojiPickerMessages {
  categories: string
  smileys: string
  people: string
  animals: string
  food: string
  travel: string
  activities: string
  objects: string
  symbols: string
}

export interface EmojiPickerProps {
  /** The picker's name, as a group: "Choose an emoji", "Add reaction". */
  label: string
  /** The emoji a press, Enter or Space chose. */
  onSelect?: (emoji: string) => void
  /**
   * The emoji offered, in groups: a product's short list, or groups of its own. The built-in
   * table when omitted. A group with no emoji is left out, and one group shows no category row.
   */
  categories?: readonly EmojiCategory[]
  messages?: EmojiPickerMessages
}

export function EmojiPicker({ label, onSelect, categories, messages }: EmojiPickerProps) {
  const model = emojiPickerModel(categories, messages)
  const words = emojiPickerWords(messages)
  // The category shown, and the emoji of its grid that is the grid's one tab stop.
  const [shown, setShown] = useState(0)
  const [stop, setStop] = useState(0)
  const id = useId()
  const rootRef = useRef<HTMLDivElement>(null)

  const at = Math.min(shown, Math.max(0, model.length - 1))
  const category = model[at]
  const emojis = category?.emojis ?? []
  const tabStop = Math.min(stop, Math.max(0, emojis.length - 1))

  const choose = (index: number) => {
    setShown(index)
    setStop(0)
  }

  // An agent chooses an emoji as a press on it does, and only one the picker offers.
  useAgentMember({
    member: 'EmojiPicker',
    element: () => rootRef.current,
    state: () => ({ category: category?.label ?? '' }),
    actions: {
      choose: {
        argument: 'text',
        run: (emoji) => {
          if (!offersEmoji(categories, emoji)) {
            throw new Error(`"${emoji}" is not an emoji the picker offers.`)
          }
          onSelect?.(emoji)
        },
      },
    },
  })

  if (category === undefined) return null

  const tabbed = model.length > 1
  const tabId = (index: number) => `${id}-tab-${index}`

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={label}
      className={styles.root}
      {...memberAttr('EmojiPicker')}
    >
      {tabbed ? (
        <div
          role="tablist"
          aria-label={words.categories}
          className={styles.tabs}
          data-emoji-picker-part="tabs"
        >
          {model.map((each, index) => (
            <button
              key={each.id}
              id={tabId(index)}
              type="button"
              role="tab"
              aria-selected={index === at}
              aria-controls={`${id}-panel`}
              aria-label={each.label}
              tabIndex={index === at ? 0 : -1}
              className={styles.tab}
              data-emoji-picker-part="tab"
              onClick={() => choose(index)}
              onKeyDown={(event) => roveEmojiTabs(event, choose)}
            >
              {each.glyph}
            </button>
          ))}
        </div>
      ) : null}
      <div
        id={`${id}-panel`}
        role={tabbed ? 'tabpanel' : undefined}
        aria-labelledby={tabbed ? tabId(at) : undefined}
        className={styles.panel}
      >
        <div id={`${id}-title`} className={styles.title} data-emoji-picker-part="title">
          {category.label}
        </div>
        <div
          role="grid"
          aria-labelledby={`${id}-title`}
          className={styles.grid}
          data-emoji-picker-part="grid"
        >
          {emojiRows(emojis).map((row) => (
            <div key={row.key} role="row" className={styles.row}>
              {row.emojis.map((emoji, column) => {
                const index = row.key + column
                return (
                  <span key={emoji} role="gridcell" className={styles.cell}>
                    <button
                      type="button"
                      tabIndex={index === tabStop ? 0 : -1}
                      className={styles.emoji}
                      data-emoji-picker-part="emoji"
                      onClick={() => {
                        setStop(index)
                        onSelect?.(emoji)
                      }}
                      onKeyDown={(event) => roveEmojiGrid(event, setStop)}
                    >
                      {emoji}
                    </button>
                  </span>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
