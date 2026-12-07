/**
 * EmojiPicker's built-in table for the native members (`design/components/emoji-picker.md`),
 * read from the engine's (`packages/engine/src/conventions/emoji.ts`) through its own model, so
 * a SwiftUI or Compose picker offers the categories, the tab glyphs and the emoji the web's
 * offers, in its order. `pnpm native:contracts` writes them into `Emoji.swift` and `Emoji.kt`,
 * and its freshness law fails when the engine's table changes and they do not.
 *
 * The engine keeps the table inside its module, so it is read back by asking the model for the
 * built-in categories (`emojiPickerModel` with no categories of the caller's). The names it gives
 * them are its English defaults, which the native members take from `PMStrings` or the app's
 * `messages` instead, so only each category's key, glyph and emoji are written.
 */

import { emojiPickerModel } from '../../engine/src/conventions/emoji'

/** One built-in category as the native members read it. */
export interface EmojiTableCategory {
  /** The key the category's name has in `EmojiPickerMessages`: `smileys`. */
  readonly id: string
  /** The emoji its tab shows. */
  readonly glyph: string
  /** Its emoji, in the order they are drawn. */
  readonly emojis: readonly string[]
}

/** The engine's built-in categories, in its order, each with its glyph and its emoji. */
export function emojiTable(): EmojiTableCategory[] {
  return emojiPickerModel().map(({ id, glyph, emojis }) => ({ id, glyph, emojis: [...emojis] }))
}
