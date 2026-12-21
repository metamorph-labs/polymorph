import { describe, expect, it } from 'vitest'

import { matchesQuery, wordsOf } from './words'

describe('wordsOf', () => {
  it('splits text into lower-case words without accents, and each symbol on its own', () => {
    expect(wordsOf('Show “Café” beside it')).toEqual(['show', '“', 'cafe', '”', 'beside', 'it'])
    expect(wordsOf('⇧⌘E')).toEqual(['⇧', '⌘', 'e'])
  })
})

describe('matchesQuery', () => {
  const duplicate = ['Duplicate the selected frames', 'On the canvas', 'copy']

  it('finds a command by the starts of its words, in any order', () => {
    expect(matchesQuery('dup', duplicate)).toBe(true)
    expect(matchesQuery('frame dup', duplicate)).toBe(true)
    expect(matchesQuery('COPY', duplicate)).toBe(true)
    expect(matchesQuery('canvas copy', duplicate)).toBe(true)
  })

  it('needs every word typed', () => {
    expect(matchesQuery('dup screen', duplicate)).toBe(false)
    expect(matchesQuery('licate', duplicate)).toBe(false)
  })

  it('matches everything while nothing but punctuation is typed', () => {
    expect(matchesQuery('', duplicate)).toBe(true)
    expect(matchesQuery('  ', duplicate)).toBe(true)
    expect(matchesQuery('zoom-in', ['Zoom in'])).toBe(true)
  })

  it('finds a key by its symbols', () => {
    expect(matchesQuery('⌘ d', ['⌘D'])).toBe(true)
    expect(matchesQuery('⇧', ['⌘D'])).toBe(false)
  })
})
