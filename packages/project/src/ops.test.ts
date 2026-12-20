import { describe, expect, it } from 'vitest'

import type { Element, Project } from './model'
import {
  apply,
  applyAll,
  ASSET_LIMITS,
  cloneToSystem,
  duplicateScreen,
  fromBase64,
  newElement,
  newId,
  OPERATION_TYPES,
  operationFaults,
  removeElement,
  removeScreen,
  toBase64,
  type Operation,
} from './ops'
import {
  canonical,
  counterIds,
  deepFreeze,
  REGISTRY,
  starterProject,
  wholeProjectFaults,
} from './testing/starter'
import { placeOf } from './places'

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
  return result.ok ? [] : result.faults.map((fault) => `${fault.path}: ${fault.message}`)
}

const element = (project: Project, screen: string, id: string) =>
  placeOf((project.screens[screen] as { root: Element }).root, id)?.node as Element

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
    ).toEqual(['manifest.main.system: names the system `press`, which is not here'])
    expect(refused(start, { type: 'project.reorder', screens: [WELCOME] })).toEqual([
      'op.screens: a new order lists every screen once',
    ])
  })
})

describe('screens', () => {
  it('are refused while a frame, an arrow or a thread points at them, naming each', () => {
    expect(refused(start, { type: 'screen.remove', id: WELCOME })).toEqual([
      'op.id: the screen is still used by the frame `frm_phone000`, the frame `frm_desktop0`, ' +
        'the arrow `arw_settings`, the thread `cmt_thread01`',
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
    ).toEqual([expect.stringMatching(/^screens\.scr_welcome0\.name: /)])
    expect(
      refused(start, { type: 'screen.set', id: WELCOME, field: 'name', value: 'SettingsView' }),
    ).toEqual(['screens.scr_settings.name: shares its file name with the screen `scr_welcome0`'])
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
    const settingsButton = (add.screen.root.children?.[4] as Element).children?.[1] as Element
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
  const text = (id: string, words: string): Element => ({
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
    expect((next.screens[WELCOME]?.root.children?.[1] as Element).id).toBe('n_inserted')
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
    ).toEqual(['n_heading0: the id `n_heading0` is used twice'])
    expect(
      refused(start, {
        type: 'element.insert',
        screen: WELCOME,
        parent: 'n_welcome0',
        index: 0,
        node: { component: 'Text', children: ['No id'] } as Element,
      }),
    ).toEqual(['op.node: a node is an element or a placed block, with its id'])
  })

  it('are removed, but not the root, and not while an arrow starts on them', () => {
    expect(refused(start, { type: 'element.remove', screen: WELCOME, id: 'n_welcome0' })).toEqual([
      'op.id: the root cannot be removed',
    ])
    expect(refused(start, { type: 'element.remove', screen: WELCOME, id: 'n_settings' })).toEqual([
      'canvas.arrows[0].from: starts at `n_settings`, which its screen does not hold',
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
      element(next, WELCOME, 'n_actions0').children?.map((child) => (child as Element).id),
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
    expect((wrapped.screens[WELCOME]?.root as Element).id).toBe('n_rootwrap')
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
      'screens.scr_welcome0.root: `Stack` is a rung-3 exception and is not declared — add "exception": { "rung": 3, "because": "…" }',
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
      'screens.scr_welcome0.root.children[4].children[0].states: shows in the state `st_nowhere0`, which the screen does not have',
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
      "screens.scr_settings.states[0].data.nope: gives a value to `nope`, which is not one of the screen's inputs",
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
      expect.stringMatching(/^systems\.plain\.overrides\.radius: radius must stay monotone/),
    ])
    expect(
      refused(start, { type: 'palette.set', name: 'azure', path: ['accentHue'], value: 'blue' }),
    ).toEqual([expect.stringMatching(/^palettes\.azure\.accentHue: /)])
    expect(
      refused(start, { type: 'system.set', name: 'plain', path: ['name'], value: 'other' }),
    ).toEqual(['op.path: a system is renamed by `system.rename`'])
  })

  it('hold a member exception to a member that reads the class it points at', () => {
    expect(
      refused(start, {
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
      }),
    ).toEqual([
      expect.stringMatching(
        /^systems\.plain\.overrides\.exceptions\[0\]: exceptions: no member called 'nobody'/,
      ),
    ])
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
      expect.stringMatching(/^blocks\.blk_promo000\.root: /),
      expect.stringMatching(/^screens\.scr_welcome0\.root\.children\[3\]: /),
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
          children: [{ $block: 'blk_promo000', id: 'n_loop0000' } as unknown as Element],
        },
      }),
    ).toContain('blocks.blk_promo000: places the block `blk_promo000` inside itself')
  })

  it('keep an asset’s bytes, held to its kind’s size', () => {
    const bytes = new Uint8Array([1, 2, 3, 250])
    const next = applied(start, {
      type: 'asset.add',
      asset: { id: 'ast_logo0000', kind: 'icon', name: 'Logo', file: 'logo.svg' },
      data: toBase64(bytes),
    })
    expect([...(next.files['ast_logo0000'] ?? [])]).toEqual([1, 2, 3, 250])
    expect(
      refused(start, {
        type: 'asset.add',
        asset: { id: 'ast_logo0000', kind: 'icon', name: 'Logo', file: 'logo.svg' },
        data: toBase64(new Uint8Array(ASSET_LIMITS.icon + 1)),
      }),
    ).toEqual(['op.data: an icon file holds at most 64 KB, and this one holds 65 KB'])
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
      'op.id: the note is still used by the thread `cmt_thread02`',
    ])
    expect(
      refused(start, {
        type: 'frame.set',
        id: 'frm_settings',
        field: 'state',
        value: 'st_signedin',
      }),
    ).toEqual([
      'canvas.frames[2].state: shows the state `st_signedin`, which its screen does not have',
    ])
  })

  it('add, resolve and remove comments', () => {
    const next = applied(
      start,
      {
        type: 'comment.add',
        thread: 'cmt_thread01',
        comment: {
          id: 'cmt_reply000',
          author: 'Lin',
          at: '2026-01-05T12:00:00.000Z',
          text: 'Yes.',
        },
      },
      { type: 'thread.resolve', id: 'cmt_thread01', resolved: true },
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
      parent: (project.screens[SETTINGS]?.root as Element).id as string,
      index: 0,
      node: {
        id: 'n_list0000',
        component: 'Stack',
        children: [
          {
            $each: 'items',
            as: 'item',
            element: { id: 'n_eachtext', component: 'Text', children: [{ $: 'item' }] },
          } as never,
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
    const inner = {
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
    } as unknown as Operation
    const outer = {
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
    } as unknown as Operation
    const project = applied(start, inner, outer)
    expect(refused(project, { type: 'block.remove', id: 'blk_inner000' })).toEqual([
      'op.id: the block is still placed by the block `blk_outer000`',
    ])
    const placed = applied(project, {
      type: 'element.insert',
      screen: SETTINGS,
      parent: (project.screens[SETTINGS]?.root as Element).id as string,
      index: 0,
      node: { $block: 'blk_outer000', id: 'n_outerat0' } as never,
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
      'blocks.blk_inner000.root: `Image` is missing its required prop `src`',
      'blocks.blk_outer000.root.children[0]: `Image` is missing its required prop `src`',
      'screens.scr_settings.root.children[0].children[0]: `Image` is missing its required prop `src`',
    ])
  })
})

describe('ids and bytes', () => {
  it('makes ids of the lasting form, and round-trips bytes through base64', () => {
    expect(newId('scr')).toMatch(/^scr_[a-z0-9]{8}$/)
    const bytes = new Uint8Array(70_000).map((_, index) => index % 256)
    expect([...(fromBase64(toBase64(bytes)) ?? [])]).toEqual([...bytes])
    expect(fromBase64('abc')).toBeNull()
  })
})
