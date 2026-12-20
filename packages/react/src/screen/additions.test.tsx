import { cleanup, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

// The vocabulary by path: the foundation does not depend on it, and its tests draw with it.
import * as vocabulary from '../../../react-ui/src/index'

import { ScreenView, type ScreenFault, type ScreenMembers, type ScreenNode } from './index'

/**
 * A screen a design project wrote, drawn by `ScreenView`: its placed block from the host's
 * `blocks`, its asset from `assets`, and the state `state` names, else the first it declares.
 * `decorate` is handed each node with its element's lasting id, which a design tool maps its
 * selection to. What the walk decides is pinned in `packages/screen/src/additions.test.ts`.
 */

beforeAll(installTestTheme)
afterEach(cleanup)

const members: ScreenMembers = vocabulary

const BLOCKS = {
  blk_banner01: {
    root: { id: 'n_bann0001', component: 'Alert', props: { title: 'Welcome to the team' } },
  },
}
const ASSETS = { ast_logo0001: '/assets/logo.svg' }

const DOCUMENT = {
  spec: 'polymorph-screen/1',
  id: 'scr_team0001',
  name: 'TeamView',
  purpose: 'The team, with a way to invite another person.',
  inputs: [{ name: 'teamName', type: 'string' }],
  states: [
    { id: 'st_loaded01', name: 'Loaded', data: { teamName: 'Kites' } },
    { id: 'st_empty001', name: 'Empty', data: { teamName: 'New team' } },
  ],
  root: {
    id: 'n_root0001',
    component: 'Stack',
    children: [
      { id: 'n_head0001', component: 'Heading', children: [{ $: 'teamName' }] },
      { $block: 'blk_banner01', id: 'n_place001' },
      {
        id: 'n_logo0001',
        component: 'Image',
        props: { src: { $asset: 'ast_logo0001' }, alt: 'The team’s logo' },
      },
      { id: 'n_list0001', component: 'Text', states: ['st_loaded01'], children: ['Ada Okafor'] },
      { id: 'n_none0001', component: 'Text', states: ['st_empty001'], children: ['No one yet'] },
    ],
  },
}

/** Marks each node's drawing with its lasting id, as a design tool's selection would. */
const marked = (drawn: ReactNode, node: ScreenNode) => <div data-node={node.id ?? ''}>{drawn}</div>

describe('a screen a design project wrote, drawn by ScreenView', () => {
  it('draws its block, its asset and its first state, each node marked with its id', () => {
    const faults: ScreenFault[] = []
    const { container } = render(
      <ScreenView
        document={DOCUMENT}
        members={members}
        blocks={BLOCKS}
        assets={ASSETS}
        decorate={marked}
        onFault={(fault) => faults.push(fault)}
      />,
    )
    expect(faults).toEqual([])
    expect(container.querySelector('h1, h2, h3')?.textContent).toBe('Kites')
    expect(container.textContent).toContain('Welcome to the team')
    expect(container.textContent).toContain('Ada Okafor')
    expect(container.textContent).not.toContain('No one yet')
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/assets/logo.svg')
    expect(
      [...container.querySelectorAll('[data-node]')].map((node) => node.getAttribute('data-node')),
    ).toEqual(['n_root0001', 'n_head0001', 'n_place001/n_bann0001', 'n_logo0001', 'n_list0001'])
  })

  it('draws the state the host names, and another when it names another', () => {
    const { container, rerender } = render(
      <ScreenView
        document={DOCUMENT}
        members={members}
        blocks={BLOCKS}
        assets={ASSETS}
        state="st_empty001"
      />,
    )
    expect(container.querySelector('h1, h2, h3')?.textContent).toBe('New team')
    expect(container.textContent).toContain('No one yet')
    expect(container.textContent).not.toContain('Ada Okafor')
    rerender(
      <ScreenView
        document={DOCUMENT}
        members={members}
        blocks={BLOCKS}
        assets={ASSETS}
        state="st_loaded01"
      />,
    )
    expect(container.querySelector('h1, h2, h3')?.textContent).toBe('Kites')
    expect(container.textContent).toContain('Ada Okafor')
    expect(container.textContent).not.toContain('No one yet')
  })

  it('tells the host of a block it did not give, and draws the rest', () => {
    const faults: ScreenFault[] = []
    const { container } = render(
      <ScreenView
        document={DOCUMENT}
        members={members}
        assets={ASSETS}
        onFault={(fault) => faults.push(fault)}
      />,
    )
    expect(faults).toEqual([
      {
        path: '$.root.children[1]',
        message: 'the design project holds no block `blk_banner01` — place a block it holds',
      },
    ])
    expect(container.querySelector('h1, h2, h3')?.textContent).toBe('Kites')
  })
})
