import { describe, expect, it } from 'vitest'

import { toFiles } from './files'
import type { ScreenElement, ScreenValue } from './model'
import {
  assetFile,
  blockFile,
  isProjectPath,
  kebab,
  PROJECT_FOLDERS,
  screenFile,
  sortedAssets,
} from './names'
import { starter, WELCOME } from './project.fixture'
import { isNode, mapNodes, mapRoot, namedAssets, nodesOf, placedBlocks } from './tree'

/** The names a project's files take, and the walk over a screen's tree. */

describe('file names', () => {
  it('writes a name in kebab case', () => {
    expect(kebab('InboxView')).toBe('inbox-view')
    expect(kebab('HTMLView')).toBe('html-view')
    expect(kebab('Order summary')).toBe('order-summary')
    expect(kebab('Café crème 2')).toBe('cafe-creme-2')
    expect(kebab('  --Settings__View--  ')).toBe('settings-view')
    expect(kebab('日本')).toBe('')
  })

  it('gives each part of a project its file', () => {
    expect(screenFile({ name: 'WelcomeView' })).toBe('screens/welcome-view.json')
    expect(blockFile({ name: 'Help footer' })).toBe('blocks/help-footer.json')
    expect(assetFile({ kind: 'font', file: 'geist.woff2' })).toBe('assets/fonts/geist.woff2')
    expect(assetFile({ kind: 'icon', file: 'arrow.svg' })).toBe('assets/icons/arrow.svg')
    expect(assetFile({ kind: 'image', file: 'logo.png' })).toBe('assets/images/logo.png')
  })

  it('names the files of the layout, and no other', () => {
    for (const path of toFiles(starter()).keys()) expect(isProjectPath(path), path).toBe(true)
    for (const path of [
      'README.md',
      'systems/plain.md',
      'screens/drafts/inbox.json',
      'screens/inbox.JSON',
      'history/.gitignore',
      'assets/logo.png',
      'assets/images/old/logo.png',
      'project.json/x',
    ]) {
      expect(isProjectPath(path), path).toBe(false)
    }
    // Every file of the layout is directly in one of the folders a reader lists.
    for (const path of toFiles(starter()).keys()) {
      const folder = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : ''
      expect(PROJECT_FOLDERS, path).toContain(folder)
    }
  })

  it('sorts assets by kind, then file, then id', () => {
    const sorted = sortedAssets([
      { id: 'ast_b', kind: 'image', file: 'a.png' },
      { id: 'ast_c', kind: 'font', file: 'z.woff2' },
      { id: 'ast_a', kind: 'image', file: 'a.png' },
      { id: 'ast_d', kind: 'icon', file: 'a.svg' },
    ])
    expect(sorted.map((asset) => asset.id)).toEqual(['ast_c', 'ast_d', 'ast_a', 'ast_b'])
  })
})

describe('the walk over a screen’s tree', () => {
  const tree: ScreenElement = {
    id: 'n_root0000',
    component: 'Stack',
    props: {
      header: { id: 'n_head0000', component: 'Text', children: ['Title'] },
      icon: { $asset: 'ast_icon0000' },
    },
    children: [
      {
        $each: '$items',
        as: 'item',
        element: { id: 'n_item0000', component: 'Text', children: [{ $: 'item' }] },
      },
      {
        $when: '$mode',
        cases: {
          open: { $block: 'blk_open0000', id: 'n_open0000' },
          shut: {
            id: 'n_shut0000',
            component: 'Text',
            props: { meta: { $object: { src: { $asset: 'ast_pic00000' } } } },
          },
        },
      },
    ],
  } as unknown as ScreenElement

  it('visits every element and placement in document order, with its path', () => {
    expect(nodesOf(tree).map(({ node, path }) => [node.id, path])).toEqual([
      ['n_root0000', '$.root'],
      ['n_head0000', '$.root.props.header'],
      ['n_item0000', '$.root.children[0].element'],
      ['n_open0000', '$.root.children[1].cases.open'],
      ['n_shut0000', '$.root.children[1].cases.shut'],
    ])
    expect(nodesOf(WELCOME.root)).toHaveLength(5)
  })

  it('tells a node from any other value, and maps a list of values', () => {
    expect(isNode(tree)).toBe(true)
    expect(isNode({ $block: 'blk_open0000', id: 'n_open0000' })).toBe(true)
    // A node without its id is a node still: reading a file gives it one.
    expect(isNode({ $block: 'blk_open0000' })).toBe(true)
    for (const value of [null, 'Text', { component: 7 }, { $block: 7 }, []]) {
      expect(isNode(value)).toBe(false)
    }
    const list = mapNodes([tree, 'text'] as ScreenValue, (node) => ({ ...node, id: 'n_same0000' }))
    expect((list as ScreenElement[])[0]!.id).toBe('n_same0000')
    expect((list as unknown[])[1]).toBe('text')
  })

  it('lists the blocks and assets a tree names', () => {
    expect(placedBlocks(tree as ScreenValue)).toEqual(['blk_open0000'])
    expect(namedAssets(tree).sort()).toEqual(['ast_icon0000', 'ast_pic00000'])
  })

  it('copies every node, and changes each the change returns anew', () => {
    const copy = mapRoot(tree, (node) => ({ ...node, id: node.id.toUpperCase() }))
    expect(nodesOf(copy).map(({ node }) => node.id)).toEqual(
      nodesOf(tree).map(({ node }) => node.id.toUpperCase()),
    )
    const same = mapRoot(tree, (node) => node)
    expect(same).toEqual(tree)
    expect(same).not.toBe(tree)
  })
})
