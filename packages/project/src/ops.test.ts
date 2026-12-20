import { describe, expect, it } from 'vitest'

import type { Project, Screen, ScreenElement } from './model'
import {
  apply,
  applyAll,
  cloneToSystem,
  duplicateScreen,
  newElement,
  OPERATION_TYPES,
  operationFaults,
  removeElement,
  removeScreen,
  type Operation,
} from './ops'
import {
  canonical,
  counterIds,
  deepFreeze,
  REGISTRY,
  starterProject,
  wholeProjectFaults,
} from './ops.fixture'
import { toBase64 } from './base64'
import { placeOf } from './places'
import { ICON } from './project.fixture'
import { LIMITS } from './safe'

/**
 * What each operation does and refuses, case by case. The laws over generated sequences
 * (`ops-laws.test.ts`) hold every operation to undoing exactly and to leaving a lawful project;
 * this file holds the meaning of each one and the sentence each refusal says.
 */

const ctx = { registry: REGISTRY }
const WELCOME = 'scr_welcome0'
const SETTINGS = 'scr_settings'

function applied(project: Project, ...ops: Operation[]): Project {
  const result = applyAll(project, ops, ctx)
  if (!result.ok) throw new Error(JSON.stringify(result.faults))
  expect(wholeProjectFaults(result.project)).toEqual([])
  const back = applyAll(result.project, result.inverse, ctx)
  expect(back.ok && canonical(back.project)).toBe(canonical(project))
  return result.project
}

function refused(project: Project, ...ops: Operation[]): string[] {
  const result = applyAll(project, ops, ctx)
  expect(result.ok).toBe(false)
  expect(result.project).toBe(project)
  if (result.ok) return []
  return result.faults.map((fault) =>
    fault.file === undefined
      ? `${fault.path}: ${fault.message}`
      : `${fault.file} ${fault.path}: ${fault.message}`,
  )
}

const element = (project: Project, screen: string, id: string) =>
  placeOf((project.screens[screen] as { root: ScreenElement }).root, id)?.node as ScreenElement

const start = deepFreeze(starterProject())

describe('an operation’s own fields', () => {
  it('are checked before anything changes, with the field named', () => {
    expect(operationFaults(null)).toEqual([
      { path: 'op', message: 'an operation is an object whose `type` names it' },
    ])
    expect(operationFaults({ type: 'element.explode' })).toEqual([
      { path: 'op.type', message: '`element.explode` is not an operation' },
    ])
    expect(
      operationFaults({ type: 'element.remove', screen: 'scr_welcome0', id: 'nope', extra: 1 }),
    ).toEqual([
      { path: 'op.id', message: 'is an id: a prefix, an underscore and eight characters' },
      { path: 'op.extra', message: '`element.remove` has no field `extra`' },
    ])
    expect(
      operationFaults({
        type: 'element.insert',
        screen: WELCOME,
        parent: 'n_welcome0',
        index: -1,
        node: {},
      }),
    ).toEqual([{ path: 'op.index', message: 'is a whole number from 0' }])
    expect(operationFaults({ type: 'project.setMain', main: { system: 'plain' } })).toEqual([
      { path: 'op.main', message: 'is a system and a palette, `{ "system": …, "palette": … }`' },
    ])
  })

  it('refuse an element of a placed block, named as the run-time walk names it', () => {
    const inside = 'n_placed00/n_promotxt'
    const message =
      '`n_placed00/n_promotxt` names an element of the block placed as `n_placed00`, which the ' +
      'screen does not hold — change the block with `block.set`, and every place it is placed ' +
      'changes with it'
    expect(refused(start, { type: 'element.remove', screen: WELCOME, id: inside })).toEqual([
      `op.id: ${message}`,
    ])
    expect(
      refused(start, {
        type: 'element.move',
        screen: WELCOME,
        id: 'n_heading0',
        parent: 'n_placed00/n_promo000',
        index: 0,
      }),
    ).toEqual([
      'op.parent: `n_placed00/n_promo000` names an element of the block placed as `n_placed00`, ' +
        'which the screen does not hold — change the block with `block.set`, and every place it ' +
        'is placed changes with it',
    ])
    const changed = applied(start, {
      type: 'block.set',
      id: 'blk_promo000',
      root: {
        id: 'n_promo000',
        component: 'Card',
        props: { label: 'Summer offer' },
        children: [{ id: 'n_promotxt', component: 'Text', children: ['Twelve percent off.'] }],
      },
    })
    expect(changed.blocks['blk_promo000']?.root.children).toEqual([
      { id: 'n_promotxt', component: 'Text', children: ['Twelve percent off.'] },
    ])
  })

  it('refuse hostile values for every operation without throwing', () => {
    const hostile = [null, 1, 'x', [], {}, { id: 1 }, { component: 7 }, -1, Number.NaN]
    for (const type of OPERATION_TYPES) {
      for (const value of hostile) {
        const op = {
          type,
          id: value,
          screen: value,
          parent: value,
          index: value,
          node: value,
          name: value,
          path: value,
          field: value,
          value,
          system: value,
          palette: value,
          block: value,
          asset: value,
          data: value,
          frame: value,
          group: value,
          arrow: value,
          note: value,
          thread: value,
          comment: value,
          state: value,
          wrapper: value,
          text: value,
          from: value,
          to: value,
          main: value,
          resolved: value,
        } as unknown as Operation
        expect(() => apply(start, op, ctx), `${type} with ${JSON.stringify(value)}`).not.toThrow()
        expect(apply(start, op, ctx).ok).toBe(false)
      }
    }
  })
})

describe('the project', () => {
  it('is renamed, given a main pairing and reordered', () => {
    const next = applied(
      start,
      { type: 'project.rename', name: 'Holidays' },
      { type: 'project.setMain', main: { system: 'pastel', palette: 'azure' } },
      { type: 'project.reorder', screens: [SETTINGS, WELCOME] },
    )
    expect(next.manifest).toMatchObject({
      name: 'Holidays',
      main: { system: 'pastel', palette: 'azure' },
      screens: [SETTINGS, WELCOME],
    })
  })

  it('refuses a main pairing it does not hold and an order that drops a screen', () => {
    expect(
      refused(start, { type: 'project.setMain', main: { system: 'press', palette: 'azure' } }),
    ).toEqual([
      'project.json $.main.system: `press` is no system of the project — name a system the project holds',
    ])
    expect(refused(start, { type: 'project.reorder', screens: [WELCOME] })).toEqual([
      'op.screens: a new order lists every screen once',
    ])
  })
})

describe('screens', () => {
  it('are refused while a frame, an arrow or a thread points at them, naming each', () => {
    expect(refused(start, { type: 'screen.remove', id: WELCOME })).toEqual([
      'op.id: the screen is still used by the frame `frm_phone000`, the frame `frm_desktop0`, ' +
        'the arrow `arw_settings`, the thread `thr_thread01`',
    ])
  })

  it('are removed with everything that points at them by `removeScreen`', () => {
    const built = removeScreen(start, WELCOME)
    expect(built.ok && built.ops.map((op) => op.type)).toEqual([
      'group.set',
      'arrow.remove',
      'thread.remove',
      'frame.remove',
      'frame.remove',
      'screen.remove',
    ])
    const next = applied(start, ...(built.ok ? built.ops : []))
    expect(next.manifest.screens).toEqual([SETTINGS])
    expect(next.canvas.groups[0]?.frames).toEqual([])
  })

  it('set a field, and remove an optional one', () => {
    const next = applied(
      start,
      { type: 'screen.set', id: WELCOME, field: 'purpose', value: 'Where a trip begins.' },
      { type: 'screen.set', id: WELCOME, field: 'theme' },
    )
    expect(next.screens[WELCOME]?.purpose).toBe('Where a trip begins.')
    expect(next.screens[WELCOME]).not.toHaveProperty('theme')
  })

  it('refuse a name the spec refuses, a name another screen has, and an unknown field', () => {
    expect(
      refused(start, { type: 'screen.set', id: WELCOME, field: 'name', value: 'welcome view' }),
    ).toEqual(['screens/ $.name: "welcome view" does not match /^[A-Z][A-Za-z0-9]*$/'])
    expect(
      refused(start, { type: 'screen.set', id: WELCOME, field: 'name', value: 'SettingsView' }),
    ).toEqual([
      'screens/settings-view.json $.name: the screen writes `screens/settings-view.json`, as `scr_welcome0` does — each screen has a name of its own',
    ])
    expect(
      refused(start, { type: 'screen.set', id: WELCOME, field: 'root' as 'name', value: {} }),
    ).toEqual(['op.field: a screen sets name, purpose, theme, inputs, types, platform'])
  })

  it('are copied with fresh ids, states remapped, and a frame beside the original', () => {
    const make = counterIds(9000)
    const built = duplicateScreen(start, WELCOME, { newId: make })
    if (!built.ok) throw new Error('refused')
    const next = applied(start, ...built.ops)
    const [add, frame] = built.ops as [
      Extract<Operation, { type: 'screen.add' }>,
      Extract<Operation, { type: 'frame.add' }>,
    ]
    expect(add.screen.name).toBe('WelcomeViewCopy')
    expect(next.manifest.screens).toEqual([WELCOME, add.screen.id, SETTINGS])
    const settingsButton = (add.screen.root.children?.[4] as ScreenElement)
      .children?.[1] as ScreenElement
    expect(settingsButton.id).not.toBe('n_settings')
    expect(add.screen.states?.[1]?.id).not.toBe('st_signedin')
    expect(settingsButton.states).toEqual([add.screen.states?.[1]?.id])
    expect(frame.frame).toMatchObject({
      screen: add.screen.id,
      x: 1760 + 80,
      width: 390,
      state: add.screen.states?.[0]?.id,
    })
  })

  it('are cloned to another pairing under a name that says which', () => {
    const built = cloneToSystem(
      start,
      SETTINGS,
      { system: 'pastel', palette: 'azure' },
      { newId: counterIds(9100) },
    )
    if (!built.ok) throw new Error('refused')
    const add = built.ops[0] as Extract<Operation, { type: 'screen.add' }>
    expect(add.screen).toMatchObject({
      name: 'SettingsViewPastel',
      theme: { system: 'pastel', palette: 'azure' },
    })
    applied(start, ...built.ops)
    expect(cloneToSystem(start, SETTINGS, { system: 'press', palette: 'azure' }, {}).ok).toBe(false)
  })
})

describe('elements', () => {
  const text = (id: string, words: string): ScreenElement => ({
    id,
    component: 'Text',
    children: [words],
  })

  it('are inserted into children and into a prop, and a prop holding a value takes no other', () => {
    const next = applied(start, {
      type: 'element.insert',
      screen: WELCOME,
      parent: 'n_welcome0',
      index: 1,
      node: text('n_inserted', 'Hello'),
    })
    expect((next.screens[WELCOME]?.root.children?.[1] as ScreenElement).id).toBe('n_inserted')
    expect(
      refused(start, {
        type: 'element.insert',
        screen: WELCOME,
        parent: 'n_promo000',
        index: 0,
        node: text('n_inserted', 'Hello'),
      }),
    ).toEqual(['op.parent: the screen holds no element `n_promo000`'])
    expect(
      refused(start, {
        type: 'element.insert',
        screen: WELCOME,
        parent: 'n_welcome0',
        index: 9,
        node: text('n_inserted', 'Hello'),
      }),
    ).toEqual(['op.index: is past the end of the children'])
  })

  it('keep a slot’s form: one value, or a list of one when `list` is set', () => {
    const card = (list: boolean) =>
      applied(
        start,
        {
          type: 'element.insert',
          screen: WELCOME,
          parent: 'n_welcome0',
          index: 0,
          node: { id: 'n_cardslot', component: 'Card', props: { label: 'Trip' } },
        },
        {
          type: 'element.insert',
          screen: WELCOME,
          parent: 'n_cardslot',
          slot: 'trailing',
          index: 0,
          node: { id: 'n_badge000', component: 'Badge', children: ['New'] },
          ...(list ? { list: true as const } : {}),
        },
      )
    expect(element(card(false), WELCOME, 'n_cardslot').props?.['trailing']).toMatchObject({
      id: 'n_badge000',
    })
    expect(element(card(true), WELCOME, 'n_cardslot').props?.['trailing']).toMatchObject([
      { id: 'n_badge000' },
    ])
    expect(
      refused(card(false), {
        type: 'element.insert',
        screen: WELCOME,
        parent: 'n_cardslot',
        slot: 'trailing',
        index: 0,
        node: { id: 'n_badge001', component: 'Badge', children: ['Hot'] },
      }),
    ).toEqual(['op.slot: the prop `trailing` holds a value already; set it to a list to hold more'])
  })

  it('refuse an id the project has, and a node with no id', () => {
    expect(
      refused(start, {
        type: 'element.insert',
        screen: WELCOME,
        parent: 'n_welcome0',
        index: 0,
        node: text('n_heading0', 'Twice'),
      }),
    ).toEqual([
      'op: `n_heading0` would be the id of two parts of the project — every id names one thing',
    ])
    expect(
      refused(start, {
        type: 'element.insert',
        screen: WELCOME,
        parent: 'n_welcome0',
        index: 0,
        node: { component: 'Text', children: ['No id'] } as ScreenElement,
      }),
    ).toEqual(['op.node: a node is an element or a placed block, with its id'])
  })

  it('are removed, but not the root, and not while an arrow starts on them', () => {
    expect(refused(start, { type: 'element.remove', screen: WELCOME, id: 'n_welcome0' })).toEqual([
      'op.id: the root cannot be removed',
    ])
    expect(refused(start, { type: 'element.remove', screen: WELCOME, id: 'n_settings' })).toEqual([
      'canvas.json $.arrows[0].from.element: `n_settings` is no element of the screen',
    ])
    const built = removeElement(start, WELCOME, 'n_actions0')
    expect(built.ok && built.ops).toEqual([
      { type: 'arrow.remove', id: 'arw_settings' },
      { type: 'element.remove', screen: WELCOME, id: 'n_actions0' },
    ])
  })

  it('keep a thread on a removed element, which loses its place', () => {
    const next = applied(start, { type: 'element.remove', screen: WELCOME, id: 'n_heading0' })
    expect(next.comments[0]?.on).toEqual({ screen: WELCOME, element: 'n_heading0' })
  })

  it('move among siblings and into another element, never into themselves', () => {
    const next = applied(start, {
      type: 'element.move',
      screen: WELCOME,
      id: 'n_heading0',
      parent: 'n_actions0',
      index: 2,
    })
    expect(
      element(next, WELCOME, 'n_actions0').children?.map((child) => (child as ScreenElement).id),
    ).toEqual(['n_start000', 'n_settings', 'n_heading0'])
    expect(
      refused(start, {
        type: 'element.move',
        screen: WELCOME,
        id: 'n_actions0',
        parent: 'n_actions0',
        index: 0,
      }),
    ).toEqual(['op.parent: an element cannot move into itself'])
  })

  it('wrap several siblings, and unwrap back into the same places', () => {
    const next = applied(start, {
      type: 'element.wrap',
      screen: WELCOME,
      id: 'n_heading0',
      wrapper: { id: 'n_wrapper0', component: 'Stack', props: { gap: 1 } },
      count: 2,
    })
    const wrapper = element(next, WELCOME, 'n_wrapper0')
    expect(wrapper.children?.length).toBe(2)
    expect(next.screens[WELCOME]?.root.children?.length).toBe(4)
    const back = applied(next, { type: 'element.unwrap', screen: WELCOME, id: 'n_wrapper0' })
    expect(canonical(back)).toBe(canonical(start))
  })

  it('wrap and unwrap the root', () => {
    const wrapped = applied(start, {
      type: 'element.wrap',
      screen: WELCOME,
      id: 'n_welcome0',
      wrapper: { id: 'n_rootwrap', component: 'Stack' },
    })
    expect((wrapped.screens[WELCOME]?.root as ScreenElement).id).toBe('n_rootwrap')
    expect(refused(start, { type: 'element.unwrap', screen: WELCOME, id: 'n_welcome0' })).toEqual([
      'op.id: the element’s place holds one element, and it has several children',
    ])
  })

  it('set and remove a prop, and a patch lands with the exception it declares', () => {
    const next = applied(start, {
      type: 'element.setProp',
      screen: WELCOME,
      id: 'n_welcome0',
      name: 'gap',
    })
    expect(element(next, WELCOME, 'n_welcome0').props).toBeUndefined()
    expect(
      refused(start, {
        type: 'element.setProp',
        screen: WELCOME,
        id: 'n_welcome0',
        name: 'patch',
        value: { $object: { gap: 1 } },
      }),
    ).toEqual([
      'screens/welcome-view.json $.root: `Stack` is a rung-3 exception and is not declared — add "exception": { "rung": 3, "because": "…" }',
    ])
    applied(
      start,
      {
        type: 'element.setProp',
        screen: WELCOME,
        id: 'n_welcome0',
        name: 'patch',
        value: { $object: { gap: 1 } },
      },
      {
        type: 'element.setException',
        screen: WELCOME,
        id: 'n_welcome0',
        exception: { rung: 3, because: 'The hero sits closer than the system’s rhythm allows.' },
      },
    )
  })

  it('replace, insert and remove text', () => {
    const next = applied(
      start,
      { type: 'element.setText', screen: WELCOME, id: 'n_heading0', index: 0, text: 'Hello' },
      {
        type: 'element.setText',
        screen: WELCOME,
        id: 'n_heading0',
        index: 1,
        text: ' there',
        insert: true,
      },
    )
    expect(element(next, WELCOME, 'n_heading0').children).toEqual(['Hello', ' there'])
    expect(
      refused(start, {
        type: 'element.setText',
        screen: WELCOME,
        id: 'n_welcome0',
        index: 0,
        text: 'x',
      }),
    ).toEqual(['op.index: no text child is at this index'])
  })

  it('show in named states only, and a state the screen lacks is refused', () => {
    applied(start, {
      type: 'element.setStates',
      screen: WELCOME,
      id: 'n_start000',
      states: ['st_signedou'],
    })
    expect(
      refused(start, {
        type: 'element.setStates',
        screen: WELCOME,
        id: 'n_start000',
        states: ['st_nowhere0'],
      }),
    ).toEqual([
      'screens/welcome-view.json $.root.children[4].children[0].states[0]: `st_nowhere0` is no state of this screen — name a state the screen declares in `states`',
    ])
  })
})

describe('states', () => {
  it('are added, renamed and removed, and refused while something shows in them', () => {
    const next = applied(
      start,
      {
        type: 'state.add',
        screen: SETTINGS,
        state: { id: 'st_digest00', name: 'Digest on', data: { digest: true } },
      },
      { type: 'state.set', screen: SETTINGS, id: 'st_digest00', name: 'With the digest' },
    )
    expect(next.screens[SETTINGS]?.states).toEqual([
      { id: 'st_digest00', name: 'With the digest', data: { digest: true } },
    ])
    expect(refused(start, { type: 'state.remove', screen: WELCOME, id: 'st_signedin' })).toEqual([
      'op.id: the state is still used by the element `n_settings`',
    ])
    expect(
      refused(start, {
        type: 'state.add',
        screen: SETTINGS,
        state: { id: 'st_digest00', name: 'X', data: { nope: 1 } },
      }),
    ).toEqual([
      'screens/settings-view.json $.states[0].data.nope: `nope` is no input of the screen — a state holds values for the inputs the screen declares',
    ])
  })
})

describe('systems and palettes', () => {
  it('rename every reference with the document', () => {
    const next = applied(
      start,
      { type: 'system.rename', from: 'pastel', to: 'soft-pastel' },
      { type: 'palette.rename', from: 'neutral', to: 'ink' },
    )
    expect(next.screens[WELCOME]?.theme).toEqual({ system: 'soft-pastel', palette: 'amethyst' })
    expect(next.manifest.main).toEqual({ system: 'plain', palette: 'ink' })
    expect(next.systems['plain']?.defaultPalette).toBe('ink')
    expect(Object.keys(next.systems)).toEqual(['plain', 'soft-pastel'])
    expect(next.systems['soft-pastel']?.name).toBe('soft-pastel')
  })

  it('are refused while worn, and a name that is not kebab-case', () => {
    expect(refused(start, { type: 'system.remove', name: 'pastel' })).toEqual([
      'op.name: the system is still worn by the screen `scr_welcome0`',
    ])
    expect(refused(start, { type: 'palette.remove', name: 'neutral' })).toEqual([
      'op.name: the palette is still worn by the project’s main pairing, the system `plain`, as its default',
    ])
    expect(refused(start, { type: 'system.rename', from: 'plain', to: 'Plain' })).toEqual([
      'op.to: a name is kebab-case',
    ])
  })

  it('set a field by its path and leave no empty object behind on undo', () => {
    const next = applied(start, {
      type: 'system.set',
      name: 'plain',
      path: ['overrides', 'radius', 'md'],
      value: 6,
    })
    expect(next.systems['plain']?.overrides).toEqual({ radius: { md: 6 } })
    const result = apply(
      start,
      { type: 'system.set', name: 'plain', path: ['overrides', 'radius', 'md'], value: 6 },
      ctx,
    )
    expect(result.ok && result.inverse).toEqual({
      type: 'system.set',
      name: 'plain',
      path: ['overrides'],
    })
  })

  it('are re-parsed after a change, and a change the theme refuses is refused', () => {
    expect(
      refused(start, {
        type: 'system.set',
        name: 'plain',
        path: ['overrides', 'radius'],
        value: { sm: 20, md: 4 },
      }),
    ).toEqual([
      "systems/plain.json $.overrides.radius: radius must stay monotone: merged ladder is sm 20 / md 4 / lg 14 over geometry 'soft' (4/8/14)",
    ])
    expect(
      refused(start, { type: 'palette.set', name: 'azure', path: ['accentHue'], value: 'blue' }),
    ).toEqual([expect.stringMatching(/^palettes\/azure\.json \$\.accentHue: /)])
    expect(
      refused(start, { type: 'system.set', name: 'plain', path: ['name'], value: 'other' }),
    ).toEqual(['op.path: a system is renamed by `system.rename`'])
  })

  it('leave a member exception to the system work, as the checker reads no member’s tokens', () => {
    const next = applied(start, {
      type: 'system.set',
      name: 'plain',
      path: ['overrides', 'exceptions'],
      value: [
        {
          component: 'nobody',
          family: 'radius',
          class: 'control',
          step: 'pill',
          because: 'A test of the law.',
        },
      ],
    })
    expect(next.systems['plain']?.overrides?.exceptions).toHaveLength(1)
  })

  it('change an item of a list in place, and remove one only with its whole list', () => {
    const exception = {
      component: 'card',
      family: 'radius',
      class: 'surface',
      step: 'lg',
      because: 'Cards sit on photographs and need a softer corner.',
    }
    const listed = applied(start, {
      type: 'system.set',
      name: 'plain',
      path: ['overrides', 'exceptions'],
      value: [exception],
    })
    const stepped = applied(listed, {
      type: 'system.set',
      name: 'plain',
      path: ['overrides', 'exceptions', 0, 'step'],
      value: 'sm',
    })
    expect(stepped.systems['plain']?.overrides?.exceptions?.[0]?.step).toBe('sm')
    expect(
      refused(listed, {
        type: 'system.set',
        name: 'plain',
        path: ['overrides', 'exceptions', 0],
      }),
    ).toEqual(['op.path: an item is removed by setting its whole list'])
    const unchanged = applyAll(
      start,
      [{ type: 'system.set', name: 'plain', path: ['overrides', 'radius'] }],
      ctx,
    )
    expect(unchanged.ok && unchanged.project.systems['plain']).toEqual(start.systems['plain'])
  })

  it('replace a whole document at the empty path', () => {
    const next = applied(start, {
      type: 'palette.set',
      name: 'azure',
      path: [],
      value: { ...start.palettes['azure'], accentHue: 200 },
    })
    expect(next.palettes['azure']?.accentHue).toBe(200)
  })
})

describe('blocks and assets', () => {
  it('are refused while placed or used', () => {
    expect(refused(start, { type: 'block.remove', id: 'blk_promo000' })).toEqual([
      'op.id: the block is still placed by the screen `scr_welcome0`',
    ])
    expect(refused(start, { type: 'asset.remove', id: 'ast_hero0000' })).toEqual([
      'op.id: the asset is still used by the screen `scr_welcome0`',
    ])
  })

  it('check every screen that places a changed block', () => {
    expect(
      refused(start, {
        type: 'block.set',
        id: 'blk_promo000',
        root: { id: 'n_promo000', component: 'Buton' },
      }),
    ).toEqual([
      'blocks/promo-card.json $.root: where `WelcomeView` places it at `$.root.children[3]`: no component called `Buton` — did you mean `Button`?',
    ])
  })

  it('refuse a block that places itself', () => {
    expect(
      refused(start, {
        type: 'block.set',
        id: 'blk_promo000',
        root: {
          id: 'n_promo000',
          component: 'Card',
          children: [{ $block: 'blk_promo000', id: 'n_loop0000' }],
        },
      }),
    ).toEqual([
      'blocks/promo-card.json $.root: the block places itself, through the blocks it places — a block cannot hold itself',
    ])
  })

  it('keep an asset’s bytes, held to its kind’s size', () => {
    const bytes = new TextEncoder().encode(ICON)
    const next = applied(start, {
      type: 'asset.add',
      asset: { id: 'ast_logo0000', kind: 'icon', name: 'Logo', file: 'logo.svg' },
      data: toBase64(bytes),
    })
    expect(next.files['ast_logo0000']).toEqual(bytes)
    expect(
      refused(start, {
        type: 'asset.add',
        asset: { id: 'ast_logo0000', kind: 'icon', name: 'Logo', file: 'logo.svg' },
        data: toBase64(new Uint8Array(LIMITS.icon + 1)),
      }),
    ).toEqual(['op.data: an icon may be at most 64 KB, and this one is 64 KB (65537 bytes)'])
    expect(
      refused(start, {
        type: 'asset.add',
        asset: { id: 'ast_logo0000', kind: 'icon', name: 'Logo', file: 'logo.svg' },
        data: 'not base64!',
      }),
    ).toEqual(['op.data: is the file’s bytes in base64'])
  })
})

describe('the canvas and the comments', () => {
  it('refuse a frame a group holds, a note a thread is on, and a missing state', () => {
    expect(refused(start, { type: 'frame.remove', id: 'frm_phone000' })).toEqual([
      'op.id: the frame is still used by the group `grp_welcome0`',
    ])
    expect(refused(start, { type: 'note.remove', id: 'nte_legal000' })).toEqual([
      'op.id: the note is still used by the thread `thr_thread02`',
    ])
    expect(
      refused(start, {
        type: 'frame.set',
        id: 'frm_settings',
        field: 'state',
        value: 'st_signedin',
      }),
    ).toEqual(['canvas.json $.frames[2].state: `st_signedin` is no state of the screen'])
  })

  it('add, resolve and remove comments', () => {
    const next = applied(
      start,
      {
        type: 'comment.add',
        thread: 'thr_thread01',
        comment: {
          id: 'cmt_reply000',
          author: 'Lin',
          at: '2026-01-05T12:00:00.000Z',
          text: 'Yes.',
        },
      },
      { type: 'thread.resolve', id: 'thr_thread01', resolved: true },
    )
    expect(next.comments[0]).toMatchObject({
      resolved: true,
      comments: [{}, { id: 'cmt_reply000' }],
    })
  })
})

describe('a new element', () => {
  it('fills what its member requires, and gives every element an id', () => {
    const made = newElement('Card', REGISTRY, { newId: counterIds(0) })
    expect(made).toEqual({ ok: true, element: { id: 'n_00000001', component: 'Card' } })
    expect(newElement('Image', REGISTRY, { newId: counterIds(0) })).toEqual({
      ok: true,
      element: { id: 'n_00000001', component: 'Image', props: { alt: 'Text', src: 'Text' } },
    })
    expect(newElement('Heading', REGISTRY, { newId: counterIds(0) })).toMatchObject({
      element: { children: ['Heading'] },
    })
    expect(newElement('Bespoke', REGISTRY, { newId: counterIds(0) })).toMatchObject({
      element: { props: { reason: 'Text' } },
    })
    expect(newElement('SettingsRow.Group', REGISTRY, { newId: counterIds(0) }).ok).toBe(true)
  })

  it('is refused for a member a design cannot write, with the reason', () => {
    expect(newElement('Buton', REGISTRY)).toEqual({
      ok: false,
      faults: [{ path: 'member', message: 'the vocabulary has no member `Buton`' }],
    })
    const wired = newElement('DataTable', REGISTRY)
    expect(wired.ok).toBe(false)
  })
})

describe('every member', () => {
  it('that a new element is made for is lawful on a screen, and a refusal names the prop', () => {
    let made = 0
    for (const member of REGISTRY.components) {
      const result = newElement(member.name, REGISTRY, { newId: counterIds(80_000) })
      if (!result.ok) {
        expect(result.faults[0]?.message, member.name).toMatch(
          /^requires (`\w+`, which needs data shaped for code|a handler \(`\w+`\) a design cannot say)$/,
        )
        continue
      }
      made += 1
      const placed = applyAll(
        start,
        [
          {
            type: 'element.insert',
            screen: WELCOME,
            parent: 'n_welcome0',
            index: 0,
            node: result.element,
          },
        ],
        ctx,
      )
      expect(placed.ok && placed.project !== start, member.name).toBe(true)
    }
    expect(made).toBeGreaterThan(REGISTRY.components.length / 2)
  })
})

describe('nodes inside a value form and blocks inside blocks', () => {
  const listed = (project: Project) =>
    applied(project, {
      type: 'element.insert',
      screen: SETTINGS,
      parent: (project.screens[SETTINGS]?.root as ScreenElement).id as string,
      index: 0,
      node: {
        id: 'n_list0000',
        component: 'Stack',
        children: [
          {
            $each: 'items',
            as: 'item',
            element: { id: 'n_eachtext', component: 'Text', children: [{ $: 'item' }] },
          },
        ],
      },
    })

  it('refuse to take, wrap or unwrap a node a value form places', () => {
    const withList = applied(start, {
      type: 'screen.set',
      id: SETTINGS,
      field: 'inputs',
      value: [...(start.screens[SETTINGS]?.inputs ?? []), { name: 'items', type: 'string[]' }],
    })
    const project = listed(withList)
    for (const op of [
      { type: 'element.remove', screen: SETTINGS, id: 'n_eachtext' },
      {
        type: 'element.wrap',
        screen: SETTINGS,
        id: 'n_eachtext',
        wrapper: { id: 'n_wrapper0', component: 'Stack' },
      },
      { type: 'element.move', screen: SETTINGS, id: 'n_eachtext', parent: 'n_list0000', index: 0 },
    ] as Operation[]) {
      expect(refused(project, op)[0], op.type).toMatch(/^op\.id: /)
    }
    applied(project, {
      type: 'element.setProp',
      screen: SETTINGS,
      id: 'n_eachtext',
      name: 'tone',
      value: 'secondary',
    })
  })

  it('refuse a block another block places, and an asset a block uses, naming the block', () => {
    const inner: Operation = {
      type: 'block.add',
      block: {
        id: 'blk_inner000',
        name: 'Inner',
        root: {
          id: 'n_inner000',
          component: 'Image',
          props: { src: { $asset: 'ast_hero0000' }, alt: 'A hill' },
        },
      },
    }
    const outer: Operation = {
      type: 'block.add',
      block: {
        id: 'blk_outer000',
        name: 'Outer',
        root: {
          id: 'n_outer000',
          component: 'Stack',
          children: [{ $block: 'blk_inner000', id: 'n_innerat0' }],
        },
      },
    }
    const project = applied(start, inner, outer)
    expect(refused(project, { type: 'block.remove', id: 'blk_inner000' })).toEqual([
      'op.id: the block is still placed by the block `blk_outer000`',
    ])
    const placed = applied(project, {
      type: 'element.insert',
      screen: SETTINGS,
      parent: (project.screens[SETTINGS]?.root as ScreenElement).id as string,
      index: 0,
      node: { $block: 'blk_outer000', id: 'n_outerat0' },
    })
    expect(refused(placed, { type: 'asset.remove', id: 'ast_hero0000' })).toEqual([
      'op.id: the asset is still used by the screen `scr_welcome0`, the block `blk_inner000`',
    ])
    expect(
      refused(placed, {
        type: 'block.set',
        id: 'blk_inner000',
        root: { id: 'n_inner000', component: 'Image', props: { alt: 'A hill' } },
      }),
    ).toEqual([
      'blocks/inner.json $.root: where `SettingsView` places it at `$.root.children[0].children[0]`: `Image` is missing its required prop `src`',
    ])
  })
})

describe('refusals that name the field at fault', () => {
  const GONE = 'scr_nowhere0'
  const theWelcome = start.screens[WELCOME] as Screen
  const cases: [string, Record<string, unknown>, string | string[]][] = [
    [
      'an empty project name',
      { type: 'project.rename', name: '  ' },
      'op.name: a project has a name',
    ],
    [
      'a block order that drops a block',
      { type: 'project.reorder', blocks: [] },
      'op.blocks: a new order lists every block once',
    ],
    [
      'a screen added with no id, root or inputs, and a state of the wrong shape',
      {
        type: 'screen.add',
        screen: { name: 'Odd', theme: 'plain', states: [{ id: 'st_x0000000' }] },
      },
      [
        'op.screen.id: a screen has an id',
        'op.screen.root: a screen holds one element at its root',
        'op.screen.theme: is a system and a palette, `{ "system": …, "palette": … }`',
        'op.screen.states[0]: a state is `{ "id", "name", "data" }`',
        'op.screen.inputs: a screen lists its inputs',
      ],
    ],
    [
      'a screen added with an id the project has',
      { type: 'screen.add', screen: theWelcome },
      'op.screen.id: the project has a screen `scr_welcome0` already',
    ],
    [
      'a screen added past the end of the list',
      { type: 'screen.add', screen: { ...theWelcome, id: 'scr_another0' }, index: 9 },
      'op.index: is past the end of the project’s screens',
    ],
    [
      'a screen removed that is not there',
      { type: 'screen.remove', id: GONE },
      'op.id: the project has no such screen',
    ],
    [
      'a field set on a screen that is not there',
      { type: 'screen.set', id: GONE, field: 'purpose', value: 'x' },
      'op.id: the project has no such screen',
    ],
    [
      'a required field removed',
      { type: 'screen.set', id: WELCOME, field: 'purpose' },
      'op.value: a screen has its purpose',
    ],
    [
      'a theme that is no pairing',
      { type: 'screen.set', id: WELCOME, field: 'theme', value: 'plain' },
      'op.value: is a system and a palette, `{ "system": …, "palette": … }`',
    ],
    [
      'a screen replaced that is not there',
      { type: 'screen.replace', id: GONE, screen: theWelcome },
      'op.id: the project has no such screen',
    ],
    [
      'a screen replaced by one with no root',
      { type: 'screen.replace', id: WELCOME, screen: { ...theWelcome, root: 'none' } },
      'op.screen.root: a screen holds one element at its root',
    ],
    [
      'a screen replaced by one with another id',
      { type: 'screen.replace', id: WELCOME, screen: { ...theWelcome, id: SETTINGS } },
      'op.screen.id: a screen keeps its id',
    ],
    [
      'an element inserted into a screen that is not there',
      {
        type: 'element.insert',
        screen: GONE,
        parent: 'n_welcome0',
        index: 0,
        node: { id: 'n_new00000', component: 'Text' },
      },
      'op.screen: the project has no such screen',
    ],
    [
      'an element inserted under a parent that is not there',
      {
        type: 'element.insert',
        screen: WELCOME,
        parent: 'n_missing0',
        index: 0,
        node: { id: 'n_new00000', component: 'Text' },
      },
      'op.parent: the screen holds no element `n_missing0`',
    ],
    [
      'an element inserted with `children` as its slot',
      {
        type: 'element.insert',
        screen: WELCOME,
        parent: 'n_welcome0',
        slot: 'children',
        index: 0,
        node: { id: 'n_new00000', component: 'Text' },
      },
      'op.slot: children are put in with no `slot`',
    ],
    [
      'an element inserted into an empty prop past its start',
      {
        type: 'element.insert',
        screen: WELCOME,
        parent: 'n_welcome0',
        slot: 'trailing',
        index: 1,
        node: { id: 'n_new00000', component: 'Text' },
      },
      'op.index: the prop `trailing` is empty, so the index is 0',
    ],
    [
      'an element removed from a screen that is not there',
      { type: 'element.remove', screen: GONE, id: 'n_heading0' },
      'op.screen: the project has no such screen',
    ],
    [
      'an element removed that the screen does not hold',
      { type: 'element.remove', screen: WELCOME, id: 'n_missing0' },
      'op.id: the screen holds no element `n_missing0`',
    ],
    [
      'an element moved that the screen does not hold',
      { type: 'element.move', screen: WELCOME, id: 'n_missing0', parent: 'n_welcome0', index: 0 },
      'op.id: the screen holds no element `n_missing0`',
    ],
    [
      'an element moved under a parent that is not there',
      { type: 'element.move', screen: WELCOME, id: 'n_heading0', parent: 'n_missing0', index: 0 },
      'op.parent: the screen holds no element `n_missing0`',
    ],
    [
      'a wrap of an element the screen does not hold',
      {
        type: 'element.wrap',
        screen: WELCOME,
        id: 'n_missing0',
        wrapper: { id: 'n_wrapper0', component: 'Stack' },
      },
      'op.id: the screen holds no element `n_missing0`',
    ],
    [
      'a wrapper with no id',
      { type: 'element.wrap', screen: WELCOME, id: 'n_heading0', wrapper: { component: 'Stack' } },
      'op.wrapper: a wrapper is an element with its id',
    ],
    [
      'a wrapper that brings children',
      {
        type: 'element.wrap',
        screen: WELCOME,
        id: 'n_heading0',
        wrapper: { id: 'n_wrapper0', component: 'Stack', children: ['x'] },
      },
      'op.wrapper.children: a wrapper comes with no children: it takes those it wraps',
    ],
    [
      'a wrap of no nodes',
      {
        type: 'element.wrap',
        screen: WELCOME,
        id: 'n_heading0',
        wrapper: { id: 'n_wrapper0', component: 'Stack' },
        count: 0,
      },
      'op.count: a wrap takes one node or more',
    ],
    [
      'a wrap of the root and a sibling it has not got',
      {
        type: 'element.wrap',
        screen: WELCOME,
        id: 'n_welcome0',
        wrapper: { id: 'n_wrapper0', component: 'Stack' },
        count: 2,
      },
      'op.count: the root is one node',
    ],
    [
      'a wrap of more nodes than there are',
      {
        type: 'element.wrap',
        screen: WELCOME,
        id: 'n_start000',
        wrapper: { id: 'n_wrapper0', component: 'Stack' },
        count: 3,
      },
      'op.count: is more than the nodes there',
    ],
    [
      'an unwrap of an element the screen does not hold',
      { type: 'element.unwrap', screen: WELCOME, id: 'n_missing0' },
      'op.id: the screen holds no element `n_missing0`',
    ],
    [
      'an unwrap of a placed block',
      { type: 'element.unwrap', screen: WELCOME, id: 'n_placed00' },
      'op.id: a placed block holds no children to unwrap',
    ],
    [
      'a prop set on an element the screen does not hold',
      { type: 'element.setProp', screen: WELCOME, id: 'n_missing0', name: 'gap', value: 2 },
      'op.id: the screen holds no element `n_missing0`',
    ],
    [
      'a prop set on a placed block',
      { type: 'element.setProp', screen: WELCOME, id: 'n_placed00', name: 'gap', value: 2 },
      'op.id: a placed block has no props',
    ],
    [
      'children set as a prop',
      { type: 'element.setProp', screen: WELCOME, id: 'n_heading0', name: 'children', value: [] },
      'op.name: children are not a prop',
    ],
    [
      'text set on an element the screen does not hold',
      { type: 'element.setText', screen: WELCOME, id: 'n_missing0', index: 0, text: 'x' },
      'op.id: the screen holds no element `n_missing0`',
    ],
    [
      'text set on a placed block',
      { type: 'element.setText', screen: WELCOME, id: 'n_placed00', index: 0, text: 'x' },
      'op.id: a placed block has no text',
    ],
    [
      'no text inserted',
      {
        type: 'element.setText',
        screen: WELCOME,
        id: 'n_heading0',
        index: 0,
        text: null,
        insert: true,
      },
      'op.text: text is inserted as a string',
    ],
    [
      'text inserted past the end',
      {
        type: 'element.setText',
        screen: WELCOME,
        id: 'n_heading0',
        index: 5,
        text: 'x',
        insert: true,
      },
      'op.index: is past the end of the children',
    ],
    [
      'an exception on an element the screen does not hold',
      { type: 'element.setException', screen: WELCOME, id: 'n_missing0' },
      'op.id: the screen holds no element `n_missing0`',
    ],
    [
      'an exception on a placed block',
      { type: 'element.setException', screen: WELCOME, id: 'n_placed00' },
      'op.id: a placed block takes no exception',
    ],
    [
      'states on an element the screen does not hold',
      { type: 'element.setStates', screen: WELCOME, id: 'n_missing0', states: ['st_signedin'] },
      'op.id: the screen holds no element `n_missing0`',
    ],
    [
      'states on a placed block',
      { type: 'element.setStates', screen: WELCOME, id: 'n_placed00', states: ['st_signedin'] },
      'op.id: a placed block shows where it is placed',
    ],
    [
      'a state named twice',
      {
        type: 'element.setStates',
        screen: WELCOME,
        id: 'n_start000',
        states: ['st_signedin', 'st_signedin'],
      },
      'op.states: lists a state twice',
    ],
    [
      'a state added to a screen that is not there',
      { type: 'state.add', screen: GONE, state: { id: 'st_new00000', name: 'New', data: {} } },
      'op.screen: the project has no such screen',
    ],
    [
      'a state of the wrong shape',
      { type: 'state.add', screen: WELCOME, state: { id: 'st_new00000', name: 'New' } },
      'op.state: a state is `{ "id", "name", "data" }`',
    ],
    [
      'a state added past the end',
      {
        type: 'state.add',
        screen: WELCOME,
        state: { id: 'st_new00000', name: 'New', data: {} },
        index: 7,
      },
      'op.index: is past the end of the screen’s states',
    ],
    [
      'a state removed from a screen that is not there',
      { type: 'state.remove', screen: GONE, id: 'st_signedin' },
      'op.screen: the project has no such screen',
    ],
    [
      'a state removed that the screen does not have',
      { type: 'state.remove', screen: SETTINGS, id: 'st_signedin' },
      'op.id: the screen has no such state',
    ],
    [
      'a state set on a screen that is not there',
      { type: 'state.set', screen: GONE, id: 'st_signedin', name: 'x' },
      'op.screen: the project has no such screen',
    ],
    [
      'a state set that the screen does not have',
      { type: 'state.set', screen: SETTINGS, id: 'st_signedin', name: 'x' },
      'op.id: the screen has no such state',
    ],
    [
      'a system with no name',
      { type: 'system.add', system: { kind: 'x' } },
      'op.system: a system has a name',
    ],
    [
      'a system the project has',
      { type: 'system.add', system: start.systems['plain'] },
      'op.system.name: the project has a system `plain` already',
    ],
    [
      'a system removed that is not there',
      { type: 'system.remove', name: 'press' },
      'op.name: the project has no such system',
    ],
    [
      'a palette renamed that is not there',
      { type: 'palette.rename', from: 'ocean', to: 'sea' },
      'op.from: the project has no such palette',
    ],
    [
      'a palette renamed to a name the project has',
      { type: 'palette.rename', from: 'azure', to: 'neutral' },
      'op.to: the project has a palette `neutral` already',
    ],
    [
      'a palette set that is not there',
      { type: 'palette.set', name: 'ocean', path: ['accentHue'], value: 200 },
      'op.name: the project has no such palette',
    ],
    [
      'a whole palette set to a number',
      { type: 'palette.set', name: 'azure', path: [], value: 7 },
      'op.value: a palette is an object',
    ],
    [
      'an item of a list that is not there',
      { type: 'system.set', name: 'plain', path: ['fonts', 9], value: 'x' },
      'op.path: no item 9 is there to change',
    ],
    [
      'a key below a value that is not an object',
      { type: 'palette.set', name: 'azure', path: ['accentHue', 'deep'], value: 1 },
      'op.path: `deep` is a key of an object, and this is not one',
    ],
    [
      'a block with no root',
      { type: 'block.add', block: { id: 'blk_new00000', name: 'New' } },
      'op.block: a block has an id, a name and one element at its root',
    ],
    [
      'a block whose purpose is a number',
      {
        type: 'block.add',
        block: {
          id: 'blk_new00000',
          name: 'New',
          purpose: 3,
          root: { id: 'n_new00000', component: 'Text' },
        },
      },
      'op.block.purpose: is a sentence',
    ],
    [
      'a block the project has',
      { type: 'block.add', block: start.blocks['blk_promo000'] },
      'op.block.id: the project has this block already',
    ],
    [
      'a block added past the end',
      {
        type: 'block.add',
        block: { id: 'blk_new00000', name: 'New', root: { id: 'n_new00000', component: 'Text' } },
        index: 4,
      },
      'op.index: is past the end of the project’s blocks',
    ],
    [
      'a block removed that is not there',
      { type: 'block.remove', id: 'blk_nowhere0' },
      'op.id: the project has no such block',
    ],
    [
      'a block set that is not there',
      { type: 'block.set', id: 'blk_nowhere0', name: 'x' },
      'op.id: the project has no such block',
    ],
    [
      'a block set to a root that is no element',
      { type: 'block.set', id: 'blk_promo000', root: { name: 'Card' } },
      'op.root: a block holds one element',
    ],
    [
      'an asset of no known kind',
      { type: 'asset.add', asset: { id: 'ast_new00000', kind: 'video', name: 'Clip' }, data: '' },
      'op.asset: an asset has an id, a kind (font, icon or image), a name and a file',
    ],
    [
      'an asset the project has',
      { type: 'asset.add', asset: start.assets['ast_hero0000'], data: '' },
      'op.asset.id: the project has this asset already',
    ],
    [
      'an asset removed that is not there',
      { type: 'asset.remove', id: 'ast_nowhere0' },
      'op.id: the project has no such asset',
    ],
    [
      'a frame with no id',
      { type: 'frame.add', frame: { screen: WELCOME } },
      'op.frame: a frame has an id',
    ],
    [
      'a frame added past the end',
      { type: 'frame.add', frame: { ...start.canvas.frames[0], id: 'frm_new00000' }, index: 9 },
      'op.index: is past the end of the frames',
    ],
    [
      'a frame removed that is not there',
      { type: 'frame.remove', id: 'frm_nowhere0' },
      'op.id: the canvas has no such frame',
    ],
    [
      'a frame set that is not there',
      { type: 'frame.set', id: 'frm_nowhere0', field: 'x', value: 1 },
      'op.id: the canvas has no such item',
    ],
    [
      'a frame field that is not one',
      { type: 'frame.set', id: 'frm_phone000', field: 'colour', value: 1 },
      'op.field: a frame sets screen, x, y, width, height, state, mode, dir, theme',
    ],
    [
      'a frame without its width',
      { type: 'frame.set', id: 'frm_phone000', field: 'width' },
      'op.value: a frame has its width',
    ],
    [
      'an arrow from nowhere',
      {
        type: 'arrow.add',
        arrow: { id: 'arw_new00000', from: 'n_start000', to: { screen: SETTINGS } },
      },
      'op.arrow: an arrow runs from an element of a screen to a screen',
    ],
    [
      'a note field that is not one',
      { type: 'note.set', id: 'nte_legal000', field: 'colour', value: 'red' },
      'op.field: a note sets x, y, width, text, kind',
    ],
    [
      'a thread with no comments',
      { type: 'thread.add', thread: { id: 'thr_new00000', on: { note: 'nte_legal000' } } },
      'op.thread: a thread has an id, what it is on, and its comments',
    ],
    [
      'a thread added past the end',
      {
        type: 'thread.add',
        thread: { id: 'thr_new00000', on: { note: 'nte_legal000' }, resolved: false, comments: [] },
        index: 5,
      },
      'op.index: is past the end of the threads',
    ],
    [
      'a thread removed that is not there',
      { type: 'thread.remove', id: 'thr_nowhere0' },
      'op.id: the project has no such thread',
    ],
    [
      'a thread resolved that is not there',
      { type: 'thread.resolve', id: 'thr_nowhere0', resolved: true },
      'op.id: the project has no such thread',
    ],
    [
      'a comment on a thread that is not there',
      {
        type: 'comment.add',
        thread: 'thr_nowhere0',
        comment: { id: 'cmt_new00000', author: 'Ada', at: '2026-01-07T09:00:00.000Z', text: 'Hm.' },
      },
      'op.thread: the project has no such thread',
    ],
    [
      'a comment with no time',
      {
        type: 'comment.add',
        thread: 'thr_thread01',
        comment: { id: 'cmt_new00000', author: 'Ada', text: 'Hm.' },
      },
      'op.comment: a comment has an id, an author, a time and text',
    ],
    [
      'a comment added past the end',
      {
        type: 'comment.add',
        thread: 'thr_thread01',
        comment: { id: 'cmt_new00000', author: 'Ada', at: '2026-01-07T09:00:00.000Z', text: 'Hm.' },
        index: 3,
      },
      'op.index: is past the end of the thread',
    ],
    [
      'a comment removed from a thread that is not there',
      { type: 'comment.remove', thread: 'thr_nowhere0', id: 'cmt_comment1' },
      'op.thread: the project has no such thread',
    ],
    [
      'a comment removed that the thread does not hold',
      { type: 'comment.remove', thread: 'thr_thread01', id: 'cmt_comment2' },
      'op.id: the thread has no such comment',
    ],
    [
      'an element inserted into the settings screen under a parent of the welcome screen',
      {
        type: 'element.insert',
        screen: SETTINGS,
        parent: 'n_welcome0',
        index: 0,
        node: { id: 'n_new00000', component: 'Text' },
      },
      `op.parent: the screen holds no element \`n_welcome0\``,
    ],
  ]

  it.each(cases)('refuse %s, naming the field and changing nothing', (_name, op, expected) => {
    expect(refused(start, op as Operation)).toEqual(Array.isArray(expected) ? expected : [expected])
  })
})

describe('nodes in a prop', () => {
  const badge = (id: string, words: string): ScreenElement => ({
    id,
    component: 'Badge',
    children: [words],
  })
  /** A card whose `trailing` prop holds one badge, or a list of two. */
  const carded = (list: boolean) =>
    applied(start, {
      type: 'element.insert',
      screen: WELCOME,
      parent: 'n_welcome0',
      index: 0,
      node: {
        id: 'n_cardslot',
        component: 'Card',
        props: {
          label: 'Trip',
          trailing: list
            ? [badge('n_badge000', 'New'), badge('n_badge001', 'Hot')]
            : badge('n_badge000', 'New'),
        },
      },
    })

  it('wrap the one node a prop holds, and refuse to wrap more', () => {
    const one = carded(false)
    const wrapped = applied(one, {
      type: 'element.wrap',
      screen: WELCOME,
      id: 'n_badge000',
      wrapper: { id: 'n_wrapper0', component: 'Inline' },
    })
    expect(element(wrapped, WELCOME, 'n_cardslot').props?.['trailing']).toMatchObject({
      id: 'n_wrapper0',
      children: [{ id: 'n_badge000' }],
    })
    applied(wrapped, { type: 'element.unwrap', screen: WELCOME, id: 'n_wrapper0' })
    expect(
      refused(one, {
        type: 'element.wrap',
        screen: WELCOME,
        id: 'n_badge000',
        wrapper: { id: 'n_wrapper0', component: 'Inline' },
        count: 2,
      }),
    ).toEqual(['op.count: the prop `trailing` holds one node'])
  })

  it('wrap and unwrap nodes of a list a prop holds, and insert into it at an index', () => {
    const two = carded(true)
    const wrapped = applied(two, {
      type: 'element.wrap',
      screen: WELCOME,
      id: 'n_badge000',
      wrapper: { id: 'n_wrapper0', component: 'Inline' },
      count: 2,
    })
    expect(element(wrapped, WELCOME, 'n_cardslot').props?.['trailing']).toMatchObject([
      { id: 'n_wrapper0', children: [{ id: 'n_badge000' }, { id: 'n_badge001' }] },
    ])
    const unwrapped = applied(wrapped, {
      type: 'element.unwrap',
      screen: WELCOME,
      id: 'n_wrapper0',
    })
    expect(canonical(unwrapped)).toBe(canonical(two))
    const three = applied(two, {
      type: 'element.insert',
      screen: WELCOME,
      parent: 'n_cardslot',
      slot: 'trailing',
      index: 1,
      node: badge('n_badge002', 'Last'),
    })
    expect(
      (element(three, WELCOME, 'n_cardslot').props?.['trailing'] as ScreenElement[]).map(
        (item) => item.id,
      ),
    ).toEqual(['n_badge000', 'n_badge002', 'n_badge001'])
    expect(
      refused(two, {
        type: 'element.insert',
        screen: WELCOME,
        parent: 'n_cardslot',
        slot: 'trailing',
        index: 3,
        node: badge('n_badge002', 'Last'),
      }),
    ).toEqual(['op.index: is past the end of the prop `trailing`'])
  })

  it('unwrap only an element whose first child is a node', () => {
    const texted = applied(start, {
      type: 'element.insert',
      screen: WELCOME,
      parent: 'n_welcome0',
      index: 0,
      node: { id: 'n_texted00', component: 'Stack', children: ['Loose words'] },
    })
    expect(refused(texted, { type: 'element.unwrap', screen: WELCOME, id: 'n_texted00' })).toEqual([
      'op.id: the element’s first child is not a node with an id',
    ])
  })
})
