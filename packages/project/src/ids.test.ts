import { describe, expect, it } from 'vitest'

import {
  assignIds,
  ID_PATTERN,
  ID_PREFIXES,
  idMaker,
  idsOf,
  isId,
  matchBlockIds,
  matchIds,
  newId,
  type IdKind,
} from './ids'
import type { Screen, ScreenElement } from './model'
import { readJson, seeded, starter, WELCOME } from './project.fixture'
import { nodesOf } from './tree'

/**
 * Lasting ids: how they are made, and the laws of matching a screen edited outside Studio to the
 * version before it.
 */

/** A value with every `id` taken out, as an agent that drops them writes it. */
function stripped<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripped) as T
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== 'id')
        .map(([key, item]) => [key, stripped(item)]),
    ) as T
  }
  return value
}

/** Each node's id with what it is, in document order. */
const idsBy = (screen: Screen) =>
  nodesOf(screen.root).map(({ node }) => [
    'component' in node ? `${node.component} ${JSON.stringify(node.props ?? {})}` : node.$block,
    node.id,
  ])

const SETTINGS = (): Screen => {
  const make = idMaker(new Set(), seeded(11))
  const screen = readJson('design/screens/settings.json') as Screen
  return matchIds(undefined, { ...screen, id: make('screen') }, { random: seeded(11) })
}

describe('making an id', () => {
  it('writes a kind’s prefix and eight base-36 characters, for every kind', () => {
    for (const kind of Object.keys(ID_PREFIXES) as IdKind[]) {
      const id = newId(kind)
      expect(id).toMatch(ID_PATTERN)
      expect(isId(id, kind)).toBe(true)
      expect(id.startsWith(`${ID_PREFIXES[kind]}_`)).toBe(true)
    }
  })

  it('repeats for a seed and never repeats an id a maker has made', () => {
    expect(newId('element', seeded(3))).toBe(newId('element', seeded(3)))
    const taken = new Set<string>()
    const make = idMaker(taken, seeded(5))
    const made = Array.from({ length: 5000 }, () => make('element'))
    expect(new Set(made).size).toBe(5000)
    expect(taken.size).toBe(5000)
  })

  it('draws again a byte that would favour a digit', () => {
    let calls = 0
    const id = newId('element', (bytes) => {
      calls += 1
      // 252 and above would make the first four digits likelier than the rest.
      return bytes.fill(calls === 1 ? 255 : 1)
    })
    expect(id).toBe('n_11111111')
    expect(calls).toBe(2)
  })

  it('tells an id of a kind from one of another and from no id', () => {
    expect(isId('n_abc12345')).toBe(true)
    expect(isId('n_abc12345', 'screen')).toBe(false)
    for (const value of [
      'n_ABC12345',
      'n_abc1234',
      'n_abc123456',
      '_abc12345',
      'n-abc12345',
      7,
      null,
    ]) {
      expect(isId(value)).toBe(false)
    }
  })
})

describe('giving ids to what lacks them', () => {
  it('fills every missing id in a project, unique in it, and keeps the rest', () => {
    const project = starter()
    const before = idsOf(project)
    const screen = project.screens['scr_welcome0'] as Screen
    project.screens['scr_welcome0'] = { ...screen, root: stripped(screen.root) }
    delete (project.screens['scr_welcome0']!.states![0] as { id?: string }).id
    project.blocks['blk_help0000']!.root = stripped(project.blocks['blk_help0000']!.root)
    const filled = assignIds(project, seeded(9))
    const ids = [...idsOf(filled)]
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.length).toBe(before.size)
    for (const { node } of nodesOf(filled.screens['scr_welcome0']!.root))
      expect(isId(node.id)).toBe(true)
    expect(filled.screens['scr_settings']).toBe(project.screens['scr_settings'] ?? null)
    expect(isId(filled.screens['scr_welcome0']!.states![0]!.id, 'state')).toBe(true)
  })
})

describe('matching a screen edited outside Studio', () => {
  it('keeps every id of an unchanged screen', () => {
    const screen = SETTINGS()
    expect(matchIds(screen, structuredClone(screen))).toEqual(screen)
  })

  it('keeps every id when one element moves with its id', () => {
    const screen = SETTINGS()
    const moved = structuredClone(screen)
    const groups = moved.root.children as ScreenElement[]
    const [row] = (groups[0]!.children as ScreenElement[]).splice(1, 1)
    ;(groups[1]!.children as ScreenElement[]).unshift(row!)
    const matched = matchIds(screen, moved)
    expect(matched).toEqual(moved)
    expect(new Set(idsBy(matched).map(([, id]) => id))).toEqual(
      new Set(idsBy(screen).map(([, id]) => id)),
    )
  })

  it('keeps every id when an agent drops them all and reorders a parent’s children', () => {
    const screen = SETTINGS()
    const edited = stripped(structuredClone(screen))
    const rows = (edited.root.children as ScreenElement[])[0]!.children as ScreenElement[]
    rows.reverse()
    const matched = matchIds(screen, edited)
    const byContent = new Map(idsBy(screen) as [string, string][])
    for (const [what, id] of idsBy(matched)) expect(id).toBe(byContent.get(what as string))
    expect(matched.id).toBe(screen.id)
  })

  it('keeps an element’s id by its place when its text or props change', () => {
    const screen = SETTINGS()
    const edited = stripped(structuredClone(screen))
    const group = (edited.root.children as ScreenElement[])[0]!
    group.props = { title: 'Looks' }
    const matched = matchIds(screen, edited)
    expect((matched.root.children as ScreenElement[])[0]!.id).toBe(
      (screen.root.children as ScreenElement[])[0]!.id,
    )
  })

  it('gives unique new ids to a file with none', () => {
    const screen = stripped(readJson('design/screens/inbox.json') as Screen)
    const matched = matchIds(undefined, screen)
    const ids = nodesOf(matched.root).map(({ node }) => node.id)
    expect(ids.every((id) => isId(id, 'element'))).toBe(true)
    expect(new Set(ids).size).toBe(ids.length)
    expect(isId(matched.id, 'screen')).toBe(true)
  })

  it('gives a repeated id once, and replaces an id another part of the project holds', () => {
    const screen = structuredClone(WELCOME)
    const children = screen.root.children as ScreenElement[]
    children[1]!.id = 'n_start000'
    const matched = matchIds(undefined, screen, {
      taken: new Set(['n_image000']),
      random: seeded(2),
    })
    const ids = nodesOf(matched.root).map(({ node }) => node.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).not.toContain('n_image000')
    expect(ids[0]).toBe('n_stack000')
    // The first `n_start000` in document order keeps it.
    expect((matched.root.children as ScreenElement[])[1]!.id).toBe('n_start000')
    expect((matched.root.children as ScreenElement[])[2]!.id).not.toBe('n_start000')
  })

  it('keeps an id `previous` holds even when another part holds it too', () => {
    const matched = matchIds(WELCOME, structuredClone(WELCOME), { taken: new Set(['n_start000']) })
    expect(matched).toEqual(WELCOME)
  })

  it('matches states by id, then by name', () => {
    const edited = structuredClone(WELCOME)
    delete (edited.states![1] as { id?: string }).id
    edited.states!.reverse()
    expect(matchIds(WELCOME, edited).states!.map((state) => state.id)).toEqual([
      'st_signedot',
      'st_signedin',
    ])
    const fresh = matchIds(undefined, edited, { random: seeded(4) })
    expect(isId(fresh.states![0]!.id, 'state')).toBe(true)
  })

  it('matches a block’s elements and keeps its id', () => {
    const block = starter().blocks['blk_help0000']!
    expect(matchBlockIds(block, stripped(block))).toEqual(block)
    expect(isId(matchBlockIds(undefined, stripped(block)).id, 'block')).toBe(true)
  })
})
