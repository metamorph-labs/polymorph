import { resolve } from 'node:path'

import { loadRegistry } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import { PROJECT_FORMAT, proposeTheme as fromRoot } from './index'
import { proposeTheme, type HouseCatalogue, type ReadWord } from './propose'

/**
 * The theme proposer, as the project core holds it: a function of the words and the catalogue it
 * is handed, which a page calls with the registry it loaded and the MCP server with the one it
 * built. `packages/mcp/src/tools.test.ts` holds the table's meaning through `propose_theme`; this
 * file holds what the move to a browser-safe core promises, and the reading of each word.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const house: HouseCatalogue = loadRegistry(ROOT).theme

/** The catalogue as a page has it: the registry's JSON, parsed. */
const loaded = JSON.parse(JSON.stringify(house)) as HouseCatalogue

/** Each piece's text and reading, in the order written. */
const readings = (words: readonly ReadWord[]) => words.map(({ text, reading }) => [text, reading])

describe('the proposer in the project core', () => {
  it('names the project format', () => {
    expect(PROJECT_FORMAT).toBe('polymorph-project/1')
  })

  it('answers from the catalogue it is handed, as JSON a page loaded or the registry a server built', () => {
    for (const intent of [
      'calm, editorial, warm paper for Ledger',
      'denser and cooler geometry=sharp',
      'teal and coral, rounded friendly type, cream background',
    ]) {
      expect(proposeTheme(loaded, { intent }), intent).toEqual(proposeTheme(house, { intent }))
    }
  })

  it('reads only the catalogue’s axes, systems and palettes', () => {
    const narrow: HouseCatalogue = {
      axes: house.axes.map(({ name, values }) => ({ name, values })),
      systems: house.systems.map(({ name, axes, fonts, defaultPalette, defaultMode, kind }) => ({
        name,
        axes,
        fonts: fonts.map(({ family, roles }) => ({ family, roles })),
        defaultPalette,
        defaultMode,
        kind,
      })),
      palettes: house.palettes.map(
        ({ name, accentHue, gradientHue, neutralHue, neutralTint, chromaBudget }) => ({
          name,
          accentHue,
          ...(gradientHue === undefined ? {} : { gradientHue }),
          ...(neutralHue === undefined ? {} : { neutralHue }),
          neutralTint,
          chromaBudget,
        }),
      ),
    }
    const intent = 'bolder, glassy, Nunito body, hot pink'
    expect(proposeTheme(narrow, { intent })).toEqual(proposeTheme(house, { intent }))
  })

  it('is the same function from the package’s root', () => {
    expect(fromRoot).toBe(proposeTheme)
  })

  it('refuses a catalogue with no systems, rather than inventing one', () => {
    expect(() =>
      proposeTheme({ axes: house.axes, systems: [], palettes: [] }, { intent: '' }),
    ).toThrow('no systems')
  })
})

describe('which words a proposal read', () => {
  it('marks each piece of the intent, in the order written', () => {
    const answer = proposeTheme(house, {
      intent: 'calm and slightly zesty, editorial, for Ledger',
    })
    expect(readings(answer.words)).toEqual([
      ['calm', 'read'],
      ['and', 'ignored'],
      ['slightly', 'unread'],
      ['zesty', 'unknown'],
      ['editorial', 'read'],
      ['for Ledger', 'name'],
    ])
    // The pieces the table read and could not apply are the ones `unread` explains, and the ones
    // it does not know are the rest of `unmapped`.
    expect(answer.unmapped).toEqual(['slightly', 'zesty'])
    expect(answer.unread.map(({ word }) => word)).toEqual(['slightly'])
  })

  it('reads words that go together as one piece', () => {
    const answer = proposeTheme(house, {
      intent: 'hot pink, bold headings, Baloo 2 body, pill buttons, cream background',
    })
    expect(readings(answer.words)).toEqual([
      ['hot pink', 'read'],
      ['bold headings', 'read'],
      ['Baloo 2 body', 'read'],
      ['pill buttons', 'read'],
      ['cream background', 'read'],
    ])
  })

  it('marks a mood of type and its noun where each stands', () => {
    const answer = proposeTheme(house, { intent: 'rounded friendly type' })
    expect(readings(answer.words)).toEqual([
      ['rounded', 'read'],
      ['friendly', 'read'],
      ['type', 'read'],
    ])
  })

  it('marks an exact value the catalogue lacks, a colour with no hue and a face it does not measure', () => {
    const answer = proposeTheme(house, {
      intent: 'geometry=pillowy density=compact grey, handwritten type, Papyrus font',
    })
    expect(readings(answer.words)).toEqual([
      ['geometry=pillowy', 'unread'],
      ['density=compact', 'read'],
      ['grey', 'unread'],
      ['handwritten', 'unread'],
      ['type', 'unread'],
      ['Papyrus font', 'unread'],
    ])
  })

  it('gives each piece the place it has in the intent', () => {
    const intent = 'Make it calmer — #1f4fd8, Geist   Mono code; very airy.'
    const answer = proposeTheme(house, { intent })
    for (const word of answer.words) {
      expect(intent.slice(word.start, word.end)).toBe(word.text)
    }
    const starts = answer.words.map(({ start }) => start)
    expect(starts).toEqual([...starts].sort((a, b) => a - b))
    answer.words.slice(1).forEach((word, index) => {
      expect(word.start).toBeGreaterThanOrEqual(answer.words[index]?.end ?? 0)
    })
    expect(readings(answer.words)).toEqual([
      ['Make', 'ignored'],
      ['it', 'ignored'],
      ['calmer', 'read'],
      ['#1f4fd8', 'read'],
      ['Geist   Mono code', 'read'],
      ['very', 'unread'],
      ['airy', 'read'],
    ])
  })

  it('marks every word of the product’s name, and the word that introduces it, as one piece', () => {
    const answer = proposeTheme(house, { intent: 'a calm theme called “Night Owl Ledger”' })
    expect(readings(answer.words)).toEqual([
      ['a', 'ignored'],
      ['calm', 'read'],
      ['theme', 'ignored'],
      ['called “Night Owl Ledger', 'name'],
    ])
  })
})
