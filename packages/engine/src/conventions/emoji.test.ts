import { describe, expect, it } from 'vitest'

import {
  EMOJI_COLUMNS,
  emojiGridStep,
  emojiPickerModel,
  emojiPickerWords,
  emojiRows,
  emojiTabStep,
  offersEmoji,
} from './emoji'

/**
 * The model every framework's EmojiPicker draws (`design/components/emoji-picker.md`).
 * The members' own tests press and arrow through it in a browser; these pin
 * the table, the categories and the steps themselves.
 */

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' })
const builtIn = emojiPickerModel()
const every = builtIn.flatMap((category) => category.emojis)

describe('the built-in table', () => {
  it('has eight categories in CLDR order, named by the English defaults', () => {
    expect(builtIn.map((category) => category.id)).toEqual([
      'smileys',
      'people',
      'animals',
      'food',
      'travel',
      'activities',
      'objects',
      'symbols',
    ])
    expect(builtIn.map((category) => category.label)).toEqual([
      'Smileys and emotion',
      'People and body',
      'Animals and nature',
      'Food and drink',
      'Travel and places',
      'Activities',
      'Objects',
      'Symbols and flags',
    ])
    expect(every.slice(0, 3)).toEqual(['😀', '😃', '😄'])
  })

  it('holds each emoji once, each one grapheme', () => {
    expect(every).toHaveLength(1368)
    expect(new Set(every).size).toBe(every.length)
    for (const emoji of every) expect([...graphemes.segment(emoji)]).toHaveLength(1)
  })

  it('holds no skin tone, no gendered sequence and no country flag', () => {
    const codes = every.map((emoji) => [...emoji].map((char) => char.codePointAt(0) ?? 0))
    const tone = (code: number) => code >= 0x1f3fb && code <= 0x1f3ff
    const regional = (code: number) => code >= 0x1f1e6 && code <= 0x1f1ff
    expect(codes.filter((points) => points.some(tone))).toEqual([])
    expect(codes.filter((points) => points.some(regional))).toEqual([])
    const gendered = codes.filter(
      (points) =>
        points.length > 1 &&
        points.some((code) => [0x2640, 0x2642, 0x1f468, 0x1f469].includes(code)),
    )
    expect(gendered).toEqual([])
    // The person's own forms stay.
    expect(every).toEqual(expect.arrayContaining(['🙋', '🧑‍💻', '👨', '👩', '🏳️‍🌈']))
  })

  it('holds nothing past Emoji 13.1', () => {
    // 🫠 (melting face) and 🫶 (heart hands) are Emoji 14.0; 🥲 and ❤️‍🔥 are 13.0 and 13.1.
    expect(offersEmoji(undefined, '🫠')).toBe(false)
    expect(offersEmoji(undefined, '🫶')).toBe(false)
    expect(offersEmoji(undefined, '🥲')).toBe(true)
    expect(offersEmoji(undefined, '❤️‍🔥')).toBe(true)
  })

  it('writes each emoji whose text form is the default with its emoji presentation selector', () => {
    expect(every).toEqual(expect.arrayContaining(['❤️', '☺️', '©️', '✈️']))
    expect(every).not.toContain('❤')
  })

  it('shows on each tab an emoji of its own category', () => {
    for (const category of builtIn) expect(category.emojis).toContain(category.glyph)
  })

  it('names the categories in the words it is given', () => {
    const german = { ...emojiPickerWords(), smileys: 'Smileys und Emotionen' }
    expect(emojiPickerModel(undefined, german)[0]?.label).toBe('Smileys und Emotionen')
  })
})

describe("a caller's categories", () => {
  it('replace the table, leave out an empty one and an emoji listed twice, and show their first emoji', () => {
    const model = emojiPickerModel([
      { id: 'quick', label: 'Quick', emojis: ['👍', '🎉', '👍', '👀'] },
      { id: 'none', label: 'None', emojis: [] },
    ])
    expect(model).toEqual([
      { id: 'quick', label: 'Quick', emojis: ['👍', '🎉', '👀'], glyph: '👍' },
    ])
    expect(offersEmoji([{ id: 'quick', label: 'Quick', emojis: ['👍'] }], '👍')).toBe(true)
    expect(offersEmoji([{ id: 'quick', label: 'Quick', emojis: ['👍'] }], '😀')).toBe(false)
  })
})

describe('emojiRows', () => {
  it('cuts a category into rows of eight, the last one short', () => {
    const rows = emojiRows(Array.from({ length: 19 }, (_, at) => String(at)))
    expect(EMOJI_COLUMNS).toBe(8)
    expect(rows.map((row) => row.emojis.length)).toEqual([8, 8, 3])
    expect(rows.map((row) => row.key)).toEqual([0, 8, 16])
  })
})

describe('emojiGridStep', () => {
  // Nineteen emoji: rows 0–7, 8–15 and 16–18.
  const step = (key: string, at: number, direction: 'ltr' | 'rtl' = 'ltr', control = false) =>
    emojiGridStep(key, at, 19, direction, control)

  it('moves along the reading direction, on past the end of a row, and stops at the ends', () => {
    expect(step('ArrowRight', 0)).toBe(1)
    expect(step('ArrowRight', 7)).toBe(8)
    expect(step('ArrowLeft', 8)).toBe(7)
    expect(step('ArrowRight', 18)).toBe(18)
    expect(step('ArrowLeft', 0)).toBe(0)
    expect(step('ArrowLeft', 0, 'rtl')).toBe(1)
    expect(step('ArrowRight', 1, 'rtl')).toBe(0)
  })

  it('moves a row with Up and Down, to the last emoji below a short row, and stops at the ends', () => {
    expect(step('ArrowDown', 2)).toBe(10)
    expect(step('ArrowDown', 10)).toBe(18)
    expect(step('ArrowDown', 9)).toBe(17)
    expect(step('ArrowDown', 17)).toBe(17)
    expect(step('ArrowUp', 17)).toBe(9)
    expect(step('ArrowUp', 3)).toBe(3)
  })

  it('moves to the ends of the row with Home and End, and of the grid with Control', () => {
    expect(step('Home', 11)).toBe(8)
    expect(step('End', 11)).toBe(15)
    expect(step('End', 17)).toBe(18)
    expect(step('Home', 11, 'ltr', true)).toBe(0)
    expect(step('End', 3, 'ltr', true)).toBe(18)
  })

  it('takes no other key, and no arrow with Control', () => {
    expect(step('PageDown', 3)).toBeUndefined()
    expect(step('a', 3)).toBeUndefined()
    expect(step('ArrowRight', 3, 'ltr', true)).toBeUndefined()
  })
})

describe('emojiTabStep', () => {
  it('moves along the reading direction, wraps at the ends, and goes to either end', () => {
    expect(emojiTabStep('ArrowRight', 0, 8, 'ltr')).toBe(1)
    expect(emojiTabStep('ArrowRight', 7, 8, 'ltr')).toBe(0)
    expect(emojiTabStep('ArrowLeft', 0, 8, 'ltr')).toBe(7)
    expect(emojiTabStep('ArrowLeft', 0, 8, 'rtl')).toBe(1)
    expect(emojiTabStep('Home', 5, 8, 'ltr')).toBe(0)
    expect(emojiTabStep('End', 5, 8, 'ltr')).toBe(7)
    expect(emojiTabStep('ArrowDown', 5, 8, 'ltr')).toBeUndefined()
  })
})
