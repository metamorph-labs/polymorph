import {
  readSpots,
  type Carried,
  type Project,
  type Screen,
  type SpotReading,
} from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import type { Rect } from '../screen/hit'
import { placesById } from '../screen/layers'
import { loadTestStarter } from '../starter/starter.fixture'
import { firstSpotAfter, stops } from './carry'
import { layerMarkOf, layerSpotAt, zoneOf } from './layers'
import { stageModel } from './model'
import { locate, markOf } from './stage'
import type { Carry } from './store'
import { carriedWords, refusalWords, screenData, spotWords } from './words'

/**
 * Where a drop goes, worked out without a browser: the stage's marks and the spot under a point,
 * the layers' rows, the keyboard walk's stops and its first spot after the selection, and the
 * words Studio says of each, on the starter's Sign in screen.
 */

const project: Project = await loadTestStarter()
const signIn = Object.values(project.screens).find((screen) => screen.name === 'SignIn') as Screen

const PAGE = 'n_ppngxbqa'
const EMAIL_FIELD = 'n_mq60tj44'
const ACTIONS = 'n_ms928xvo'
const FIRST = 'n_umck6cv2'
const SECOND = 'n_yb02l9fy'
const THIRD = 'n_q66iipip'

/** The boxes of the page and its buttons, one under another. */
const BOXES = new Map<string, Rect>([
  [PAGE, { x: 0, y: 0, width: 400, height: 800 }],
  [EMAIL_FIELD, { x: 20, y: 100, width: 360, height: 60 }],
  [ACTIONS, { x: 20, y: 400, width: 360, height: 140 }],
  [FIRST, { x: 20, y: 400, width: 200, height: 40 }],
  [SECOND, { x: 20, y: 450, width: 200, height: 40 }],
  [THIRD, { x: 20, y: 500, width: 200, height: 40 }],
])

function carryOf(carried: Carried): Carry {
  return {
    screen: signIn.id,
    carried,
    name: 'Text',
    by: 'pointer',
    readings: readSpots(project, signIn.id, carried, { registry: REGISTRY }),
    spot: null,
    refusal: null,
    refusedAt: null,
  }
}

const text = (): Carried => ({
  kind: 'new',
  node: { id: 'n_newtext0', component: 'Text', children: ['New text'] },
})

describe('the stage', () => {
  const carry = carryOf(text())
  const model = stageModel(signIn, BOXES, carry, REGISTRY)

  it('draws a line midway between two siblings, and at the edge of the last', () => {
    expect(markOf(model, { parent: ACTIONS, index: 1 })).toEqual({
      kind: 'line',
      axis: 'y',
      rect: { x: 20, y: 445, width: 200, height: 0 },
    })
    expect(markOf(model, { parent: ACTIONS, index: 3 })).toMatchObject({
      kind: 'line',
      rect: { y: 540 },
    })
  })

  it('takes the gap nearest the pointer in the deepest element that takes the drop', () => {
    // Inside the second button, which holds nothing: the Stack's gap nearest the point.
    expect(locate(model, { x: 100, y: 465 })?.spot).toEqual({ parent: ACTIONS, index: 1 })
    expect(locate(model, { x: 100, y: 480 })?.spot).toEqual({ parent: ACTIONS, index: 2 })
    // Near a button's edge, the gap beside it.
    expect(locate(model, { x: 100, y: 401 })?.spot).toEqual({ parent: ACTIONS, index: 0 })
    // Near the Stack's own edge, beside its buttons, the gap after it in the page.
    expect(locate(model, { x: 300, y: 538 })?.spot).toEqual({ parent: PAGE, index: 4 })
  })
})

describe('the layers', () => {
  const carry = carryOf(text())
  const model = stageModel(signIn, new Map(), carry, REGISTRY)

  it('split a row into before, inside and after by where the pointer is', () => {
    expect(zoneOf(0.1, true, false)).toBe('before')
    expect(zoneOf(0.5, true, false)).toBe('into')
    expect(zoneOf(0.9, true, false)).toBe('after')
    expect(zoneOf(0.9, true, true)).toBe('into-first')
    expect(zoneOf(0.4, false, false)).toBe('before')
    expect(zoneOf(0.6, false, false)).toBe('after')
  })

  it('find the spot beside a row, or inside it at the end, and draw it at the row', () => {
    expect(layerSpotAt(model, SECOND, 'before').spot).toEqual({ parent: ACTIONS, index: 1 })
    expect(layerSpotAt(model, SECOND, 'after').spot).toEqual({ parent: ACTIONS, index: 2 })
    expect(layerSpotAt(model, ACTIONS, 'into').spot).toEqual({ parent: ACTIONS, index: 3 })
    const places = placesById(signIn)
    expect(layerMarkOf(places, { parent: ACTIONS, index: 1 })).toEqual({ id: SECOND, at: 'before' })
    expect(layerMarkOf(places, { parent: ACTIONS, index: 3 })).toEqual({ id: THIRD, at: 'after' })
  })

  it('puts a drop inside an element drawn for each item of a list, and never beside it', () => {
    const stack = { id: 'n_eachitem', component: 'Stack', children: [] }
    const screen = {
      ...signIn,
      inputs: [...signIn.inputs, { name: 'rows', type: '{ id: string }[]' }],
      root: {
        ...signIn.root,
        children: [{ $each: 'rows', as: 'row', key: 'row.id', element: stack }],
      },
    } as unknown as Screen
    const within: Project = { ...project, screens: { ...project.screens, [screen.id]: screen } }
    const drawn = stageModel(
      screen,
      new Map(),
      {
        ...carryOf(text()),
        readings: readSpots(within, screen.id, text(), { registry: REGISTRY }),
      },
      REGISTRY,
    )
    expect(layerSpotAt(drawn, stack.id, 'into').spot).toEqual({ parent: stack.id, index: 0 })
    expect(layerSpotAt(drawn, stack.id, 'before').spot).toBeNull()
    expect(layerSpotAt(drawn, stack.id, 'after').spot).toBeNull()
  })
})

describe('the keyboard’s walk', () => {
  it('stops once where moved nodes are, and at every lawful spot', () => {
    const carry = carryOf({ kind: 'move', ids: [SECOND] })
    const walk = stops(carry.readings)
    const here = walk.filter((reading) => reading.verdict === 'here')
    expect(here).toHaveLength(1)
    expect(here[0]?.spot).toEqual({ parent: ACTIONS, index: 1 })
    expect(walk.every((reading: SpotReading) => reading.verdict !== 'refused')).toBe(true)
  })

  it('starts an insert just after the selection, or at the end of the screen', () => {
    const { readings } = carryOf(text())
    expect(firstSpotAfter(signIn, readings, [FIRST])).toEqual({ parent: ACTIONS, index: 1 })
    expect(firstSpotAfter(signIn, readings, [])).toEqual({
      parent: PAGE,
      index: signIn.root.children?.length ?? 0,
    })
  })
})

describe('what Studio says', () => {
  const places = placesById(signIn)

  it('names a spot by what holds it and its neighbours, leaving out what moves', () => {
    expect(spotWords(project, places, { parent: ACTIONS, index: 1 })).toBe(
      'In Stack, after Button “Sign in”',
    )
    expect(spotWords(project, places, { parent: ACTIONS, index: 0 })).toBe(
      'In Stack, first, before Button “Sign in”',
    )
    expect(spotWords(project, places, { parent: ACTIONS, index: 0 }, new Set([FIRST]))).toMatch(
      /^In Stack, first, before Button “Use a one-time code”/,
    )
    expect(spotWords(project, places, { parent: PAGE, slot: 'footer', index: 0 })).toBe(
      'In Auth page’s footer, which holds nothing yet',
    )
  })

  it('names a neighbour drawn from data by the text the screen shows', () => {
    const inbox = Object.values(project.screens).find((screen) => screen.name === 'Inbox') as Screen
    const seats = placesById(inbox)
    const stat = [...seats.values()].find(
      ({ node }) => 'component' in node && node.component === 'Stat',
    )!
    const spot = { parent: stat.parent!.id, index: 1 }
    const words = spotWords(project, seats, spot, new Set(), screenData(inbox, null))
    expect(words).toBe('In Card, last, after Stat “Open”')
  })

  it('says a refusal as a sentence, without code marks or the file it cites', () => {
    expect(
      refusalWords('a `Card` inside a `Card` — cards do not nest (`card.md`): group inside it'),
    ).toBe('A Card inside a Card: cards do not nest.')
    expect(refusalWords('`Heading` takes no children')).toBe('Heading takes no children.')
    expect(refusalWords('`AppShell.NavItem` goes only in the sidebar of `AppShell`')).toBe(
      'Nav item goes only in the sidebar of App shell.',
    )
  })

  it('names what is carried', () => {
    const node = places.get(FIRST)!.node
    expect(carriedWords(project, [node])).toBe('Button')
    expect(carriedWords(project, [node, places.get(SECOND)!.node])).toBe('2 elements')
  })
})
