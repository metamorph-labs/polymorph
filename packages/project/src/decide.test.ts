import { describe, expect, it } from 'vitest'

import { decide, oneOffs, repeated, type Decision } from './decide'
import type { ScreenElement, Project } from './model'
import { applyAll, type Operation } from './ops'
import { setPin } from './system'
import { places } from './places'
import { isElementValue } from './tree'
import { counterIds, deepFreeze, REGISTRY, starterProject, wholeProjectFaults } from './ops.fixture'

/**
 * The one-off-or-update decision: the lowest rung that makes a wish on one element, the system
 * update that makes it for every element of the member, and the refusals of both when a floor
 * would break. Then the one-offs a project holds and the ones that repeat.
 */

const WELCOME = 'scr_welcome0'
const SETTINGS = 'scr_settings'
const BECAUSE = 'The offer card sits on a photograph and needs more room.'

const card = (id: string): ScreenElement => {
  const text: ScreenElement = {
    id: `${id.slice(0, -1)}t`,
    component: 'Text',
    children: ['Ten days in Lisbon.'],
  }
  return { id, component: 'Card', props: { label: 'Offer' }, children: [text] }
}

/** The starter with a card in each screen, to decide wishes on. */
function withCards(): Project {
  const start = starterProject()
  const settingsRoot = (start.screens[SETTINGS]?.root as ScreenElement).id as string
  const result = applyAll(
    start,
    [
      {
        type: 'element.insert',
        screen: WELCOME,
        parent: 'n_welcome0',
        index: 1,
        node: card('n_cardone0'),
      },
      {
        type: 'element.insert',
        screen: SETTINGS,
        parent: settingsRoot,
        index: 0,
        node: card('n_cardtwo0'),
      },
    ],
    { registry: REGISTRY },
  )
  if (!result.ok) throw new Error(JSON.stringify(result.faults))
  return deepFreeze(result.project)
}

const project = withCards()
const ctx = () => ({ registry: REGISTRY, newId: counterIds(7000) })

function applied(start: Project, ops: Operation[]): Project {
  const result = applyAll(start, ops, ctx())
  if (!result.ok) throw new Error(JSON.stringify(result.faults))
  expect(wholeProjectFaults(result.project)).toEqual([])
  return result.project
}

const way = (decision: Decision) => decision.oneOff

describe('the one-off', () => {
  it('is the element’s own prop when its member offers the wish', () => {
    const decision = decide(
      project,
      WELCOME,
      'n_welcome0',
      { kind: 'space', side: 'gap', step: 6 },
      '',
      ctx(),
    )
    expect(way(decision)).toEqual({
      ok: true,
      rung: 1,
      ops: [{ type: 'element.setProp', screen: WELCOME, id: 'n_welcome0', name: 'gap', value: 6 }],
    })
  })

  it('is a density or tone scope around the element, declared as rung 2', () => {
    const density = way(
      decide(project, WELCOME, 'n_heading0', { kind: 'density', value: 'compact' }, BECAUSE, ctx()),
    )
    expect(density).toMatchObject({
      ok: true,
      rung: 2,
      ops: [
        {
          type: 'element.wrap',
          id: 'n_heading0',
          wrapper: {
            component: 'DensityScope',
            props: { value: 'compact' },
            exception: { rung: 2, because: BECAUSE },
          },
        },
      ],
    })
    const tone = way(
      decide(project, WELCOME, 'n_cardone0', { kind: 'tone', value: 'inverse' }, BECAUSE, ctx()),
    )
    expect(tone).toMatchObject({
      ok: true,
      rung: 2,
      ops: [{ wrapper: { component: 'ToneScope' } }],
    })
    if (tone.ok) applied(project, tone.ops)
  })

  it('is the patch where the member has one, keeping the fields already patched', () => {
    const first = way(
      decide(project, WELCOME, 'n_cardone0', { kind: 'space', side: 'p', step: 7 }, BECAUSE, ctx()),
    )
    if (!first.ok) throw new Error(JSON.stringify(first.faults))
    expect(first.rung).toBe(3)
    const patched = applied(project, first.ops)
    const second = way(
      decide(patched, WELCOME, 'n_cardone0', { kind: 'radius', step: 'lg' }, BECAUSE, ctx()),
    )
    expect(second).toMatchObject({
      ok: true,
      rung: 3,
      ops: [
        { name: 'patch', value: { $object: { p: 7, radius: 'lg' } } },
        { type: 'element.setException' },
      ],
    })
  })

  it('is a Bespoke zone when nothing lower expresses the wish', () => {
    const decision = way(
      decide(project, WELCOME, 'n_start000', { kind: 'radius', step: 'pill' }, BECAUSE, ctx()),
    )
    expect(decision).toMatchObject({
      ok: true,
      rung: 4,
      ops: [
        {
          type: 'element.wrap',
          wrapper: { component: 'Bespoke', props: { reason: BECAUSE }, exception: { rung: 4 } },
        },
      ],
    })
    if (decision.ok) applied(project, decision.ops)
  })

  it('reads a part’s own props, and wraps a part it cannot change', () => {
    const group = places(project.screens[SETTINGS]!.root).find(
      (place) => isElementValue(place.node) && place.node.component === 'SettingsRow.Group',
    )?.node as ScreenElement
    const decision = way(
      decide(
        project,
        SETTINGS,
        group.id as string,
        { kind: 'density', value: 'comfortable' },
        BECAUSE,
        ctx(),
      ),
    )
    expect(decision).toMatchObject({ ok: true, rung: 2 })
    if (decision.ok) applied(project, decision.ops)
  })

  it('states its reason above rung 1', () => {
    expect(
      way(
        decide(
          project,
          WELCOME,
          'n_cardone0',
          { kind: 'space', side: 'p', step: 7 },
          'more room',
          ctx(),
        ),
      ),
    ).toEqual({
      ok: false,
      faults: [
        {
          path: 'because',
          message: 'a one-off above rung 1 states its reason in at least four words',
        },
      ],
    })
  })

  it('is refused when the pairing it draws in already breaks a contrast floor', () => {
    const pin = setPin(project, 'amethyst', 'dark', 'text.primary', '#1a1a1a')
    if (!pin.ok) throw new Error('refused')
    const failing = applied(project, pin.ops)
    const tone = way(
      decide(failing, WELCOME, 'n_cardone0', { kind: 'tone', value: 'inverse' }, BECAUSE, ctx()),
    )
    expect(tone.ok).toBe(false)
    expect(!tone.ok && tone.faults[0]?.message).toMatch(/text\.primary on bg/)
  })

  it('is refused when a density would draw a control below the target size', () => {
    const plain = project.systems['plain']!
    const tight: Project = {
      ...project,
      systems: {
        ...project.systems,
        plain: { ...plain, overrides: { controlHeight: { sm: 24, md: 25, lg: 26 } } },
      },
    }
    const decision = decide(
      tight,
      SETTINGS,
      'n_cardtwo0',
      { kind: 'density', value: 'compact' },
      BECAUSE,
      ctx(),
    )
    expect(decision.oneOff.ok).toBe(false)
    expect(!decision.oneOff.ok && decision.oneOff.faults.map((fault) => fault.message)).toEqual([
      '--pm-control-height-lg would be 22px, below the 24px a pointer target needs',
      '--pm-control-height-md would be 22px, below the 24px a pointer target needs',
      '--pm-control-height-sm would be 20px, below the 24px a pointer target needs',
    ])
    expect(decision.update.ok).toBe(false)
  })

  it('is refused for a wish that is not one, and an element the screen does not hold', () => {
    expect(
      decide(
        project,
        WELCOME,
        'n_cardone0',
        { kind: 'space', side: 'm', step: 3 } as never,
        BECAUSE,
        ctx(),
      ).oneOff,
    ).toEqual({
      ok: false,
      faults: [{ path: 'wish', message: 'a space wish names its side: gap, p, px or py' }],
    })
    expect(
      decide(project, WELCOME, 'n_nowhere0', { kind: 'radius', step: 'sm' }, BECAUSE, ctx()).update,
    ).toEqual({
      ok: false,
      faults: [{ path: 'element', message: 'the screen holds no element `n_nowhere0`' }],
    })
  })
})

describe('a wish', () => {
  const refusals: [string, unknown, string][] = [
    ['no object', 'more room', 'a wish is an object whose `kind` names it'],
    [
      'an unknown kind',
      { kind: 'colour' },
      'a wish is a space step, a radius step, a tone or a density',
    ],
    [
      'a space step off the ladder',
      { kind: 'space', side: 'p', step: 11 },
      'a space wish names a step of the ladder, 0 to 10',
    ],
    [
      'a space step that is no whole number',
      { kind: 'space', side: 'gap', step: 1.5 },
      'a space wish names a step of the ladder, 0 to 10',
    ],
    [
      'a radius step that is none',
      { kind: 'radius', step: 'huge' },
      'a radius wish names a step: none, sm, md, lg, pill',
    ],
    ['a tone other than inverse', { kind: 'tone', value: 'brand' }, 'a tone wish is `inverse`'],
    [
      'a density that is none',
      { kind: 'density', value: 'roomy' },
      'a density wish names one of compact, standard, comfortable',
    ],
  ]

  it.each(refusals)('is refused when it is %s, for both ways', (_name, wish, message) => {
    const decision = decide(project, WELCOME, 'n_cardone0', wish as never, BECAUSE, ctx())
    expect(decision).toEqual({
      oneOff: { ok: false, faults: [{ path: 'wish', message }] },
      update: { ok: false, faults: [{ path: 'wish', message }] },
    })
  })

  it('is refused on a screen the project does not hold', () => {
    expect(
      decide(project, 'scr_nowhere0', 'n_cardone0', { kind: 'radius', step: 'sm' }, BECAUSE, ctx())
        .oneOff,
    ).toEqual({
      ok: false,
      faults: [{ path: 'screen', message: 'the project has no such screen' }],
    })
  })
})

describe('the system update', () => {
  it('is a member exception on the class the member reads, with its reach', () => {
    const update = decide(
      project,
      WELCOME,
      'n_cardone0',
      { kind: 'space', side: 'p', step: 7 },
      BECAUSE,
      ctx(),
    ).update
    expect(update).toMatchObject({
      ok: true,
      system: 'pastel',
      ops: [
        {
          type: 'system.set',
          name: 'pastel',
          path: ['overrides', 'exceptions'],
          value: [
            { component: 'card', family: 'inset', class: 'surface', step: 7, because: BECAUSE },
          ],
        },
      ],
      impact: {
        members: ['Card'],
        screens: [{ screen: WELCOME, elements: ['n_cardone0'], placements: ['n_placed00'] }],
      },
    })
    if (update.ok) applied(project, update.ops)
    const radius = decide(
      project,
      WELCOME,
      'n_start000',
      { kind: 'radius', step: 'pill' },
      BECAUSE,
      ctx(),
    ).update
    expect(radius).toMatchObject({
      ok: true,
      ops: [{ value: [{ component: 'button', class: 'control', step: 'pill' }] }],
    })
  })

  it('is the system’s density, reaching every member that reads a token the density changes', () => {
    const update = decide(
      project,
      SETTINGS,
      'n_cardtwo0',
      { kind: 'density', value: 'compact' },
      BECAUSE,
      ctx(),
    ).update
    expect(update).toMatchObject({
      ok: true,
      system: 'plain',
      ops: [{ type: 'system.set', name: 'plain', path: ['axes', 'density'], value: 'compact' }],
    })
    expect(update.ok && update.impact.tokens).toContain('--pm-control-height-md')
    expect(update.ok && update.impact.members).toContain('Button')
  })

  it('is refused for a tone, a gap, one axis of padding and a class the member does not read', () => {
    const refused = (decision: Decision) =>
      decision.update.ok ? '' : decision.update.faults[0]?.message
    expect(
      refused(
        decide(project, WELCOME, 'n_cardone0', { kind: 'tone', value: 'inverse' }, BECAUSE, ctx()),
      ),
    ).toMatch(/does not decide/)
    expect(
      refused(
        decide(
          project,
          WELCOME,
          'n_welcome0',
          { kind: 'space', side: 'gap', step: 2 },
          BECAUSE,
          ctx(),
        ),
      ),
    ).toMatch(/no class/)
    expect(
      refused(
        decide(
          project,
          WELCOME,
          'n_cardone0',
          { kind: 'space', side: 'px', step: 2 },
          BECAUSE,
          ctx(),
        ),
      ),
    ).toMatch(/one axis/)
    expect(
      refused(
        decide(project, WELCOME, 'n_heading0', { kind: 'radius', step: 'lg' }, BECAUSE, ctx()),
      ),
    ).toBe('`Heading` reads no radius class, so no member exception reaches it')
  })
})

describe('the one-offs a project holds', () => {
  it('reads what a scope and a zone do to the members they hold, and a block’s own', () => {
    let next = project
    const context = ctx()
    for (const wish of [
      { kind: 'density', value: 'compact' },
      { kind: 'tone', value: 'inverse' },
    ] as const) {
      const decision = way(decide(next, WELCOME, 'n_cardone0', wish, BECAUSE, context))
      if (!decision.ok) throw new Error(JSON.stringify(decision.faults))
      next = applied(next, decision.ops)
    }
    const zoned = applied(next, [
      {
        type: 'block.set',
        id: 'blk_promo000',
        root: {
          id: 'n_promo000',
          component: 'ThirdParty',
          props: { library: 'maps', reason: 'licensed map' },
          exception: { rung: 4, because: 'The map comes from a library the product licenses.' },
        },
      },
    ])
    expect(
      oneOffs(zoned).map(({ component, member, wish, rung, ...where }) => [
        'block' in where ? where.block : where.screen,
        component,
        member,
        wish,
        rung,
      ]),
    ).toEqual([
      [WELCOME, 'DensityScope', 'Card', 'density compact', 2],
      [WELCOME, 'ToneScope', 'Card', 'tone inverse', 2],
      ['blk_promo000', 'ThirdParty', 'ThirdParty', 'thirdparty licensed map', 4],
    ])
  })

  it('lists each with its reason, and the ones that repeat the same wish on the same member', () => {
    let next = project
    for (const [screen, id] of [
      [WELCOME, 'n_cardone0'],
      [SETTINGS, 'n_cardtwo0'],
    ] as const) {
      const decision = way(
        decide(next, screen, id, { kind: 'space', side: 'p', step: 7 }, BECAUSE, ctx()),
      )
      if (!decision.ok) throw new Error(JSON.stringify(decision.faults))
      next = applied(next, decision.ops)
    }
    const once = way(
      decide(next, WELCOME, 'n_start000', { kind: 'radius', step: 'pill' }, BECAUSE, ctx()),
    )
    if (!once.ok) throw new Error(JSON.stringify(once.faults))
    next = applied(next, once.ops)
    expect(oneOffs(next)).toEqual([
      expect.objectContaining({
        screen: WELCOME,
        element: 'n_cardone0',
        member: 'Card',
        rung: 3,
        because: BECAUSE,
        wish: 'patch {"p":7}',
      }),
      expect.objectContaining({ screen: WELCOME, component: 'Bespoke', member: 'Button', rung: 4 }),
      expect.objectContaining({ screen: SETTINGS, element: 'n_cardtwo0', member: 'Card', rung: 3 }),
    ])
    expect(repeated(next)).toEqual([
      {
        member: 'Card',
        wish: 'patch {"p":7}',
        rung: 3,
        places: [
          expect.objectContaining({ element: 'n_cardone0' }),
          expect.objectContaining({ element: 'n_cardtwo0' }),
        ],
      },
    ])
    expect(repeated(project)).toEqual([])
  })
})
