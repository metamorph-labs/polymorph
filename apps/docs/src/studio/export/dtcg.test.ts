import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  composeTheme,
  parsePalette,
  parseSystem,
  resolveTheme,
  type Palette,
  type System,
} from '@polymorph/theme'
import { describe, expect, it } from 'vitest'

import { checkDesignTokens, designTokens, EXTENSION } from './dtcg'

/**
 * The tokens file Studio exports is read as the Design Tokens Community Group format's 2025.10
 * draft reads it, for every house system with every house palette: each token has a type the
 * format defines, each value is of its type, and each alias reaches a token of the same type. The
 * checker is shown to catch each kind of fault it looks for.
 */

const DESIGN = join(import.meta.dirname, '../../../../../design')
const read = <T>(folder: string, parse: (json: unknown) => T): T[] =>
  readdirSync(join(DESIGN, folder))
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => parse(JSON.parse(readFileSync(join(DESIGN, folder, file), 'utf8'))))

const SYSTEMS: System[] = read('systems', parseSystem)
const PALETTES: Palette[] = read('palettes', parsePalette)

const tokensOf = (system: System, palette: Palette) =>
  designTokens(resolveTheme(composeTheme(system, palette)))

/** A token at a dotted path of the file. */
function at(file: Record<string, unknown>, path: string): Record<string, unknown> {
  return path
    .split('.')
    .reduce<Record<string, unknown>>((node, name) => node[name] as Record<string, unknown>, file)
}

describe('designTokens', () => {
  it('writes a file the format accepts for every house pairing', () => {
    let checked = 0
    const faults: string[] = []
    for (const system of SYSTEMS) {
      for (const palette of PALETTES) {
        let file: Record<string, unknown>
        try {
          file = tokensOf(system, palette)
        } catch {
          // A pairing the theme refuses has no tokens to write.
          continue
        }
        checked += 1
        faults.push(
          ...checkDesignTokens(file).map((fault) => `${system.name}/${palette.name}: ${fault}`),
        )
      }
    }
    expect(faults).toEqual([])
    expect(checked).toBeGreaterThanOrEqual(SYSTEMS.length * 2)
  })

  it('writes aliases where a token is another, and the values a tool reads', () => {
    const plain = SYSTEMS.find((system) => system.name === 'plain')!
    const neutral = PALETTES.find((palette) => palette.name === 'neutral')!
    const file = tokensOf(plain, neutral)
    expect(at(file, 'radius.control')).toEqual({ $type: 'dimension', $value: '{radius.md}' })
    expect(at(file, 'radius.md')).toEqual({ $type: 'dimension', $value: { value: 8, unit: 'px' } })
    expect(at(file, 'text.md.family')).toEqual({ $type: 'fontFamily', $value: '{font.body}' })
    expect(at(file, 'text.md.size')).toEqual({
      $type: 'dimension',
      $value: { value: 1, unit: 'rem' },
    })
    expect(at(file, 'font.mono')).toEqual({
      $type: 'fontFamily',
      $value: ['Geist Mono', 'monospace'],
    })
    expect(at(file, 'light.color.bg.app')).toEqual({
      $type: 'color',
      $value: { colorSpace: 'srgb', components: [1, 1, 1], alpha: 1, hex: `#${'ff'.repeat(3)}` },
    })
    expect(at(file, 'light.shell.topbar.bg').$value).toBe('{light.color.bg.surface}')
    expect(at(file, 'motion.easing.standard')).toEqual({
      $type: 'cubicBezier',
      $value: [0.4, 0, 0.2, 1],
    })
    expect((file.$extensions as Record<string, { system: string }>)[EXTENSION]!.system).toBe(
      'plain',
    )
  })

  it('writes a member exception as an alias to the step it takes', () => {
    const plain = SYSTEMS.find((system) => system.name === 'plain')!
    const neutral = PALETTES.find((palette) => palette.name === 'neutral')!
    const system = parseSystem({
      ...plain,
      overrides: {
        ...plain.overrides,
        exceptions: [
          { component: 'card', family: 'radius', class: 'surface', step: 'pill', because: 'Soft.' },
        ],
      },
    })
    const file = tokensOf(system, neutral)
    expect(at(file, 'member.card.radius.surface')).toEqual({
      $type: 'dimension',
      $value: '{radius.pill}',
    })
    expect(checkDesignTokens(file)).toEqual([])
  })

  it('writes the same file for the same pairing', () => {
    const [system] = SYSTEMS
    const [palette] = PALETTES
    expect(JSON.stringify(tokensOf(system!, palette!))).toBe(
      JSON.stringify(tokensOf(system!, palette!)),
    )
  })
})

describe('checkDesignTokens', () => {
  const colour = { colorSpace: 'srgb', components: [0, 0, 0], alpha: 1 }

  it('accepts a type its group states, and an alias to a group’s $root', () => {
    expect(
      checkDesignTokens({
        space: {
          $type: 'dimension',
          $root: { $value: { value: 4, unit: 'px' } },
          lg: { $value: '{space}' },
        },
      }),
    ).toEqual([])
  })

  it('names a token with no type, a type the format lacks and a value of the wrong type', () => {
    expect(checkDesignTokens({ a: { $value: 1 } })).toEqual([
      'a: it has no type, its own or its group’s',
    ])
    expect(checkDesignTokens({ a: { $type: 'length', $value: 1 } })[0]).toBe(
      'a: `length` is no type of the format',
    )
    expect(
      checkDesignTokens({ a: { $type: 'dimension', $value: { value: 1, unit: 'em' } } }),
    ).toEqual(['a: a dimension is a number with the unit `px` or `rem`'])
    expect(
      checkDesignTokens({ a: { $type: 'color', $value: { ...colour, components: [0, 0, 2] } } }),
    ).toEqual(['a: an sRGB component is a number from 0 to 1'])
  })

  it('names an alias to nothing, to another type, and aliases in a circle', () => {
    expect(checkDesignTokens({ a: { $type: 'number', $value: '{b}' } })).toEqual([
      'a: `{b}` names no token',
    ])
    expect(
      checkDesignTokens({
        a: { $type: 'number', $value: '{b}' },
        b: { $type: 'color', $value: colour },
      }),
    ).toEqual(['a: it is a number, and `{b}` is a color'])
    const circle = checkDesignTokens({
      a: { $type: 'number', $value: '{b}' },
      b: { $type: 'number', $value: '{a}' },
    })
    expect(circle.some((fault) => fault.includes('go round in a circle'))).toBe(true)
  })

  it('names a bad name, a child of a token and a property the format lacks', () => {
    expect(checkDesignTokens({ 'a.b': { $type: 'number', $value: 1 } })).toContain(
      'the file: the name `a.b` holds `{`, `}` or `.`',
    )
    expect(checkDesignTokens({ a: { $type: 'number', $value: 1, b: { $value: 2 } } })).toContain(
      'a: a token holds no child, and this one holds `b`',
    )
    expect(checkDesignTokens({ a: { $type: 'number', $value: 1, $unit: 'px' } })).toContain(
      'a: `$unit` is no property of a token',
    )
  })

  it('reads the parts of a shadow and a gradient', () => {
    expect(
      checkDesignTokens({
        c: { $type: 'color', $value: colour },
        s: {
          $type: 'shadow',
          $value: {
            color: '{c}',
            offsetX: { value: 0, unit: 'px' },
            offsetY: '{c}',
            blur: { value: 1, unit: 'px' },
            spread: { value: 0, unit: 'px' },
          },
        },
        g: { $type: 'gradient', $value: [{ color: '{c}', position: 'start' }] },
      }),
    ).toEqual([
      's[0].offsetY: a dimension is wanted, and `{c}` is a color',
      'g[0].position: is a number',
    ])
  })
})
