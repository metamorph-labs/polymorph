import { describe, expect, it } from 'vitest'

import { chordsWords, chordText, chordWords, keycaps, keysOf, pressed, type Keys } from './keys'

const keys = (key: string, held: Partial<Keys> = {}): Keys => ({
  key,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...held,
})

describe('pressed', () => {
  it('takes Command and Control alike, and no modifier the chord does not name', () => {
    const duplicate = { key: 'd', mod: true }
    expect(pressed(keys('d', { metaKey: true }), duplicate)).toBe(true)
    expect(pressed(keys('d', { ctrlKey: true }), duplicate)).toBe(true)
    expect(pressed(keys('d'), duplicate)).toBe(false)
    expect(pressed(keys('D', { metaKey: true, shiftKey: true }), duplicate)).toBe(false)
    expect(pressed(keys('d', { metaKey: true, altKey: true }), duplicate)).toBe(false)
  })

  it('matches a letter by the character it types, whatever the case', () => {
    const redo = { key: 'z', mod: true, shift: true }
    expect(pressed(keys('Z', { ctrlKey: true, shiftKey: true }), redo)).toBe(true)
    // AZERTY: the key that types Z sits where QWERTY has W, and the key at Z types W.
    expect(pressed(keys('z', { code: 'KeyW', ctrlKey: true, shiftKey: true }), redo)).toBe(true)
    expect(pressed(keys('w', { code: 'KeyZ', ctrlKey: true, shiftKey: true }), redo)).toBe(false)
  })

  it('matches a letter by its physical key when the key types no letter', () => {
    const block = { key: 'k', mod: true, alt: true }
    expect(pressed(keys('˚', { code: 'KeyK', metaKey: true, altKey: true }), block)).toBe(true)
    // A layout of another alphabet: the key at C types с.
    expect(pressed(keys('с', { code: 'KeyC' }), { key: 'c' })).toBe(true)
  })

  it('matches a digit typed with Shift by its physical key', () => {
    expect(pressed(keys('!', { code: 'Digit1', shiftKey: true }), { key: '1', shift: true })).toBe(
      true,
    )
    expect(pressed(keys('1', { code: 'Digit1' }), { key: '1', shift: true })).toBe(false)
  })

  it('takes a symbol with or without Shift where the chord says either', () => {
    const help = { key: '?', shift: 'either' as const }
    expect(pressed(keys('?', { shiftKey: true }), help)).toBe(true)
    expect(pressed(keys('?'), help)).toBe(true)
    expect(pressed(keys('/'), help)).toBe(false)
  })

  it('takes any key of a set', () => {
    const nudge = { key: 'arrows', alt: true }
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
      expect(pressed(keys(key, { altKey: true }), nudge), key).toBe(true)
    }
    expect(pressed(keys('ArrowUp', { altKey: true }), { key: 'left-right', alt: true })).toBe(false)
    expect(pressed(keys('q'), { key: 'letters' })).toBe(true)
  })

  it('is pressed by the keys it says it is pressed by', () => {
    const chords = [
      { key: 'k', mod: true },
      { key: 'z', mod: true, shift: true },
      { key: 'arrows', alt: true, shift: true },
      { key: '1', shift: true },
      { key: 'Delete' },
      { key: ' ' },
      { key: 'Enter', mod: true },
    ]
    for (const chord of chords) {
      expect(pressed(keysOf(chord, true), chord), chordText(chord, true)).toBe(true)
      expect(pressed(keysOf(chord, false), chord), chordText(chord, false)).toBe(true)
    }
    expect(keysOf({ key: 'z', mod: true }, true)).toMatchObject({ metaKey: true, ctrlKey: false })
    expect(keysOf({ key: 'z', mod: true }, false)).toMatchObject({ metaKey: false, ctrlKey: true })
  })
})

describe('how a key is written', () => {
  it('draws the modifiers in the order each system writes them', () => {
    const chord = { key: 'e', mod: true, shift: true }
    expect(keycaps(chord, true)).toEqual(['⇧', '⌘', 'E'])
    expect(keycaps(chord, false)).toEqual(['Ctrl', 'Shift', 'E'])
    expect(keycaps({ key: 'k', mod: true, alt: true }, true)).toEqual(['⌥', '⌘', 'K'])
    expect(keycaps({ key: 'k', mod: true, alt: true }, false)).toEqual(['Ctrl', 'Alt', 'K'])
    expect(chordText(chord, true)).toBe('⇧⌘E')
    expect(chordText(chord, false)).toBe('Ctrl+Shift+E')
  })

  it('names the keys with no letter on their cap', () => {
    expect(keycaps({ key: ' ' }, true)).toEqual(['Space'])
    expect(keycaps({ key: 'Escape' }, false)).toEqual(['Esc'])
    expect(keycaps({ key: 'arrows', alt: true }, true)).toEqual(['⌥', '↑↓←→'])
    expect(keycaps({ key: '?', shift: 'either' }, true)).toEqual(['?'])
  })

  it('says a key in words that hold on every computer', () => {
    expect(chordWords({ key: 'z', mod: true, shift: true })).toBe(
      'Command or Control with Shift and Z',
    )
    expect(chordWords({ key: 'ArrowUp', alt: true })).toBe('Option or Alt with the up arrow')
    expect(chordWords({ key: 'arrows' })).toBe('The arrow keys')
    expect(chordsWords([{ key: 'Delete' }, { key: 'Backspace' }])).toBe('Delete or Backspace')
    expect(
      chordsWords([
        { key: 'z', mod: true, shift: true },
        { key: 'y', mod: true },
      ]),
    ).toBe('Command or Control with Shift and Z, or with Y')
    expect(chordsWords([{ key: '+', shift: 'either' }, { key: '=' }])).toBe('+ or =')
    expect(chordsWords([{ key: 'ContextMenu' }, { key: 'F10', shift: true }])).toBe(
      'The context menu key, or Shift with F10',
    )
  })
})
