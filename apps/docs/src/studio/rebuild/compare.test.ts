import { freshIds, type Screen, type ScreenElement } from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { loadStarter } from '../starter/starter'
import { differences, positional } from './compare'

/**
 * How the rebuild law compares a screen the page built with the starter's: ids are replaced by
 * the place they have, so only what a person sees and the data differ.
 */

const project = await loadStarter()

/** A copy of a screen with new ids for its elements, placed blocks and states. */
function renamed(screen: Screen): Screen {
  let count = 0
  const make = () => `n_copy${String(count++).padStart(4, '0')}`
  const stateIds = new Map(
    (screen.states ?? []).map((state, index) => [
      state.id,
      `st_copy${String(index).padStart(4, '0')}`,
    ]),
  )
  const { value: root } = freshIds(screen.root, make)
  const rewrite = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(rewrite)
    if (typeof value !== 'object' || value === null) return value
    return Object.fromEntries(
      Object.entries(value).map(([key, field]) => [
        key,
        key === 'states' && Array.isArray(field)
          ? field.map((id) => stateIds.get(id as string) ?? id)
          : rewrite(field),
      ]),
    )
  }
  return {
    ...screen,
    id: 'scr_copy0000',
    root: rewrite(root) as ScreenElement,
    ...(screen.states === undefined
      ? {}
      : {
          states: screen.states.map((state) => ({
            ...state,
            id: stateIds.get(state.id) as string,
          })),
        }),
  }
}

describe('comparing a rebuilt screen', () => {
  it('finds every starter screen equal to a copy of itself with new ids', () => {
    for (const screen of Object.values(project.screens)) {
      const copy = renamed(screen)
      expect(JSON.stringify(copy.root)).not.toBe(JSON.stringify(screen.root))
      expect(differences(positional(screen), positional(copy))).toEqual([])
    }
  })

  it('names the place of a difference, by the position of what holds it', () => {
    const signIn = project.screens['scr_signin00'] as Screen
    const copy = renamed(signIn)
    const changed: Screen = {
      ...copy,
      root: { ...copy.root, props: { ...copy.root.props, title: 'Log in' } },
    }
    expect(differences(positional(signIn), positional(changed))).toEqual([
      '$.root.props.title: expected "Sign in", built "Log in"',
    ])
  })

  it('tells apart the states an element shows in, by their order', () => {
    const signIn = project.screens['scr_signin00'] as Screen
    const copy = renamed(signIn)
    const [first, second] = copy.states ?? []
    // The same states in the other order: every element that shows in one now shows in the other.
    const swapped: Screen = { ...copy, states: [second!, first!] }
    const found = differences(positional(signIn), positional(swapped), 100)
    expect(found.some((line) => line.endsWith('expected "state#0", built "state#1"'))).toBe(true)
    expect(found.some((line) => line.startsWith('$.states[0].name'))).toBe(true)
  })

  it('stops at the limit it is given', () => {
    expect(differences({ a: 1, b: 2, c: 3 }, { a: 2, b: 3, c: 4 }, 2)).toHaveLength(2)
    expect(differences([1, 2], [1])).toEqual(['$[1]: expected 2, built nothing'])
  })
})
