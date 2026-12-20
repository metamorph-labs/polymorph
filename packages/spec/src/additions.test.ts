import { resolve } from 'node:path'

import { loadRegistry, type Registry } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import { ASSETS, BLOCKS, TEAM } from '../fixtures/studio'
import { checkSpec, validateSpec } from './lawful'
import { SPEC_ID, stateLiteral, type ScreenSpec, type SpecElement } from './schema'

/**
 * What a design project adds to a screen spec, held by the check: every field is optional, so
 * no spec valid before is refused, and each addition is checked for what the spec alone can say.
 * Whether a block, an asset or a pairing exists is the design project's check, since a spec does
 * not hold them.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = loadRegistry(ROOT)

/** `TEAM`, changed by `change`, which edits a copy. */
function changed(change: (spec: ScreenSpec) => void): ScreenSpec {
  const spec = structuredClone(TEAM)
  change(spec)
  return spec
}

const children = (spec: ScreenSpec) => spec.root.children as SpecElement[]
const faultsOf = (spec: unknown) => validateSpec(registry, spec).faults

describe('the additions', () => {
  it('make a lawful spec, which emits once its block and asset are given', async () => {
    expect(faultsOf(TEAM)).toEqual([])
    expect((await checkSpec(registry, TEAM, { blocks: BLOCKS, assets: ASSETS })).faults).toEqual([])
  })

  it('are checked as far as the check goes when the blocks and assets are not given', async () => {
    expect((await checkSpec(registry, TEAM)).faults).toEqual([])
  })

  it('hold an id to its pattern', () => {
    expect(faultsOf({ ...TEAM, id: 'screen-1' })).toEqual([
      { path: '$.id', message: '"screen-1" does not match /^[a-z]+_[a-z0-9]{8}$/' },
    ])
  })

  it('refuse a field the format does not have on a state, a pairing, a placement or an asset', () => {
    const spec = changed((spec) => {
      ;(spec.theme as unknown as Record<string, unknown>)['mode'] = 'dark'
    })
    expect(faultsOf(spec)).toEqual([
      {
        path: '$.theme.mode',
        message: '`mode` is not in the schema — the fields here are `system` and `palette`',
      },
    ])
  })
})

describe('lasting ids', () => {
  it('are not shared within a screen: an element, a placement, a state or the screen', () => {
    const spec = changed((spec) => {
      const kids = children(spec)
      ;(kids[0] as SpecElement).id = 'n_root0001'
      ;(kids[1] as unknown as Record<string, unknown>)['id'] = 'st_empty001'
    })
    expect(faultsOf(spec)).toEqual([
      {
        path: '$.root.children[0].id',
        message:
          '`n_root0001` is the id of `$.root` too — a lasting id names one thing, so a ' +
          'selection, a comment or a history entry finds it; give this one an id of its own, or ' +
          'leave it out and let the design project give one',
      },
      {
        path: '$.root.children[1].id',
        message:
          '`st_empty001` is the id of `$.states[1]` too — a lasting id names one thing, so a ' +
          'selection, a comment or a history entry finds it; give this one an id of its own, or ' +
          'leave it out and let the design project give one',
      },
    ])
  })
})

describe('states', () => {
  it('are named apart in the emitted screen', () => {
    expect(stateLiteral({ id: 'st_a0000001', name: 'Saving failed' })).toBe('saving-failed')
    expect(stateLiteral({ id: 'st_a0000001', name: 'SavingFailed' })).toBe('saving-failed')
    expect(stateLiteral({ id: 'st_a0000001', name: 'Éclair' })).toBe('eclair')
    expect(stateLiteral({ id: 'st_a0000001', name: '読み込み' })).toBe('st_a0000001')
    const spec = changed((spec) => {
      ;(spec.states ?? [])[1]!.name = 'loaded'
    })
    expect(faultsOf(spec)).toContainEqual({
      path: '$.states[1].name',
      message:
        '`loaded` is `loaded` in the emitted screen, as the state at `$.states[0]` is — name ' +
        'the two apart',
    })
  })

  it('hold data for declared data inputs only', () => {
    const spec = changed((spec) => {
      const [loaded] = spec.states ?? []
      if (loaded === undefined) return
      loaded.data['teamName'] = 'Kites'
      loaded.data['onInvite'] = null
      // A state's data is data: an object written like a binding is a value.
      loaded.data['members'] = [{ $: 'not a binding' }]
    })
    expect(faultsOf(spec)).toEqual([
      {
        path: '$.states[0].data.teamName',
        message:
          "a state holds data for the screen's inputs, and the screen declares no input " +
          '`teamName` — declare it in `inputs`, or leave it out of the state',
      },
      {
        path: '$.states[0].data.onInvite',
        message:
          '`onInvite` is an action, and a state holds data — the container supplies what an ' +
          'action does; leave it out of the state',
      },
    ])
  })

  it('reserve the input a lowered screen decides by', () => {
    const spec = changed((spec) => {
      spec.inputs.push({ name: 'screenState', type: 'string' })
    })
    expect(faultsOf(spec)).toContainEqual({
      path: '$.inputs[2].name',
      message:
        '`screenState` is the input a screen with states is emitted with, which says the state ' +
        'it shows — name this input for what it holds',
    })
    // A screen with no states may name an input so.
    const { states: _, ...plain } = changed((spec) => {
      spec.inputs.push({ name: 'screenState', type: 'string' })
      children(spec)[4]!.states = undefined
      ;(children(spec)[3] as unknown as { element: SpecElement }).element.states = undefined
    })
    expect(faultsOf(JSON.parse(JSON.stringify(plain)))).toEqual([])
  })
})

describe('an element’s states', () => {
  it('name states the screen declares, each once', () => {
    const spec = changed((spec) => {
      children(spec)[4]!.states = ['st_empty001', 'st_gone0001', 'st_empty001']
    })
    expect(faultsOf(spec)).toEqual([
      {
        path: '$.root.children[4].states[1]',
        message:
          '`st_gone0001` is no state the screen declares — its states are `st_loaded01` and ' +
          '`st_empty001`',
      },
      { path: '$.root.children[4].states[2]', message: '`st_empty001` is named twice' },
    ])
  })

  it('name at least one state', () => {
    const spec = changed((spec) => {
      children(spec)[4]!.states = []
    })
    expect(faultsOf(spec)).toEqual([
      {
        path: '$.root.children[4].states',
        message:
          '`states` names no state, so the element shows in none — name the states it shows ' +
          'in, or leave `states` out to show it in every state',
      },
    ])
  })

  it('are refused on `root`, and where nothing is drawn', () => {
    const spec = changed((spec) => {
      spec.root.states = ['st_empty001']
      const image = children(spec)[2]!
      image.props = {
        ...image.props,
        // An element in a structured object's field is data.
        src: { $object: { item: { component: 'Text', states: ['st_empty001'], children: ['x'] } } },
      }
    })
    const faults = faultsOf(spec)
    expect(faults).toContainEqual({
      path: '$.root.states',
      message:
        '`root` is drawn in every state — give `states` to the elements inside it that some ' +
        'states leave out',
    })
    expect(faults).toContainEqual({
      path: '$.root.children[2].props.src.item.states',
      message:
        'an element shows by state only where elements are drawn, and this is data — give ' +
        '`states` to the element that holds it',
    })
  })

  it('let two main Buttons of one section show in different states', () => {
    const section = (first: string[], second: string[]): ScreenSpec =>
      changed((spec) => {
        spec.inputs.push({ name: 'onRetry', type: '() => void' })
        spec.root.children = [
          {
            component: 'Card',
            props: { title: 'Team' },
            children: [
              {
                component: 'Button',
                states: first,
                props: { label: 'Invite', onClick: { $: 'onInvite' } },
              },
              {
                component: 'Button',
                states: second,
                props: { label: 'Try again', onClick: { $: 'onRetry' } },
              },
            ],
          },
        ]
      })
    expect(faultsOf(section(['st_loaded01'], ['st_empty001']))).toEqual([])
    expect(faultsOf(section(['st_loaded01', 'st_empty001'], ['st_empty001']))).toEqual([
      {
        path: '$.root.children[0].children[1]',
        message:
          'a second main Button in this `Card` — a section has one solid accent Button, which ' +
          'marks its next step; make this one `"variant": "outline", "tone": "neutral"`',
      },
    ])
  })
})

describe('a placed block', () => {
  it('stands only where an element is drawn', () => {
    const spec = changed((spec) => {
      children(spec)[0]!.props = { level: { $block: 'blk_banner01' } } as never
    })
    expect(faultsOf(spec)).toContainEqual({
      path: '$.root.children[0].props.level',
      message:
        'a block is drawn as elements, and this is data, where nothing is drawn — place the ' +
        'block among children, or in a prop that takes a node',
    })
  })

  it('is written with its block’s id, and its own', () => {
    const spec = changed((spec) => {
      ;(spec.root.children as unknown[])[1] = { $block: 'banner', id: 'n_place001' }
    })
    expect(faultsOf(spec)).toEqual([
      {
        path: '$.root.children[1].$block',
        message: '"banner" does not match /^[a-z]+_[a-z0-9]{8}$/',
      },
    ])
  })
})

describe('an asset', () => {
  it('stands where a prop takes text', () => {
    const spec = changed((spec) => {
      children(spec)[0]!.children = [{ $asset: 'ast_logo0001' }]
      children(spec)[2]!.props = {
        ...children(spec)[2]!.props,
        width: { $asset: 'ast_logo0001' },
        onClick: { $asset: 'ast_logo0001' },
        height: 2,
      }
    })
    expect(faultsOf(spec)).toEqual([
      {
        path: '$.root.children[0].children[0]',
        message:
          'an asset is written as text where a prop takes it, and this is a place where things ' +
          'are drawn — put the asset where a prop takes text: a picture’s `src`, an icon’s name',
      },
      {
        path: '$.root.children[2].props.width',
        message:
          '`Image` prop `width` wants `number | undefined`, and an asset is written as text — ' +
          'put the asset where a prop takes text: a picture’s `src`, an icon’s name',
      },
      {
        path: '$.root.children[2].props.onClick',
        message:
          'an asset is written as text where a prop takes it, and this is an event — put the ' +
          'asset where a prop takes text: a picture’s `src`, an icon’s name',
      },
    ])
  })
})

describe('a spec valid before', () => {
  it('is valid still, and its faults name the fields it may have', () => {
    const plain: ScreenSpec = {
      spec: SPEC_ID,
      name: 'Probe',
      purpose: 'A probe.',
      inputs: [],
      root: { component: 'Stack', children: [{ component: 'Text', text: 'x' } as never] },
    }
    expect(faultsOf(plain)).toEqual([
      {
        path: '$.root.children[0].text',
        message:
          '`text` is not in the schema — the fields here are `id`, `component`, `props`, ' +
          '`children`, `states` and `exception`',
      },
    ])
  })
})
