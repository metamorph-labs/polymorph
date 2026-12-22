import type { Palette, System } from '@polymorph/theme'

import type { IdKind } from './ids'
import type { Project, ProjectRegistry } from './model'
import {
  cloneToSystem,
  duplicateScreen,
  newElement,
  removeElement,
  removeScreen,
  type Operation,
} from './ops'
import { places, type Place } from './places'
import { isElementValue, isPlacement, placedBlocks } from './tree'
import { PNG } from './project.fixture'

/**
 * A seeded generator of operations for the laws: the same seed gives the same sequence on every
 * run, and a failing law names its seed. Most of what it makes is lawful on the project it is
 * given; some of it is refused (a removal of something still used, a move into a prop that holds
 * a value), which the laws need as well.
 */

/** A random number in [0, 1) from a 32-bit seed (mulberry32). */
export function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Random {
  next: () => number
  int: (below: number) => number
  pick: <T>(items: readonly T[]) => T | undefined
  chance: (p: number) => boolean
}

export function random(seed: number): Random {
  const next = seeded(seed)
  const int = (below: number) => Math.floor(next() * below)
  return {
    next,
    int,
    pick: (items) => (items.length === 0 ? undefined : items[int(items.length)]),
    chance: (p) => next() < p,
  }
}

/** A group of operations and what it is, as a history entry would name it. */
export interface Generated {
  label: string
  ops: Operation[]
}

type Maker = (
  project: Project,
  rand: Random,
  registry: ProjectRegistry,
  make: (kind: IdKind) => string,
) => Operation[] | null

const WORDS = ['Trips', 'Bookings', 'Journeys', 'Atlas', 'Harbour', 'Ledger', 'Orbit']
const TEXTS = ['Plan ahead.', 'Ten days left.', 'Pack light.', 'All aboard.', 'See you soon.']
const INSERTABLE = ['Text', 'Button', 'Badge', 'Stack', 'Inline', 'Card', 'Heading', 'Divider']

const screensOf = (project: Project) => Object.values(project.screens)
const pairingOf = (project: Project, rand: Random) => ({
  system: rand.pick(Object.keys(project.systems)) as string,
  palette: rand.pick(Object.keys(project.palettes)) as string,
})

/** A screen and one of its nodes that is not the root, chosen at random. */
function someNode(project: Project, rand: Random, keep: (place: Place) => boolean = () => true) {
  const screen = rand.pick(screensOf(project))
  if (screen === undefined) return null
  const place = rand.pick(places(screen.root).filter((candidate) => keep(candidate)))
  return place === undefined ? null : { screen, place }
}

/** An element that holds children which are nodes, so a node put among them is at home. */
const isContainer = (place: Place) =>
  isElementValue(place.node) &&
  ['Stack', 'Inline', 'Card', 'Grid', 'SettingsPage', 'SettingsRow.Group'].includes(
    place.node.component,
  )

const MAKERS: Record<string, [weight: number, Maker]> = {
  rename: [1, (_project, rand) => [{ type: 'project.rename', name: rand.pick(WORDS) as string }]],
  setMain: [1, (project, rand) => [{ type: 'project.setMain', main: pairingOf(project, rand) }]],
  reorder: [
    1,
    (project, rand) => {
      const screens = [...project.manifest.screens]
      for (let index = screens.length - 1; index > 0; index -= 1) {
        const other = rand.int(index + 1)
        ;[screens[index], screens[other]] = [screens[other] as string, screens[index] as string]
      }
      return [{ type: 'project.reorder', screens }]
    },
  ],
  addScreen: [
    2,
    (project, rand, registry, make) => {
      const text = newElement('Text', registry, { newId: make })
      if (!text.ok) return null
      return [
        {
          type: 'screen.add',
          screen: {
            spec: 'polymorph-screen/1',
            id: make('screen'),
            name: `${rand.pick(WORDS)}View${rand.int(1000)}`,
            purpose: 'A screen the generator made.',
            inputs: [],
            root: {
              id: make('element'),
              component: 'Stack',
              props: { gap: 3 },
              children: [text.element],
            },
          },
          ...(rand.chance(0.5) ? { index: rand.int(project.manifest.screens.length + 1) } : {}),
        },
      ]
    },
  ],
  removeScreen: [
    1,
    (project, rand) => {
      const screen = rand.pick(screensOf(project))
      if (screen === undefined) return null
      if (rand.chance(0.3)) return [{ type: 'screen.remove', id: screen.id }]
      const built = removeScreen(project, screen.id)
      return built.ok ? built.ops : null
    },
  ],
  duplicate: [
    1,
    (project, rand, _registry, make) => {
      const screen = rand.pick(screensOf(project))
      if (screen === undefined) return null
      const built = rand.chance(0.5)
        ? duplicateScreen(project, screen.id, { newId: make })
        : cloneToSystem(project, screen.id, pairingOf(project, rand), { newId: make })
      return built.ok ? built.ops : null
    },
  ],
  setScreen: [
    2,
    (project, rand) => {
      const screen = rand.pick(screensOf(project))
      if (screen === undefined) return null
      switch (rand.int(4)) {
        case 0:
          return [{ type: 'screen.set', id: screen.id, field: 'purpose', value: rand.pick(TEXTS) }]
        case 1:
          return [
            {
              type: 'screen.set',
              id: screen.id,
              field: 'name',
              value: `${rand.pick(WORDS)}View${rand.int(1000)}`,
            },
          ]
        case 2:
          return [
            {
              type: 'screen.set',
              id: screen.id,
              field: 'theme',
              ...(rand.chance(0.5) ? {} : { value: pairingOf(project, rand) }),
            },
          ]
        default:
          return [
            {
              type: 'screen.set',
              id: screen.id,
              field: 'inputs',
              value: [...screen.inputs, { name: `extra${rand.int(1000)}`, type: 'string' }],
            },
          ]
      }
    },
  ],
  replaceScreen: [
    1,
    (project, rand) => {
      const screen = rand.pick(screensOf(project))
      if (screen === undefined) return null
      return [
        {
          type: 'screen.replace',
          id: screen.id,
          screen: { ...screen, purpose: rand.pick(TEXTS) as string },
        },
      ]
    },
  ],
  insert: [
    6,
    (project, rand, registry, make) => {
      const found = someNode(project, rand, isContainer)
      if (found === null) return null
      const parent = found.place.node
      if (!isElementValue(parent)) return null
      const placeBlock = rand.chance(0.15) && project.manifest.blocks.length > 0
      const node = placeBlock
        ? { $block: rand.pick(project.manifest.blocks) as string, id: make('element') }
        : newElement(rand.pick(INSERTABLE) as string, registry, { newId: make })
      if (!placeBlock && !(node as { ok: boolean }).ok) return null
      return [
        {
          type: 'element.insert',
          screen: found.screen.id,
          parent: parent.id as string,
          index: rand.int((parent.children?.length ?? 0) + 1),
          node: placeBlock
            ? (node as { $block: string; id: string })
            : (node as { ok: true; element: never }).element,
        },
      ]
    },
  ],
  remove: [
    3,
    (project, rand) => {
      const found = someNode(project, rand, (place) => place.seat.kind !== 'root')
      if (found === null) return null
      if (rand.chance(0.3)) {
        return [
          { type: 'element.remove', screen: found.screen.id, id: found.place.node.id as string },
        ]
      }
      const built = removeElement(project, found.screen.id, found.place.node.id as string)
      return built.ok ? built.ops : null
    },
  ],
  move: [
    4,
    (project, rand) => {
      const found = someNode(project, rand, (place) => place.seat.kind !== 'root')
      if (found === null) return null
      const target = rand.pick(places(found.screen.root).filter(isContainer))
      if (target === undefined || !isElementValue(target.node)) return null
      return [
        {
          type: 'element.move',
          screen: found.screen.id,
          id: found.place.node.id as string,
          parent: target.node.id as string,
          index: rand.int((target.node.children?.length ?? 0) + 1),
        },
      ]
    },
  ],
  wrap: [
    2,
    (project, rand, registry, make) => {
      const found = someNode(project, rand, (place) => place.seat.kind !== 'nested')
      if (found === null) return null
      const wrapper = newElement(rand.chance(0.5) ? 'Stack' : 'Card', registry, { newId: make })
      if (!wrapper.ok) return null
      const seat = found.place.seat
      const room =
        seat.kind === 'children' && found.place.parent !== null
          ? (found.place.parent.children?.length ?? 0) - seat.index
          : 1
      return [
        {
          type: 'element.wrap',
          screen: found.screen.id,
          id: found.place.node.id as string,
          wrapper: wrapper.element,
          ...(room > 1 && rand.chance(0.5) ? { count: 1 + rand.int(room) } : {}),
        },
      ]
    },
  ],
  unwrap: [
    2,
    (project, rand) => {
      const found = someNode(project, rand, (place) => isContainer(place))
      if (found === null) return null
      return [
        { type: 'element.unwrap', screen: found.screen.id, id: found.place.node.id as string },
      ]
    },
  ],
  setProp: [
    6,
    (project, rand) => {
      const found = someNode(project, rand, (place) => isElementValue(place.node))
      if (found === null || !isElementValue(found.place.node)) return null
      const element = found.place.node
      const base = {
        type: 'element.setProp' as const,
        screen: found.screen.id,
        id: element.id as string,
      }
      switch (element.component) {
        case 'Stack':
        case 'Inline':
          return [{ ...base, name: 'gap', value: rand.int(11) }]
        case 'Button':
          return rand.chance(0.5)
            ? [{ ...base, name: 'label', value: rand.pick(TEXTS) as string }]
            : [
                {
                  ...base,
                  name: 'variant',
                  value: rand.pick(['solid', 'soft', 'outline', 'ghost']) as string,
                },
              ]
        case 'Text':
          return [{ ...base, name: 'tone', ...(rand.chance(0.5) ? {} : { value: 'secondary' }) }]
        case 'Card':
          return [
            {
              ...base,
              name: 'label',
              ...(rand.chance(0.3) ? {} : { value: rand.pick(TEXTS) as string }),
            },
          ]
        default: {
          const name = rand.pick(Object.keys(element.props ?? {}))
          return name === undefined ? null : [{ ...base, name }]
        }
      }
    },
  ],
  patch: [
    2,
    (project, rand) => {
      const found = someNode(
        project,
        rand,
        (place) =>
          isElementValue(place.node) && ['Stack', 'Inline', 'Card'].includes(place.node.component),
      )
      if (found === null || !isElementValue(found.place.node)) return null
      const base = { screen: found.screen.id, id: found.place.node.id as string }
      if (found.place.node.exception !== undefined) {
        return [
          { type: 'element.setProp', ...base, name: 'patch' },
          { type: 'element.setException', ...base },
        ]
      }
      return [
        {
          type: 'element.setProp',
          ...base,
          name: 'patch',
          value: { $object: { p: rand.int(11) } },
        },
        {
          type: 'element.setException',
          ...base,
          exception: { rung: 3, because: 'The offer needs room the layout does not give it.' },
        },
      ]
    },
  ],
  setText: [
    3,
    (project, rand) => {
      const found = someNode(
        project,
        rand,
        (place) => isElementValue(place.node) && typeof place.node.children?.[0] === 'string',
      )
      if (found === null || !isElementValue(found.place.node)) return null
      const children = found.place.node.children ?? []
      const base = {
        type: 'element.setText' as const,
        screen: found.screen.id,
        id: found.place.node.id as string,
      }
      switch (rand.int(3)) {
        case 0:
          return [{ ...base, index: 0, text: rand.pick(TEXTS) as string }]
        case 1:
          return [{ ...base, index: rand.int(children.length + 1), text: ' ', insert: true }]
        default:
          return [{ ...base, index: 0, text: null }]
      }
    },
  ],
  setChildren: [
    2,
    (project, rand) => {
      const found = someNode(
        project,
        rand,
        (place) => isElementValue(place.node) && (place.node.children?.length ?? 0) > 0,
      )
      if (found === null || !isElementValue(found.place.node)) return null
      const children = found.place.node.children ?? []
      return [
        {
          type: 'element.setChildren',
          screen: found.screen.id,
          id: found.place.node.id as string,
          children: rand.chance(0.5) ? [...children].reverse() : children.slice(1),
        },
      ]
    },
  ],
  setStates: [
    2,
    (project, rand) => {
      const screen = rand.pick(
        screensOf(project).filter((candidate) => candidate.states !== undefined),
      )
      if (screen === undefined) return null
      const place = rand.pick(
        places(screen.root).filter((candidate) => isElementValue(candidate.node)),
      )
      if (place === undefined) return null
      const state = rand.pick(screen.states ?? [])
      return [
        {
          type: 'element.setStates',
          screen: screen.id,
          id: place.node.id as string,
          ...(rand.chance(0.3) || state === undefined ? {} : { states: [state.id] }),
        },
      ]
    },
  ],
  state: [
    2,
    (project, rand, _registry, make) => {
      const screen = rand.pick(screensOf(project))
      if (screen === undefined) return null
      const existing = rand.pick(screen.states ?? [])
      switch (rand.int(3)) {
        case 0:
          return [
            {
              type: 'state.add',
              screen: screen.id,
              state: { id: make('state'), name: rand.pick(TEXTS) as string, data: {} },
            },
          ]
        case 1:
          return existing === undefined
            ? null
            : [{ type: 'state.remove', screen: screen.id, id: existing.id }]
        default:
          return existing === undefined
            ? null
            : [
                {
                  type: 'state.set',
                  screen: screen.id,
                  id: existing.id,
                  name: rand.pick(TEXTS) as string,
                },
              ]
      }
    },
  ],
  system: [
    1,
    (project, rand) => {
      const name = rand.pick(Object.keys(project.systems)) as string
      switch (rand.int(5)) {
        case 4:
          return [
            {
              type: 'system.add',
              system: {
                ...(project.systems[name] as System),
                name: `${name}-copy-${rand.int(100)}`,
              },
            },
          ]
        case 0:
          return [
            {
              type: 'system.set',
              name,
              path: ['overrides', 'radius', 'md'],
              value: 2 + rand.int(8),
            },
          ]
        case 1:
          return [
            {
              type: 'system.set',
              name,
              path: ['axes', 'density'],
              value: rand.pick(['compact', 'standard', 'comfortable']),
            },
          ]
        case 2:
          return [{ type: 'system.rename', from: name, to: `${name}-${rand.int(100)}` }]
        default:
          return [{ type: 'system.remove', name }]
      }
    },
  ],
  palette: [
    1,
    (project, rand) => {
      const name = rand.pick(Object.keys(project.palettes)) as string
      switch (rand.int(5)) {
        case 4:
          return [
            {
              type: 'palette.add',
              palette: {
                ...(project.palettes[name] as Palette),
                name: `${name}-copy-${rand.int(100)}`,
              },
            },
          ]
        case 0:
          return [{ type: 'palette.set', name, path: ['accentHue'], value: rand.int(360) }]
        case 1:
          return [
            { type: 'palette.set', name, path: ['pins', 'light', 'bg.app'], value: '#fbf8f1' },
          ]
        case 2:
          return [{ type: 'palette.rename', from: name, to: `${name}-${rand.int(100)}` }]
        default:
          return [{ type: 'palette.remove', name }]
      }
    },
  ],
  block: [
    2,
    (project, rand, registry, make) => {
      const id = rand.pick(project.manifest.blocks)
      switch (rand.int(3)) {
        case 0: {
          const text = newElement('Text', registry, { newId: make })
          if (!text.ok) return null
          return [
            {
              type: 'block.add',
              block: {
                id: make('block'),
                name: `Note ${rand.int(1000)}`,
                root: {
                  id: make('element'),
                  component: 'Card',
                  props: { label: 'Note' },
                  children: [text.element],
                },
              },
            },
          ]
        }
        case 1: {
          const placed = new Set(
            [...screensOf(project), ...Object.values(project.blocks)].flatMap((holder) =>
              placedBlocks(holder.root),
            ),
          )
          const free = project.manifest.blocks.filter((block) => !placed.has(block))
          const gone = rand.chance(0.8) ? (rand.pick(free) ?? id) : id
          return gone === undefined ? null : [{ type: 'block.remove', id: gone }]
        }
        default:
          return id === undefined
            ? null
            : [
                {
                  type: 'block.set',
                  id,
                  name: `Note ${rand.int(1000)}`,
                  purpose: rand.chance(0.5) ? null : 'A note.',
                },
              ]
      }
    },
  ],
  asset: [
    1,
    (project, rand, _registry, make) => {
      const id = rand.pick(Object.keys(project.assets))
      if (rand.chance(0.5) || id === undefined) {
        const file = `picture-${rand.int(10000)}.png`
        return [
          {
            type: 'asset.add',
            asset: { id: make('asset'), kind: 'image', name: file, file },
            data: btoa(String.fromCharCode(...PNG)),
          },
        ]
      }
      return [{ type: 'asset.remove', id }]
    },
  ],
  frame: [
    2,
    (project, rand, _registry, make) => {
      const screen = rand.pick(screensOf(project))
      const frame = rand.pick(project.canvas.frames)
      switch (rand.int(3)) {
        case 0:
          return screen === undefined
            ? null
            : [
                {
                  type: 'frame.add',
                  frame: {
                    id: make('frame'),
                    screen: screen.id,
                    x: rand.int(4000),
                    y: rand.int(2000),
                    width: 390,
                    height: 844,
                  },
                },
              ]
        case 1:
          return frame === undefined ? null : [{ type: 'frame.remove', id: frame.id }]
        default:
          return frame === undefined
            ? null
            : rand.chance(0.5)
              ? [{ type: 'frame.set', id: frame.id, field: 'x', value: rand.int(4000) }]
              : [
                  {
                    type: 'frame.set',
                    id: frame.id,
                    field: 'mode',
                    ...(rand.chance(0.5) ? {} : { value: 'dark' }),
                  },
                ]
      }
    },
  ],
  canvas: [
    2,
    (project, rand, _registry, make) => {
      const group = rand.pick(project.canvas.groups)
      const note = rand.pick(
        project.canvas.notes.filter(
          (candidate) =>
            rand.chance(0.2) ||
            !project.comments.some(
              (thread) => 'note' in thread.on && thread.on.note === candidate.id,
            ),
        ),
      )
      const arrow = rand.pick(project.canvas.arrows)
      switch (rand.int(8)) {
        case 7: {
          const to = rand.pick(screensOf(project))
          return arrow === undefined || to === undefined
            ? null
            : [{ type: 'arrow.set', id: arrow.id, to: { screen: to.id } }]
        }
        case 0:
          return [
            {
              type: 'group.add',
              group: {
                id: make('group'),
                name: 'Flow',
                frames: project.canvas.frames.slice(0, 1).map((frame) => frame.id),
              },
            },
          ]
        case 1:
          return group === undefined ? null : [{ type: 'group.remove', id: group.id }]
        case 2:
          return group === undefined
            ? null
            : [{ type: 'group.set', id: group.id, name: rand.pick(WORDS) as string }]
        case 3:
          return [
            {
              type: 'note.add',
              note: {
                id: make('note'),
                x: rand.int(100),
                y: rand.int(100),
                width: 200,
                text: rand.pick(TEXTS) as string,
                kind: 'label',
              },
            },
          ]
        case 4:
          return note === undefined
            ? null
            : [{ type: 'note.set', id: note.id, field: 'text', value: rand.pick(TEXTS) }]
        case 5:
          return note === undefined ? null : [{ type: 'note.remove', id: note.id }]
        default:
          return arrow === undefined ? null : [{ type: 'arrow.remove', id: arrow.id }]
      }
    },
  ],
  arrow: [
    1,
    (project, rand, _registry, make) => {
      const from = someNode(
        project,
        rand,
        (place) => isElementValue(place.node) && place.node.component === 'Button',
      )
      const to = rand.pick(screensOf(project))
      if (from === null || to === undefined) return null
      return [
        {
          type: 'arrow.add',
          arrow: {
            id: make('arrow'),
            from: { screen: from.screen.id, element: from.place.node.id as string },
            to: { screen: to.id },
          },
        },
      ]
    },
  ],
  comment: [
    2,
    (project, rand, _registry, make) => {
      const thread = rand.pick(project.comments)
      const found = someNode(project, rand, (place) => !isPlacement(place.node))
      switch (rand.int(5)) {
        case 0:
          return found === null
            ? null
            : [
                {
                  type: 'thread.add',
                  thread: {
                    id: make('thread'),
                    on: { screen: found.screen.id, element: found.place.node.id as string },
                    resolved: false,
                    comments: [
                      {
                        id: make('comment'),
                        author: 'Ada',
                        at: '2026-01-06T09:00:00.000Z',
                        text: 'Why?',
                      },
                    ],
                  },
                },
              ]
        case 1:
          return thread === undefined
            ? null
            : [{ type: 'thread.resolve', id: thread.id, resolved: !thread.resolved }]
        case 2:
          return thread === undefined
            ? null
            : [
                {
                  type: 'comment.add',
                  thread: thread.id,
                  comment: {
                    id: make('comment'),
                    author: 'Lin',
                    at: '2026-01-06T10:00:00.000Z',
                    text: 'Because.',
                  },
                },
              ]
        case 3: {
          const comment = rand.pick(thread?.comments ?? [])
          return thread === undefined || comment === undefined
            ? null
            : [{ type: 'comment.remove', thread: thread.id, id: comment.id }]
        }
        default:
          return thread === undefined ? null : [{ type: 'thread.remove', id: thread.id }]
      }
    },
  ],
}

const TABLE = Object.entries(MAKERS)
const TOTAL = TABLE.reduce((sum, [, [weight]]) => sum + weight, 0)

/** One group of operations on the project, chosen at random by weight. */
export function generate(
  project: Project,
  rand: Random,
  registry: ProjectRegistry,
  make: (kind: IdKind) => string,
): Generated {
  for (;;) {
    let roll = rand.next() * TOTAL
    for (const [label, [weight, maker]] of TABLE) {
      roll -= weight
      if (roll > 0) continue
      const ops = maker(project, rand, registry, make)
      if (ops !== null) return { label, ops }
      break
    }
  }
}
