import {
  applyAll,
  checkProject,
  compare,
  encodeLink,
  SCREEN_FORMAT,
  toFiles,
  type Block,
  type OperationFault,
  type Palette,
  type Screen,
  type System,
} from '@polymorph/project'
import { describe, expect, it, vi } from 'vitest'

import { REGISTRY } from '../../registry'
import { commandFor, typingIn } from '../shell/keys'
import { smallProject } from '../storage/project.fixture'
import { describeComparison } from './compare'
import { arrives, clearLink, linkIn, linkOps, readLink } from './link'
import {
  HOUSE_PALETTES,
  HOUSE_SYSTEMS,
  productName,
  projectFromLook,
  projectFromStarter,
  themeName,
} from './looks'
import { createProjectStore, saveMark } from './project-store'
import { createViewStore } from './view-store'

/**
 * Studio's state, in a real browser: the project store's changes, undo, redo, refusals and save
 * mark; the view store; a new project from a house look or the starter; a link's theme or
 * screen added to a project; the words a comparison is shown in; and the project's keys.
 */

const ctx = { registry: REGISTRY }

function openStore(options: { writable?: boolean } = {}) {
  const refused: { faults: OperationFault[]; label: string }[] = []
  const changes = vi.fn()
  const store = createProjectStore({
    registry: REGISTRY,
    onRefused: (faults, label) => refused.push({ faults, label }),
    onChange: changes,
  })
  store.open({
    project: smallProject(),
    place: { kind: 'none' },
    placeHolds: false,
    writable: options.writable ?? true,
  })
  return { store, refused, changes }
}

describe('the project store', () => {
  it('applies a labelled group, logs it, counts it and tells its owner', () => {
    const { store, changes } = openStore()
    const before = store.getSnapshot()
    const heard = vi.fn()
    store.subscribe(heard)
    expect(
      store.dispatch([{ type: 'project.rename', name: 'Courier' }], {
        label: 'Rename the project',
      }),
    ).toEqual({ ok: true })
    const after = store.getSnapshot()
    expect(after.project?.manifest.name).toBe('Courier')
    expect(after.history.past.map((entry) => entry.label)).toEqual(['Rename the project'])
    expect(after.log?.entries.map((entry) => entry.label)).toEqual(['Rename the project'])
    expect(after.revision).toBe(before.revision + 1)
    expect(heard).toHaveBeenCalled()
    expect(changes).toHaveBeenLastCalledWith(after)
  })

  it('undoes and redoes, each as a step of the log', () => {
    const { store } = openStore()
    store.dispatch([{ type: 'project.rename', name: 'Courier' }], { label: 'Rename the project' })
    expect(store.undo()).toEqual({ ok: true })
    expect(store.getSnapshot().project?.manifest.name).toBe('Relay')
    expect(store.getSnapshot().history.future).toHaveLength(1)
    expect(store.redo()).toEqual({ ok: true })
    expect(store.getSnapshot().project?.manifest.name).toBe('Courier')
    expect(store.getSnapshot().log?.entries.map((entry) => entry.label)).toEqual([
      'Rename the project',
      'Undo Rename the project',
      'Redo Rename the project',
    ])
  })

  it('merges the steps of one continued edit', () => {
    const { store } = openStore()
    for (const name of ['C', 'Co', 'Cou']) {
      store.dispatch([{ type: 'project.rename', name }], {
        label: 'Rename the project',
        tag: 'name',
      })
    }
    expect(store.getSnapshot().history.past).toHaveLength(1)
    store.undo()
    expect(store.getSnapshot().project?.manifest.name).toBe('Relay')
  })

  it('refuses a group the core refuses, changes nothing, and reports its faults with its label', () => {
    const { store, refused, changes } = openStore()
    const before = store.getSnapshot()
    changes.mockClear()
    const result = store.dispatch([{ type: 'screen.remove', id: 'scr_nothere0' }], {
      label: 'Delete the screen',
    })
    expect(result.ok).toBe(false)
    expect(store.getSnapshot()).toBe(before)
    expect(changes).not.toHaveBeenCalled()
    expect(refused).toHaveLength(1)
    expect(refused[0]?.label).toBe('Delete the screen')
    expect(refused[0]?.faults.length).toBeGreaterThan(0)
  })

  it('says nothing when there is nothing to undo', () => {
    const { store, refused } = openStore()
    expect(store.undo().ok).toBe(false)
    expect(refused).toEqual([])
  })

  it('refuses every change in a tab that only reads the project, and says why', () => {
    const { store, refused } = openStore({ writable: false })
    expect(store.dispatch([{ type: 'project.rename', name: 'X' }], { label: 'Rename' }).ok).toBe(
      false,
    )
    expect(refused[0]?.faults[0]?.message).toMatch(/another tab/)
    expect(store.getSnapshot().project?.manifest.name).toBe('Relay')
  })

  it('marks where the project is saved, by the revision each place holds', () => {
    const { store } = openStore()
    expect(saveMark(store.getSnapshot())).toEqual({ kind: 'unsaved' })
    store.saved({ browser: store.getSnapshot().revision })
    expect(saveMark(store.getSnapshot())).toEqual({ kind: 'browser' })
    store.saved({ place: store.getSnapshot().revision, at: { kind: 'folder', name: 'relay' } })
    expect(saveMark(store.getSnapshot())).toEqual({
      kind: 'place',
      place: { kind: 'folder', name: 'relay' },
    })
    store.dispatch([{ type: 'project.rename', name: 'Courier' }], { label: 'Rename the project' })
    expect(saveMark(store.getSnapshot())).toEqual({ kind: 'unsaved' })
  })

  it('names a version of the project as it is now', () => {
    const { store } = openStore()
    store.dispatch([{ type: 'project.rename', name: 'Courier' }], { label: 'Rename the project' })
    const version = store.nameVersion('First look')
    expect(version?.name).toBe('First look')
    expect(store.getSnapshot().log?.versions.map((held) => held.name)).toEqual(['First look'])
  })

  it('takes in a change made outside as a step that undo takes back', () => {
    const { store } = openStore()
    const project = store.getSnapshot().project!
    const renamed = applyAll(project, [{ type: 'project.rename', name: 'Outside' }], ctx)
    if (!renamed.ok) throw new Error('the rename is refused')
    const entry = {
      id: 'hst_outside0',
      at: new Date().toISOString(),
      label: 'Changes made outside Studio',
      ops: [{ type: 'project.rename' as const, name: 'Outside' }],
      inverse: renamed.inverse,
    }
    store.adopt(renamed.project, store.getSnapshot().log!, entry)
    expect(store.getSnapshot().project?.manifest.name).toBe('Outside')
    store.undo()
    expect(store.getSnapshot().project?.manifest.name).toBe('Relay')
  })
})

describe('the view store', () => {
  it('tells its listeners of a change, and of nothing when a change leaves it as it was', () => {
    const view = createViewStore()
    const heard = vi.fn()
    view.subscribe(heard)
    view.set({ selection: ['n_hello000'] })
    expect(heard).toHaveBeenCalledTimes(1)
    view.set({ selection: ['n_hello000'], device: 'desktop' })
    view.set({ panels: { design: true, history: false, inspector: true } })
    expect(heard).toHaveBeenCalledTimes(1)
    view.set({ device: 390, mode: 'dark', dir: 'rtl', state: 'st_empty000' })
    expect(view.getSnapshot()).toMatchObject({ device: 390, mode: 'dark', dir: 'rtl' })
    view.reset()
    expect(view.getSnapshot()).toMatchObject({
      selection: [],
      screen: null,
      state: null,
      mode: 'dark',
    })
  })
})

describe('a new project', () => {
  it('takes a house look under the product’s own name, as a project the core accepts', () => {
    const project = projectFromLook(
      { name: ' Brew & Co ', system: 'pastel', palette: 'ochre' },
      REGISTRY.version,
    )
    expect(project.manifest.name).toBe('Brew & Co')
    expect(project.manifest.main).toEqual({ system: 'brew-co', palette: 'brew-co' })
    expect(Object.keys(project.systems)).toEqual(['brew-co'])
    expect(project.systems['brew-co']?.defaultPalette).toBe('brew-co')
    expect(project.palettes['brew-co']?.moreContrast).toBeUndefined()
    expect('faults' in checkProject(project, REGISTRY)).toBe(false)
  })

  it('opens from every house system with every house palette', () => {
    for (const system of HOUSE_SYSTEMS) {
      const palette = HOUSE_PALETTES.find((held) => held.name === system.defaultPalette)!
      const project = projectFromLook(
        { name: 'Relay', system: system.name, palette: palette.name },
        REGISTRY.version,
      )
      const checked = checkProject(project, REGISTRY)
      expect('faults' in checked ? checked.faults : [], system.name).toEqual([])
    }
  })

  it('names the system and palette from the product, starting with a letter', () => {
    expect(themeName('Relay')).toBe('relay')
    expect(themeName('2 Fast 2 Furious')).toBe('fast-2-furious')
    expect(themeName('!!!')).toBe('product')
    expect(productName('   ')).toEqual({ fault: 'Give your product a name.' })
    expect(productName(' Relay ')).toEqual({ name: 'Relay' })
  })

  it('starts from the starter project’s files, renamed to the product', () => {
    const files = toFiles(smallProject())
    const made = projectFromStarter(files, 'Courier', REGISTRY)
    if ('fault' in made) throw new Error(made.fault)
    expect(made.project.manifest.name).toBe('Courier')
    expect(made.project.manifest.main).toEqual({ system: 'courier', palette: 'courier' })
    expect(made.project.systems['courier']?.defaultPalette).toBe('courier')
    expect(Object.keys(made.project.screens)).toEqual(['scr_welcome0'])
  })

  it('says why a starter that does not open is refused', () => {
    const made = projectFromStarter(new Map([['project.json', '{']]), 'Courier', REGISTRY)
    expect('fault' in made && made.fault).toMatch(/^The starter project does not open/)
  })
})

/** A screen a link carries: a block placed in a stack, and a state its text shows in. */
function linkedScreen(): { screen: Screen; blocks: Block[] } {
  const block: Block = {
    id: 'blk_promo000',
    name: 'Promo',
    root: { id: 'n_promo000', component: 'Text', children: ['Half price'] },
  }
  const screen: Screen = {
    spec: SCREEN_FORMAT,
    id: 'scr_welcome0',
    name: 'WelcomeView',
    purpose: 'Greets a person.',
    inputs: [],
    states: [{ id: 'st_first000', name: 'First', data: {} }],
    theme: { system: 'brew', palette: 'crema' },
    root: {
      id: 'n_stack000',
      component: 'Stack',
      children: [
        { id: 'n_hello000', component: 'Text', children: ['Hello'], states: ['st_first000'] },
        { $block: 'blk_promo000', id: 'n_place000' },
      ],
    },
  }
  return { screen, blocks: [block] }
}

describe('a link', () => {
  it('is read from the fragment, and cleared from the address bar', () => {
    expect(linkIn('#open=v1.theme.abc')).toBe('v1.theme.abc')
    expect(linkIn('#other')).toBeNull()
    const replace = vi.fn()
    const location = { hash: '#open=v1.theme.abc', pathname: '/studio', search: '?a=1' }
    clearLink(location as Location, { state: null, replaceState: replace } as unknown as History)
    expect(replace).toHaveBeenCalledWith(null, '', '/studio?a=1')
  })

  it('adds a theme as a system and a palette under names the project does not hold yet', async () => {
    const project = smallProject()
    const system = structuredClone(project.systems['plain']) as System
    const palette = structuredClone(project.palettes['neutral']) as Palette
    const payload = {
      kind: 'theme' as const,
      system: { ...system, register: 'A plainer plain, from an agent.' },
      palette: { ...palette, accentHue: (palette.accentHue + 40) % 360 },
    }
    const encoded = await encodeLink(payload)
    if ('fault' in encoded) throw new Error(encoded.fault)
    const read = await readLink(encoded.text, REGISTRY)
    if ('faults' in read) throw new Error(read.faults[0]?.message)
    expect(arrives(read.payload)).toBe('the system “plain” and the palette “neutral”')
    const applied = applyAll(project, linkOps(project, read.payload), ctx)
    if (!applied.ok) throw new Error(applied.faults[0]?.message)
    expect(Object.keys(applied.project.systems).sort()).toEqual(['plain', 'plain-2'])
    expect(applied.project.systems['plain-2']?.defaultPalette).toBe('neutral-2')
    expect(Object.keys(applied.project.palettes).sort()).toEqual(['neutral', 'neutral-2'])
  })

  it('adds nothing for a theme the project holds already', () => {
    const project = smallProject()
    const payload = {
      kind: 'theme' as const,
      system: structuredClone(project.systems['plain']) as System,
      palette: structuredClone(project.palettes['neutral']) as Palette,
    }
    expect(linkOps(project, payload)).toEqual([])
  })

  it('adds a screen with the theme it carries, and the screen wears it', () => {
    const project = smallProject()
    const { screen, blocks } = linkedScreen()
    const system = structuredClone(project.systems['plain']) as System
    const palette = structuredClone(project.palettes['neutral']) as Palette
    const own = { ...palette, name: 'dusk', accentHue: (palette.accentHue + 90) % 360 }
    const payload = { kind: 'screen' as const, screen, blocks, theme: { system, palette: own } }
    expect(arrives(payload)).toBe(
      'the screen “Welcome view” and the block it places, in the system “plain” and the palette “dusk”',
    )
    const applied = applyAll(project, linkOps(project, payload), ctx)
    if (!applied.ok) throw new Error(applied.faults[0]?.message)
    const added = Object.values(applied.project.screens).find((held) => held.id !== 'scr_welcome0')!
    // The system is the project's own already; the palette is new.
    expect(Object.keys(applied.project.systems)).toEqual(['plain'])
    expect(applied.project.palettes['dusk']).toBeDefined()
    expect(added.theme).toEqual({ system: 'plain', palette: 'dusk' })

    // A screen in the project's own look names no pairing, so it follows the project's.
    const same = { kind: 'screen' as const, screen, blocks, theme: { system, palette } }
    const plain = applyAll(project, linkOps(project, same), ctx)
    if (!plain.ok) throw new Error(plain.faults[0]?.message)
    expect(Object.keys(plain.project.systems)).toEqual(['plain'])
    const wears = Object.values(plain.project.screens).find((held) => held.id !== 'scr_welcome0')!
    expect(wears.theme).toBeUndefined()
  })

  it('adds a screen and its blocks with ids of their own, its states and placements pointing at them', () => {
    const project = smallProject()
    const { screen, blocks } = linkedScreen()
    const payload = { kind: 'screen' as const, screen, blocks }
    expect(arrives(payload)).toBe('the screen “Welcome view” and the block it places')
    const ops = linkOps(project, payload)
    const applied = applyAll(project, ops, ctx)
    if (!applied.ok) throw new Error(applied.faults[0]?.message)
    const added = Object.values(applied.project.screens).find((held) => held.id !== 'scr_welcome0')!
    expect(added.name).toBe('WelcomeView2')
    // A pairing the project does not hold is left out, so the screen wears the project's own.
    expect(added.theme).toBeUndefined()
    const block = Object.values(applied.project.blocks)[0]!
    expect(block.id).not.toBe('blk_promo000')
    const [text, placed] = (added.root.children ?? []) as [Screen['root'], { $block: string }]
    expect(placed.$block).toBe(block.id)
    expect(text.states).toEqual([added.states?.[0]?.id])
    expect(text.id).not.toBe('n_hello000')
  })

  it('says why a link that does not read is refused', async () => {
    const read = await readLink('v1.theme.!!!', REGISTRY)
    expect('faults' in read).toBe(true)
  })
})

describe('a comparison', () => {
  it('names what changed, part by part', () => {
    const before = smallProject()
    const changed = applyAll(
      before,
      [
        { type: 'project.rename', name: 'Courier' },
        { type: 'element.setText', screen: 'scr_welcome0', id: 'n_hello000', index: 0, text: 'Hi' },
        { type: 'note.remove', id: 'nte_first000' },
      ],
      ctx,
    )
    if (!changed.ok) throw new Error(changed.faults[0]?.message)
    const lines = describeComparison(compare(before, changed.project), before, changed.project)
    expect(lines).toEqual([
      'Renamed the project',
      'Changed the screen “Welcome view” (1 element)',
      'Removed 1 note on the canvas',
    ])
    expect(describeComparison(compare(before, before), before, before)).toEqual([])
  })
})

describe('the project’s keys', () => {
  const keys = (key: string, more: Partial<KeyboardEventInit> = {}) =>
    new KeyboardEvent('keydown', { key, ...more })

  it('undoes, redoes and saves with Command or Control', () => {
    expect(commandFor(keys('z', { metaKey: true }))).toBe('undo')
    expect(commandFor(keys('Z', { ctrlKey: true, shiftKey: true }))).toBe('redo')
    expect(commandFor(keys('y', { ctrlKey: true }))).toBe('redo')
    expect(commandFor(keys('s', { metaKey: true }))).toBe('save')
    expect(commandFor(keys('z'))).toBeNull()
    expect(commandFor(keys('z', { metaKey: true, altKey: true }))).toBeNull()
  })

  it('leaves undo to a text field the person types in, and saves from it', () => {
    const field = document.createElement('input')
    const checkbox = document.createElement('input')
    checkbox.type = 'checkbox'
    expect(typingIn(field)).toBe(true)
    expect(typingIn(checkbox)).toBe(false)
    expect(commandFor(keys('z', { metaKey: true }), field)).toBeNull()
    expect(commandFor(keys('s', { metaKey: true }), field)).toBe('save')
    expect(commandFor(keys('z', { metaKey: true }), checkbox)).toBe('undo')
  })
})
