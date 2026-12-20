import { applyAll, tokenTable, type Operation, type Project } from '@polymorph/project'
import { DENSITY_MULTIPLIER, SPACE_LADDER_PX, TYPE_BASE_PX } from '@polymorph/theme'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { smallProject } from '../storage/project.fixture'
import {
  baseFor,
  byFamily,
  familyPattern,
  matching,
  readColour,
  readPx,
  tokenEditor,
  tokenFollows,
  type Edited,
} from './tokens'
import { familyName, TOKEN_FAMILY_WORDS } from './words'

/**
 * Editing a token in the token table: each value an override, an assignment or a pin can set
 * becomes that override, assignment or pin, and every other token says what it follows.
 *
 * What a person types is written from numbers (`px(10)`) and from the colours the theme derives
 * for the pairing, so the tests hold no value of their own.
 */

const PAIRING = { system: 'plain', palette: 'neutral' }

function table(project: Project) {
  const result = tokenTable(project, PAIRING, REGISTRY)
  if (!result.ok) throw new Error(result.faults.map((fault) => fault.message).join(' '))
  return result.table
}

function edit(
  project: Project,
  name: string,
  text: string,
  mode: 'light' | 'dark' = 'light',
): Edited {
  const editor = tokenEditor(name)
  if (editor === undefined) throw new Error(`${name} has no editor`)
  return editor.edit(project, PAIRING, mode, text, table(project))
}

function apply(project: Project, ops: Operation[]): Project {
  const result = applyAll(project, ops, { registry: REGISTRY })
  if (!result.ok) throw new Error(result.faults.map((fault) => fault.message).join(' '))
  return result.project
}

const row = (project: Project, name: string, mode: 'light' | 'dark' = 'light') =>
  table(project)[mode].find((candidate) => candidate.name === name)

/** A token's value in the starting project. */
const value = (name: string, mode: 'light' | 'dark' = 'light') =>
  row(smallProject(), name, mode)!.value

/** A length as a person types it. */
const px = (length: number) => `${String(length)}px`
const rem = (length: number) => `${String(length / 16)}rem`

describe('reading what a person types', () => {
  it('reads a length in px or rem', () => {
    expect(readPx('12')).toBe(12)
    expect(readPx(px(12))).toBe(12)
    expect(readPx(rem(12))).toBe(12)
    expect(readPx('twelve')).toBeUndefined()
  })

  it('reads a colour as a palette pins it, in lower case, and three hex digits as six', () => {
    const page = value('--pm-text-primary')
    expect(readColour(page.toUpperCase())).toBe(page)
    const white = value('--pm-bg-app')
    expect(readColour(`#${white[1]}${white[3]}${white[5]}`)).toBe(white)
    const ring = value('--pm-border-focus')
    expect(readColour(ring)).toBe(ring)
    expect(readColour(ring.replace(/ /g, '  '))).toBe(ring)
    expect(readColour('blue')).toBeUndefined()
  })
})

describe('a length that density scales', () => {
  it('finds the base that draws a length, and the nearest lengths when none does', () => {
    expect(baseFor(8, 'standard', { min: 2, max: 128 })).toEqual({ base: 8 })
    const roomy = baseFor(19, 'comfortable', { min: 2, max: 128 })
    expect('nearest' in roomy && roomy.nearest).toEqual([18, 20])
    const found = baseFor(14, 'compact', { min: 2, max: 128 })
    expect('base' in found).toBe(true)
    if ('base' in found) {
      expect(Math.round((found.base * DENSITY_MULTIPLIER.compact) / 2) * 2).toBe(14)
    }
  })
})

describe('editing a token', () => {
  it('turns a corner size into the radius override, and the row says it comes from one', () => {
    const project = smallProject()
    const wanted = readPx(value('--pm-radius-md'))! + 2
    const edited = edit(project, '--pm-radius-md', px(wanted))
    expect(edited.ok && edited.ops).toEqual([
      { type: 'system.set', name: 'plain', path: ['overrides', 'radius', 'md'], value: wanted },
    ])
    if (!edited.ok) return
    const next = apply(project, edited.ops)
    expect(row(next, '--pm-radius-md')).toMatchObject({ value: px(wanted), source: 'override' })
  })

  it('turns a space step into the base it is drawn from at the system’s density', () => {
    const project = smallProject()
    const wanted = (SPACE_LADDER_PX[3] ?? 0) + 2
    const edited = edit(project, '--pm-space-3', px(wanted))
    expect(edited.ok && edited.ops).toEqual([
      { type: 'system.set', name: 'plain', path: ['overrides', 'space', '3'], value: wanted },
    ])
  })

  it('turns the body text size into the type base, and a heading weight into its override', () => {
    const project = smallProject()
    const size = edit(project, '--pm-text-md-size', px(TYPE_BASE_PX - 1))
    expect(size.ok && size.ops[0]).toMatchObject({
      path: ['overrides', 'type', 'base'],
      value: TYPE_BASE_PX - 1,
    })
    if (size.ok) {
      expect(row(apply(project, size.ops), '--pm-text-md-size')?.value).toBe(rem(TYPE_BASE_PX - 1))
    }
    const weight = edit(project, '--pm-display-lg-weight', '650')
    expect(weight.ok && weight.ops[0]).toMatchObject({
      path: ['overrides', 'type', 'displayWeight'],
      value: 700,
    })
    const refused = edit(project, '--pm-display-lg-weight', '600')
    expect(refused.ok).toBe(false)
  })

  it('pins a colour in the mode it is edited in', () => {
    const project = smallProject()
    const colour = value('--pm-text-secondary', 'dark')
    const edited = edit(project, '--pm-text-primary', colour, 'dark')
    expect(edited.ok && edited.ops).toEqual([
      {
        type: 'palette.set',
        name: 'neutral',
        path: ['pins', 'dark', 'text.primary'],
        value: colour,
      },
    ])
  })

  it('pins the gradient’s last stop in both modes when the palette has no gradient hue', () => {
    const project = smallProject()
    const edited = edit(project, '--pm-accent-gradient-to', value('--pm-text-secondary'))
    expect(edited.ok && edited.ops.map((op) => (op as { path: unknown }).path)).toEqual([
      ['pins', 'light', 'accent.gradientTo'],
      ['pins', 'dark', 'accent.gradientTo'],
    ])
    if (edited.ok) apply(project, edited.ops)
  })

  it('says why a value it cannot take is refused', () => {
    const project = smallProject()
    const corner = edit(project, '--pm-radius-md', px(65))
    expect(!corner.ok && corner.reason).toMatch(/from 0 to 64/)
    const plain = project.systems.plain!
    const roomy = {
      ...project,
      systems: { plain: { ...plain, axes: { ...plain.axes, density: 'comfortable' } } },
    } as Project
    const space = edit(roomy, '--pm-space-4', px(15))
    expect(!space.ok && space.reason).toMatch(
      /^At Roomy spacing, space step 4 can be \d+px or \d+px/,
    )
  })

  it('gives every token it can edit its own value back without changing what it draws', () => {
    const project = smallProject()
    const before = table(project)
    for (const mode of ['light', 'dark'] as const) {
      for (const token of before[mode]) {
        if (tokenEditor(token.name) === undefined) continue
        const edited = edit(project, token.name, token.value, mode)
        // A derived see-through line may carry an alpha finer than a pin can hold.
        if (
          !token.value.startsWith('#') &&
          token.name.includes('border') &&
          readColour(token.value) === undefined
        ) {
          expect(!edited.ok && edited.reason, token.name).toMatch(/two decimals at most/)
          continue
        }
        if (!edited.ok)
          throw new Error(`${token.name} (${mode}) = ${token.value}: ${edited.reason}`)
        const after = table(apply(project, edited.ops))
        expect(
          after[mode].find((candidate) => candidate.name === token.name)?.value,
          token.name,
        ).toBe(token.value)
      }
    }
  })

  it('says which setting a token follows when no override sets it', () => {
    expect(tokenEditor('--pm-motion-duration-fast')).toBeUndefined()
    expect(tokenFollows('--pm-motion-duration-fast')).toBe('Follows Motion. No override sets it.')
    expect(tokenEditor('--pm-bg-scrim')).toBeUndefined()
    expect(tokenFollows('--pm-bg-scrim')).toMatch(/the palette/)
  })
})

describe('searching and grouping the table', () => {
  it('matches every word typed against the name, the value, the family in words or by key and the source', () => {
    const rows = table(smallProject()).light
    expect(matching(rows, 'radius md').map((found) => found.name)).toContain('--pm-radius-md')
    expect(matching(rows, 'corners md').map((found) => found.name)).toContain('--pm-radius-md')
    expect(matching(rows, '  ').length).toBe(rows.length)
    expect(matching(rows, 'no-such-token')).toEqual([])
  })

  it('groups the rows by family in the alphabetical order of the families’ words', () => {
    const families = byFamily(table(smallProject()).light).map(([family]) => familyName(family))
    expect(families).toEqual([...families].sort((a, b) => a.localeCompare(b, 'en')))
    expect(new Set(families).size).toBe(families.length)
  })

  it('names every family the table has in words', () => {
    for (const [family] of byFamily(table(smallProject()).light)) {
      expect(TOKEN_FAMILY_WORDS[family], family).toBeDefined()
    }
    expect(familyName('bg')).toBe('Background wash')
    expect(familyName('unheard')).toBe('Unheard')
  })

  it('writes the custom properties a family holds as the patterns they share', () => {
    expect(familyPattern(['--pm-bg-app', '--pm-bg-inset', '--pm-bg-raised'])).toBe('--pm-bg-*')
    expect(familyPattern(['--pm-chip-on'])).toBe('--pm-chip-on')
    expect(familyPattern(['--pm-control-height-sm', '--pm-control-height-md'])).toBe(
      '--pm-control-height-*',
    )
    expect(
      familyPattern(['--pm-danger-bg', '--pm-danger-text', '--pm-info-bg', '--pm-info-text']),
    ).toBe('--pm-danger-*, --pm-info-*')
  })
})
