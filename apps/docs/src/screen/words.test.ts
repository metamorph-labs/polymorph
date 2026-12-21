import { describe, expect, it } from 'vitest'

import { LONGER_BY, longerWords, thaiWidth, thaiWords } from './words'

/**
 * The words views write a screen's text in: longer and accented, as English grows in another
 * language, or in Thai, with no spaces between words.
 */

const letters = (text: string) => [...text.normalize('NFC')].filter((c) => /\p{L}/u.test(c)).length

describe('longer words', () => {
  it('writes each word about 40% longer, accented, between brackets that show where it ends', () => {
    expect(longerWords('Save')).toBe('[Šååvéé]')
    const sentence = 'Changes here apply to every screen'
    const longer = longerWords(sentence)
    expect(longer.startsWith('[')).toBe(true)
    expect(longer.endsWith(']')).toBe(true)
    const grown = letters(longer) / letters(sentence)
    expect(grown).toBeGreaterThan(1 + LONGER_BY - 0.1)
    expect(grown).toBeLessThan(1 + LONGER_BY + 0.1)
    // The words stay readable: each is its own letters with some said longer.
    expect(longer.normalize('NFD').replace(/\p{M}/gu, '')).toMatch(/^\[Chaa+nge+s/)
  })

  it('keeps the space around a text and every number, and leaves a text with no letters', () => {
    expect(longerWords('  Save ')).toBe('  [Šååvéé] ')
    expect(longerWords('40,000 events')).toMatch(/^\[40,000 /)
    expect(longerWords('$0.04')).toBe('$0.04')
    expect(longerWords('   ')).toBe('   ')
  })
})

describe('Thai', () => {
  it('writes each word as a Thai word of about its width, with no space between words', () => {
    const thai = thaiWords('Changes here apply to every screen')
    expect(thai).toMatch(/^[\u0E00-\u0E7F]+$/)
    expect(thai).not.toContain(' ')
    // The same word is the same Thai word each time, so a screen reads the same when drawn again.
    expect(thaiWords('Save')).toBe(thaiWords('Save'))
    expect(thaiWords('Save and close')).toContain(thaiWords('Save'))
  })

  it('keeps numbers and punctuation, and the space beside them', () => {
    const thai = thaiWords('Seats: 24, then $12 each.')
    expect(thai).toMatch(/: 24, /)
    expect(thai).toMatch(/\$12 /)
    expect(thai.endsWith('.')).toBe(true)
  })

  it('counts a Thai word’s width without the marks above and below its letters', () => {
    expect(thaiWidth('ที่')).toBe(1)
    expect(thaiWidth('เปิด')).toBe(3)
  })
})

describe('a word that is data', () => {
  it('is left as it is: an address, a link, and a number with its unit', () => {
    expect(longerWords('Mail ana@meter.example today')).toMatch(/ ana@meter\.example /)
    expect(longerWords('See https://meter.example')).toMatch(/ https:\/\/meter\.example\]$/)
    expect(longerWords('1.2M events')).toMatch(/^\[1\.2M /)
    const thai = thaiWords('Mail ana@meter.example today, 48.2k sessions')
    expect(thai).toContain(' ana@meter.example ')
    expect(thai).toContain(' 48.2k ')
    // Every other word is Thai.
    expect(thai.replace('ana@meter.example', '').replace('48.2k', '')).not.toMatch(/[A-Za-z]/)
  })
})
