import { takesNodeType } from '@polymorph/spec/validate'
import { describe, expect, it } from 'vitest'

import type { Project, Screen, ScreenElement } from './model'
import { applyAll, newElement } from './ops'
import { counterIds, largeProject, REGISTRY } from './ops.fixture'
import { placeOf, places } from './places'
import {
  dropOps,
  lawfulSpots,
  readSpots,
  sameSpot,
  seatsOf,
  spotOfNodes,
  type Carried,
  type DropSpot,
} from './spots'
import { isElementValue } from './tree'

const ctx = { registry: REGISTRY, newId: counterIds(900_000) }

/** A new element of a member, carried. */
function member(name: string): Carried {
  const made = newElement(name, REGISTRY, ctx)
  if (!made.ok) throw new Error(`${name}: ${made.faults[0]?.message ?? ''}`)
  return { kind: 'new', node: made.element }
}

/** The props the vocabulary gives a member or a part that take something drawn, by name. */
function drawnProps(component: string): string[] {
  const [owner, part] = component.split('.') as [string, string | undefined]
  const entry = REGISTRY.components.find((each) => each.name === owner)
  const props =
    part === undefined
      ? (entry?.props ??
        REGISTRY.exceptions.primitives.find((each) => each.name === owner)?.props ??
        [])
      : (entry?.parts.find((each) => each.name === part)?.props ?? [])
  return props
    .filter((prop) => !prop.name.includes('.') && takesNodeType(prop.type))
    .map((prop) => prop.name)
}

/**
 * Every gap where something is drawn that an operation could put a node in: each element's
 * children, whether its member takes children or not, and each prop its member declares that takes
 * something drawn, with the gaps before and after a prop's one value. A prop that holds data is no
 * seat: a node is never offered there.
 */
function everyGap(screen: Screen, skip: ReadonlySet<string>): DropSpot[] {
  const gaps: DropSpot[] = []
  for (const place of places(screen.root)) {
    const node = place.node
    if (!isElementValue(node) || skip.has(node.id)) continue
    const element = node as ScreenElement
    for (let index = 0; index <= (element.children?.length ?? 0); index += 1) {
      gaps.push({ parent: element.id, index })
    }
    for (const prop of drawnProps(element.component)) {
      if (prop === 'children') continue
      const held = element.props?.[prop]
      const count = held === undefined ? 0 : Array.isArray(held) ? held.length : 1
      for (let index = 0; index <= count; index += 1) {
        gaps.push({ parent: element.id, slot: prop, index })
      }
    }
  }
  return gaps
}

/** Whether the check takes the carried nodes at a gap, gap by gap, with no shortcut. */
function takes(project: Project, screen: string, carried: Carried, spot: DropSpot): boolean {
  const built = dropOps(project, screen, carried, spot, ctx)
  return built.ok && applyAll(project, built.ops, ctx).ok
}

/** The ids inside the moved nodes, the nodes included. */
function inside(screen: Screen, carried: Carried): Set<string> {
  if (carried.kind !== 'move') return new Set()
  const found = new Set<string>()
  for (const id of carried.ids) {
    const node = placeOf(screen.root, id)?.node
    if (node === undefined) continue
    for (const place of places(node as ScreenElement)) found.add(place.node.id as string)
  }
  return found
}

describe('lawfulSpots', () => {
  const project = largeProject(5)
  const welcome = project.manifest.screens[0] as string

  /** The carried things the law reads on a screen: new members, a block, moves of its nodes. */
  function carriedOn(screen: Screen): [string, Carried][] {
    const nodes = places(screen.root).filter(
      (place) => place.seat.kind === 'children' || place.seat.kind === 'prop',
    )
    const button = nodes.find((place) => (place.node as ScreenElement).component === 'Button')
    const deep = nodes.at(-1)
    const siblings = nodes.filter(
      (place) => place.parent?.id === screen.root.id && place.seat.kind === 'children',
    )
    return [
      ['Button', member('Button')],
      ['Separator', member('Separator')],
      ['Card', member('Card')],
      ['Stack', member('Stack')],
      ['Badge', member('Badge')],
      ['a placed block', { kind: 'new', node: { $block: 'blk_promo000', id: 'n_newplace' } }],
      ...(button === undefined
        ? []
        : ([[`its Button`, { kind: 'move', ids: [button.node.id as string] }]] as [
            string,
            Carried,
          ][])),
      ...(deep === undefined
        ? []
        : ([[`its last node`, { kind: 'move', ids: [deep.node.id as string] }]] as [
            string,
            Carried,
          ][])),
      ...(siblings.length < 2
        ? []
        : ([
            [
              'two of its nodes',
              {
                kind: 'move',
                ids: [siblings[0]!.node.id as string, siblings.at(-1)!.node.id as string],
              },
            ],
          ] as [string, Carried][])),
    ]
  }

  for (const id of project.manifest.screens) {
    const screen = project.screens[id] as Screen
    describe(screen.name, () => {
      for (const [what, carried] of carriedOn(screen)) {
        it(`lists ${what} at every gap the check takes it, and no other`, () => {
          const readings = readSpots(project, id, carried, ctx)
          const listed = (spot: DropSpot) =>
            readings.find((reading) => sameSpot(reading.spot, spot))
          for (const gap of everyGap(screen, inside(screen, carried))) {
            const reading = listed(gap)
            if (reading?.verdict === 'here') continue
            const lawful = reading?.verdict === 'lawful'
            expect(
              { gap, lawful },
              `${what} at ${JSON.stringify(gap)}: ${reading?.reason ?? 'not listed'}`,
            ).toEqual({ gap, lawful: takes(project, id, carried, gap) })
          }
        })
      }
    })
  }

  it('lists the spots in reading order: a prop’s gaps, then the children around each child', () => {
    const screen = project.screens[welcome] as Screen
    const spots = lawfulSpots(project, welcome, member('Text'), ctx)
    const root = screen.root.id
    const first = spots.findIndex((spot) => spot.parent === root)
    expect(spots[first]).toEqual({ parent: root, index: 0 })
    // The Inline's gaps come between the root's gap before it and the one after it.
    const inline = spots.filter((spot) => spot.parent === 'n_actions0').map((spot) => spot.index)
    expect(inline).toEqual([0, 1, 2])
    const before = spots.findIndex((spot) => spot.parent === root && spot.index === 4)
    const within = spots.findIndex((spot) => spot.parent === 'n_actions0')
    const after = spots.findIndex((spot) => spot.parent === root && spot.index === 5)
    expect(before).toBeLessThan(within)
    expect(within).toBeLessThan(after)
  })

  it('names where moved nodes are now, and offers no seat inside them', () => {
    const screen = project.screens[welcome] as Screen
    const carried: Carried = { kind: 'move', ids: ['n_actions0'] }
    const readings = readSpots(project, welcome, carried, ctx)
    expect(readings.filter((reading) => reading.verdict === 'here').map((r) => r.spot)).toEqual([
      { parent: screen.root.id, index: 4 },
      { parent: screen.root.id, index: 5 },
    ])
    expect(readings.some((reading) => reading.spot.parent === 'n_actions0')).toBe(false)
    expect(spotOfNodes(screen, ['n_actions0'])).toEqual({ parent: screen.root.id, index: 4 })
  })

  it('refuses a Card inside a Card, with the check’s reason', () => {
    const readings = readSpots(project, welcome, member('Card'), ctx)
    // The placed block is a Card: nothing goes into a block where it is placed.
    expect(readings.some((reading) => reading.spot.parent === 'n_promo000')).toBe(false)
    const withCard = applyAll(
      project,
      [
        {
          type: 'element.insert',
          screen: welcome,
          parent: (project.screens[welcome] as Screen).root.id,
          index: 0,
          node: { id: 'n_outercrd', component: 'Card' },
        },
      ],
      ctx,
    )
    if (!withCard.ok) throw new Error(withCard.faults[0]?.message)
    const into = readSpots(withCard.project, welcome, member('Card'), ctx).find(
      (reading) => reading.spot.parent === 'n_outercrd',
    )
    expect(into?.verdict).toBe('refused')
    expect(into?.reason).toMatch(/cards do not nest/)
  })

  it('offers a part only inside its component, and a table’s parts only in their order', () => {
    const table = {
      id: 'n_table000',
      component: 'Table',
      props: { label: 'Orders' },
      children: [
        {
          id: 'n_tbody000',
          component: 'Table.Body',
          children: [
            {
              id: 'n_trow0000',
              component: 'Table.Row',
              children: [{ id: 'n_tcell000', component: 'Table.Cell', children: ['First'] }],
            },
          ],
        },
      ],
    }
    const root = (project.screens[welcome] as Screen).root.id
    const added = applyAll(
      project,
      [
        { type: 'element.insert', screen: welcome, parent: root, index: 0, node: table },
        {
          type: 'element.insert',
          screen: welcome,
          parent: root,
          index: 0,
          node: { id: 'n_list0000', component: 'List', props: { label: 'People' } },
        },
      ],
      ctx,
    )
    if (!added.ok) throw new Error(added.faults[0]?.message)
    const parents = (name: string) => [
      ...new Set(lawfulSpots(added.project, welcome, member(name), ctx).map((spot) => spot.parent)),
    ]
    expect(parents('Table.Body')).toEqual(['n_table000'])
    expect(parents('Table.Row')).toEqual(['n_tbody000'])
    expect(parents('Table.Cell')).toEqual(['n_trow0000'])
    expect(parents('List.Item')).toEqual(['n_list0000'])
    expect(parents('AppShell.NavItem')).toEqual([])
    // What a cell holds is ordinary content, and nothing else goes between a table's parts.
    expect(parents('Badge')).toContain('n_tcell000')
    for (const frame of ['n_table000', 'n_tbody000', 'n_trow0000']) {
      expect(parents('Badge')).not.toContain(frame)
    }
    // A group of settings rows holds them, so it stands anywhere.
    expect(parents('SettingsRow.Group')).toContain(root)
    const stray = readSpots(added.project, welcome, member('List.Item'), ctx).find(
      (reading) => reading.spot.parent === root,
    )
    expect(stray?.reason).toBe('`List.Item` goes only straight into `List`')
    const row = readSpots(added.project, welcome, member('Table.Row'), ctx).find(
      (reading) => reading.spot.parent === root,
    )
    expect(row?.reason).toBe(
      '`Table.Row` goes only straight into `Table.Head`, `Table.Body` or `Table.Foot`',
    )
  })

  it('offers an AppShell’s parts its sidebar, through layout, and not the page it frames', () => {
    const shell: ScreenElement = {
      id: 'n_shell000',
      component: 'AppShell',
      props: { sidebar: { id: 'n_navstack', component: 'Stack' } },
      children: [
        { id: 'n_pagecard', component: 'Card' },
        (project.screens[welcome] as Screen).root,
      ],
    }
    const framed: Project = {
      ...project,
      screens: {
        ...project.screens,
        [welcome]: { ...(project.screens[welcome] as Screen), root: shell },
      },
    }
    const spots = lawfulSpots(framed, welcome, member('AppShell.NavItem'), ctx)
    expect([...new Set(spots.map(({ parent, slot }) => `${parent} ${slot ?? ''}`.trim()))]).toEqual(
      ['n_shell000 sidebar', 'n_navstack', 'n_shell000 sidebarFooter'],
    )
  })

  it('moves several nodes to one gap side by side, in the order the screen holds them', () => {
    const screen = project.screens[welcome] as Screen
    const ids = [...(screen.root.children ?? [])].slice(0, 2).map((child) => {
      return (child as ScreenElement).id
    })
    const spot: DropSpot = { parent: 'n_actions0', index: 1 }
    const built = dropOps(project, welcome, { kind: 'move', ids }, spot, ctx)
    if (!built.ok) throw new Error(built.faults[0]?.message)
    const moved = applyAll(project, built.ops, ctx)
    if (!moved.ok) throw new Error(moved.faults[0]?.message)
    const actions = placeOf((moved.project.screens[welcome] as Screen).root, 'n_actions0')
      ?.node as ScreenElement
    expect((actions.children ?? []).map((child) => (child as ScreenElement).id)).toEqual([
      'n_start000',
      ...ids,
      'n_settings',
    ])
  })

  it('makes a prop that holds one node a list of both', () => {
    const screen = project.screens[welcome] as Screen
    const withFooter = applyAll(
      project,
      [
        {
          type: 'element.insert',
          screen: welcome,
          parent: screen.root.id,
          index: 0,
          node: {
            id: 'n_footcard',
            component: 'Card',
            props: { trailing: { id: 'n_footbtn0', component: 'Button', props: { label: 'One' } } },
          },
        },
      ],
      ctx,
    )
    if (!withFooter.ok) throw new Error(withFooter.faults[0]?.message)
    const carried = member('Text')
    const spot: DropSpot = { parent: 'n_footcard', slot: 'trailing', index: 1 }
    expect(lawfulSpots(withFooter.project, welcome, carried, ctx)).toContainEqual(spot)
    const built = dropOps(withFooter.project, welcome, carried, spot, ctx)
    if (!built.ok) throw new Error(built.faults[0]?.message)
    const done = applyAll(withFooter.project, built.ops, ctx)
    if (!done.ok) throw new Error(done.faults[0]?.message)
    const card = placeOf((done.project.screens[welcome] as Screen).root, 'n_footcard')
      ?.node as ScreenElement
    const trailing = card.props?.['trailing'] as ScreenElement[]
    expect(trailing.map((each) => each.id)).toEqual([
      'n_footbtn0',
      (carried as { node: ScreenElement }).node.id,
    ])
  })

  it('finds no seat for an element of a placed block, which moves in its block', () => {
    expect(
      readSpots(project, welcome, { kind: 'move', ids: ['n_placed00/n_promotxt'] }, ctx),
    ).toEqual([])
  })

  it('reads the seats of the screen with no check', () => {
    const screen = project.screens[welcome] as Screen
    const seats = seatsOf(screen, member('Text'), REGISTRY)
    expect(seats.every((seat) => !seat.here)).toBe(true)
    expect(seats.length).toBeGreaterThan(0)
  })
})
