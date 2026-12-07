import { describe, expect, it } from 'vitest'

import { emojiPickerModel } from '../../engine/src/conventions/emoji'
import { swiftEmojiSource } from './contracts'
import { emojiTable } from './emoji'
import { kotlinEmojiSource } from './kotlin'

/**
 * EmojiPicker's built-in table as the native members read it (`Emoji.swift`, `Emoji.kt`): the
 * engine's, read back through its own model. The freshness law in `contracts.test.ts` and
 * `kotlin.test.ts` holds the files on disk to what these write.
 */
describe('the built-in emoji the native members read', () => {
  it('hold every category the engine offers, in its order, with its glyph and its emoji', () => {
    const table = emojiTable()
    expect(table.map((category) => category.id)).toEqual([
      'smileys',
      'people',
      'animals',
      'food',
      'travel',
      'activities',
      'objects',
      'symbols',
    ])
    expect(table).toEqual(
      emojiPickerModel().map(({ id, glyph, emojis }) => ({ id, glyph, emojis: [...emojis] })),
    )
    expect(table.flatMap((category) => category.emojis)).toHaveLength(1368)
  })

  it('are written whole into Emoji.swift and Emoji.kt', () => {
    const swift = swiftEmojiSource()
    const kotlin = kotlinEmojiSource()
    expect(swift).toContain('enum PMEmojiTable {')
    expect(swift).toContain('    ("smileys", "😀", [')
    expect(kotlin).toContain(
      'internal val PMEmojiTable: List<Triple<String, String, List<String>>> = listOf(',
    )
    expect(kotlin).toContain('    Triple("smileys", "😀", listOf(')
    for (const emoji of emojiTable().flatMap((category) => category.emojis)) {
      expect(swift).toContain(`"${emoji}"`)
      expect(kotlin).toContain(`"${emoji}"`)
    }
    for (const file of [swift, kotlin]) {
      for (const line of file.split('\n')) expect(line.length).toBeLessThanOrEqual(100)
    }
  })
})
