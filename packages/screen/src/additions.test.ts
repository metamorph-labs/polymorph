import { describe, expect, it } from 'vitest'

import { checkScreen } from './check'
import { VOCABULARY } from './vocabulary'
import { createScreen, type Drawn, type ScreenFault, type ScreenNode } from './walk'

/**
 * A screen with what a design project adds, drawn and checked at run time. The walk lowers it
 * first (`@polymorph/spec/lower`): a placed block is drawn from the host's blocks, an asset as the
 * text the host gives it, and a screen with states in one state, the first it declares unless the
 * host names another. Every path outside a placed block stays the document's own, so a fault, a
 * stream's cut and a node's key are where the document has them. Each node carries its element's
 * lasting id.
 */

const BANNER = {
  root: {
    id: 'n_bann0001',
    component: 'Alert',
    props: { title: 'Welcome' },
    children: [{ id: 'n_bant0001', component: 'Text', children: ['Say hello.'] }],
  },
}

const BLOCKS = { blk_banner01: BANNER }
const ASSETS = { ast_logo0001: '/assets/logo.svg' }

const DOCUMENT = {
  spec: 'polymorph-screen/1',
  id: 'scr_team0001',
  name: 'TeamView',
  purpose: 'The team, with a way to invite another person.',
  theme: { system: 'plain', palette: 'zinc' },
  inputs: [
    { name: 'teamName', type: 'string' },
    { name: 'onInvite', type: '() => void' },
  ],
  states: [
    { id: 'st_loaded01', name: 'Loaded', data: { teamName: 'Kites' } },
    { id: 'st_empty001', name: 'Empty', data: { teamName: 'New team' } },
  ],
  root: {
    id: 'n_root0001',
    component: 'Stack',
    props: { gap: 4 },
    children: [
      { id: 'n_head0001', component: 'Heading', children: [{ $: 'teamName' }] },
      { $block: 'blk_banner01', id: 'n_place001' },
      {
        id: 'n_logo0001',
        component: 'Image',
        props: { src: { $asset: 'ast_logo0001' }, alt: 'The team’s logo' },
      },
      { id: 'n_list0001', component: 'Text', states: ['st_loaded01'], children: ['Ada Okafor'] },
      {
        id: 'n_empty001',
        component: 'EmptyState',
        states: ['st_empty001'],
        props: {
          title: 'No one yet',
          action: {
            id: 'n_invite01',
            component: 'Button',
            props: { label: 'Invite', onClick: { $: 'onInvite' } },
          },
        },
      },
    ],
  },
}

const draw = (options: Partial<Parameters<typeof createScreen>[0]> = {}) =>
  createScreen({
    document: DOCUMENT,
    vocabulary: VOCABULARY,
    blocks: BLOCKS,
    assets: ASSETS,
    ...options,
  })

/** The drawn nodes, in document order, as `path component id`. */
function outline(node: ScreenNode | null): string[] {
  if (node === null) return []
  const lines = [`${node.path} ${node.component} ${node.id ?? '-'}`]
  const visit = (drawn: Drawn | undefined): void => {
    if (drawn === undefined) return
    if (drawn.kind === 'node') lines.push(...outline(drawn.node))
    if (drawn.kind === 'list') drawn.items.forEach(visit)
    if (drawn.kind === 'record') Object.values(drawn.fields).forEach(visit)
  }
  Object.values(node.props).forEach(visit)
  node.children.forEach(visit)
  return lines
}

const valueOf = (drawn: Drawn | undefined): unknown =>
  drawn?.kind === 'value' || drawn?.kind === 'binding' ? drawn.value : undefined

describe('a screen a design project wrote, drawn', () => {
  it('draws the first state it declares, its block placed, its asset written, each node with its id', () => {
    const screen = draw()
    expect(screen.faults).toEqual([])
    expect(outline(screen.root)).toEqual([
      '$.root Stack n_root0001',
      '$.root.children[0] Heading n_head0001',
      '$.root.children[1] Alert n_place001/n_bann0001',
      '$.root.children[1].children[0] Text n_place001/n_bant0001',
      '$.root.children[2] Image n_logo0001',
      '$.root.children[3] Text n_list0001',
    ])
    const image = screen.root?.children[2]
    expect(image?.kind === 'node' && valueOf(image.node.props['src'])).toBe('/assets/logo.svg')
    // The state's data fills the input the host leaves out.
    const heading = screen.root?.children[0]
    expect(heading?.kind === 'node' && valueOf(heading.node.children[0])).toBe('Kites')
    expect(screen.fills).toContainEqual({ name: 'teamName', type: 'string', from: 'data' })
  })

  it('draws the state the host names, and what another state shows as nothing in its place', () => {
    const screen = draw({ state: 'st_empty001', data: { teamName: 'The host’s team' } })
    expect(screen.faults).toEqual([])
    expect(outline(screen.root)).toEqual([
      '$.root Stack n_root0001',
      '$.root.children[0] Heading n_head0001',
      '$.root.children[1] Alert n_place001/n_bann0001',
      '$.root.children[1].children[0] Text n_place001/n_bant0001',
      '$.root.children[2] Image n_logo0001',
      '$.root.children[4] EmptyState n_empty001',
      '$.root.children[4].props.action Button n_invite01',
    ])
    expect(screen.root?.children[3]).toEqual({ kind: 'value', value: null, from: 'document' })
    // The host's data comes before the state's.
    const heading = screen.root?.children[0]
    expect(heading?.kind === 'node' && valueOf(heading.node.children[0])).toBe('The host’s team')
  })

  it('moves to another state, keeping each node outside the change as it was', () => {
    const screen = draw()
    const before = screen.root
    screen.update({ state: 'st_empty001' })
    const after = screen.root
    const node = (root: ScreenNode | null | undefined, at: number) => {
      const child = root?.children[at]
      return child?.kind === 'node' ? child.node : null
    }
    // The heading reads the state's data, so it is drawn again with the new state's.
    expect(valueOf(node(after, 0)?.children[0])).toBe('New team')
    // The block and the picture did not change, so they keep their objects.
    expect(node(after, 1)).toBe(node(before, 1))
    expect(node(after, 2)).toBe(node(before, 2))
    expect(outline(after).at(-1)).toBe('$.root.children[4].props.action Button n_invite01')
  })

  it('reports a block or an asset the host does not give, at its place, and draws nothing there', () => {
    const told: ScreenFault[] = []
    const screen = draw({ blocks: {}, assets: {}, onFault: (fault) => told.push(fault) })
    expect(screen.faults).toEqual([
      {
        path: '$.root.children[1]',
        message: 'the design project holds no block `blk_banner01` — place a block it holds',
      },
      {
        path: '$.root.children[2].props.src',
        message: 'the design project holds no asset `ast_logo0001` — name an asset it holds',
      },
      {
        path: '$.root.children[2]',
        component: 'Image',
        message: expect.stringContaining('`src`') as string,
      },
    ])
    expect(told).toEqual(screen.faults)
    // Given since, they are drawn, and the faults are gone.
    screen.update({ blocks: BLOCKS, assets: ASSETS })
    expect(screen.faults).toEqual([])
  })

  it('reports a fault inside a placed block at the placement', () => {
    const screen = draw({
      blocks: { blk_banner01: { root: { component: 'Nonesuch', props: {} } } },
    })
    expect(screen.faults).toEqual([
      {
        path: '$.root.children[1]',
        component: 'Nonesuch',
        message: 'no component called `Nonesuch`',
      },
    ])
  })

  it('does not report a block whose id is still being written', () => {
    const document = structuredClone(DOCUMENT)
    document.root.children[1] = { $block: 'blk_ban', id: 'n_place001' }
    const screen = draw({
      document,
      streaming: true,
      open: '$.root.children[1].$block',
      cut: '$.root.children[1].$block',
    })
    expect(screen.faults.map((fault) => fault.path)).not.toContain('$.root.children[1]')
    screen.update({ streaming: false, open: null, cut: null })
    expect(screen.faults.map((fault) => fault.path)).toContain('$.root.children[1]')
  })

  it('reports a state the screen does not declare', () => {
    expect(draw({ state: 'st_gone0001' }).faults).toEqual([
      {
        path: '$',
        message:
          'the screen declares no state `st_gone0001` — its states are `st_loaded01`, `st_empty001`',
      },
    ])
  })

  it('draws a document with no addition as before, its nodes with no id', () => {
    const { id: _id, theme: _theme, states: _states, ...rest } = DOCUMENT
    const plain = {
      ...rest,
      root: { component: 'Stack', children: [{ component: 'Text', children: ['Plain'] }] },
    }
    const screen = draw({ document: plain })
    expect(screen.faults).toEqual([])
    expect(outline(screen.root)).toEqual(['$.root Stack -', '$.root.children[0] Text -'])
  })
})

describe('a screen a design project wrote, checked', () => {
  it('is lawful when its blocks and assets are given', () => {
    expect(checkScreen(DOCUMENT, { blocks: BLOCKS, assets: ASSETS })).toEqual({
      ok: true,
      faults: [],
    })
  })

  it('reports a block or an asset the host does not give', () => {
    expect(checkScreen(DOCUMENT).faults).toEqual([
      {
        path: '$.root.children[1]',
        message: 'the design project holds no block `blk_banner01` — place a block it holds',
      },
      {
        path: '$.root.children[2].props.src',
        message: 'the design project holds no asset `ast_logo0001` — name an asset it holds',
      },
    ])
  })

  it('reads every state, and only the one named when the host names one', () => {
    // A member the host does not allow, shown only in the empty state.
    const document = structuredClone(DOCUMENT)
    const empty = document.root.children[4] as { props: Record<string, unknown> }
    empty.props['action'] = {
      component: 'Button',
      props: { label: 'Invite', onClick: { $: 'onInvite' } },
    }
    const options = {
      blocks: BLOCKS,
      assets: ASSETS,
      members: ['Stack', 'Heading', 'Alert', 'Text', 'Image'],
    }
    const faults = checkScreen(document, options).faults.map((fault) => fault.path)
    expect(faults).toContain('$.root.children[4]')
    expect(faults).toContain('$.root.children[4].props.action')
    expect(checkScreen(document, { ...options, state: 'st_loaded01' }).faults).toEqual([])
  })

  it('places a run-time fault inside a placed block at the placement', () => {
    const blocks = {
      blk_banner01: {
        root: { component: 'Link', props: { href: 'javascript:alert(1)', children: 'x' } },
      },
    }
    const faults = checkScreen(DOCUMENT, { blocks, assets: ASSETS }).faults
    expect(faults.length).toBeGreaterThan(0)
    expect(faults.every((fault) => fault.path === '$.root.children[1]')).toBe(true)
  })
})
