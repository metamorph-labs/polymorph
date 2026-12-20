import { describe, expect, it } from 'vitest'

import {
  integrityFaults,
  screenFaults,
  systemFaults,
  paletteFaults,
  blockFaults,
} from './integrity'
import type { Project } from './model'
import { REGISTRY, starterProject } from './testing/starter'

/**
 * The integrity check the operations run on the project a group makes: ids, references, the
 * manifest's lists and the canvas. A project written by hand or by an older tool reaches it with
 * every kind of fault at once, so one broken project names them all.
 */

function broken(): Project {
  const start = starterProject()
  const welcome = start.screens['scr_welcome0']!
  const settings = start.screens['scr_settings']!
  return {
    ...start,
    manifest: {
      ...start.manifest,
      name: ' ',
      main: { system: 'press', palette: 'teal' },
      screens: ['scr_welcome0', 'scr_welcome0'],
      blocks: [],
    },
    systems: { ...start.systems, plain: { ...start.systems['plain']!, name: 'other' } },
    palettes: { ...start.palettes, azure: { ...start.palettes['azure']!, name: 'sky' } },
    screens: {
      scr_welcome0: {
        ...welcome,
        theme: { system: 'press', palette: 'amethyst' },
        states: [{ id: 'bad', name: '', data: {} }],
      },
      scr_settings: { ...settings, id: 'scr_other00', name: 'Welcome View' },
    },
    blocks: {
      blk_promo000: {
        ...start.blocks['blk_promo000']!,
        id: 'blk_promo000',
        name: '',
        root: 'text' as never,
      },
    },
    assets: {
      ast_hero0000: {
        id: 'ast_hero0000',
        kind: 'video' as never,
        name: 'Hero',
        file: '../hero.png',
      },
    },
    files: { ast_other000: new Uint8Array([1]) },
    canvas: {
      frames: [
        { id: 'frm_phone000', screen: 'scr_gone0000', x: 0, y: 0, width: 0, height: 10 },
        {
          id: 'frm_phone000',
          screen: 'scr_welcome0',
          x: 'left' as never,
          y: 0,
          width: 10,
          height: 10,
          state: 'st_nowhere0',
          mode: 'dim' as never,
          dir: 'up' as never,
          theme: { system: 'plain', palette: 'teal' },
        },
      ],
      groups: [{ id: 'grp_welcome0', name: 7 as never, frames: ['frm_gone0000', 'frm_gone0000'] }],
      arrows: [
        {
          id: 'arw_settings',
          from: { screen: 'scr_welcome0', element: 'n_gone00000' },
          to: { screen: 'scr_welcome0', state: 'st_nowhere0' },
        },
        {
          id: 'arw_second00',
          from: { screen: 'scr_welcome0', element: 'n_heading0' },
          to: { screen: 'scr_gone0000' },
        },
      ],
      notes: [
        {
          id: 'nte_legal000',
          x: 0,
          y: 'top' as never,
          width: 10,
          text: 3 as never,
          kind: 'memo' as never,
        },
      ],
    },
    comments: [
      { id: 'cmt_thread01', on: { note: 'nte_gone0000' }, resolved: 'no' as never, comments: [] },
      {
        id: 'cmt_thread02',
        on: { screen: 'scr_welcome0', state: 'st_nowhere0' },
        resolved: false,
        comments: [{ id: 'cmt_reply000', author: 'Ada', at: '', text: 4 as never }],
      },
      { id: 'cmt_thread03', on: { screen: 'scr_gone0000' }, resolved: false, comments: [] },
    ],
  }
}

describe('the integrity check', () => {
  it('names every fault of a broken project by its path', () => {
    const paths = integrityFaults(broken()).map((fault) => fault.path)
    expect(paths).toEqual(
      expect.arrayContaining([
        'manifest.name',
        'manifest.main.system',
        'manifest.main.palette',
        'manifest.screens',
        'manifest.blocks',
        'systems.plain.name',
        'palettes.azure.name',
        'screens.scr_welcome0.theme.system',
        'screens.scr_welcome0.states[0].id',
        'screens.scr_welcome0.states[0].name',
        'screens.scr_settings.id',
        'screens.scr_settings.name',
        'blocks.blk_promo000.name',
        'blocks.blk_promo000.root',
        'assets.ast_hero0000.kind',
        'assets.ast_hero0000.file',
        'files.ast_hero0000',
        'files.ast_other000',
        'canvas.frames[0].screen',
        'canvas.frames[0]',
        'canvas.frames[1].id',
        'canvas.frames[1].x',
        'canvas.frames[1].state',
        'canvas.frames[1].mode',
        'canvas.frames[1].dir',
        'canvas.frames[1].theme.palette',
        'canvas.groups[0].name',
        'canvas.groups[0].frames',
        'canvas.arrows[0].from',
        'canvas.arrows[0].to.state',
        'canvas.arrows[1].to.screen',
        'canvas.notes[0].y',
        'canvas.notes[0].text',
        'canvas.notes[0].kind',
        'comments[0].on.note',
        'comments[0].resolved',
        'comments[1].on.state',
        'comments[1].comments[0]',
        'comments[2].on.screen',
      ]),
    )
  })

  it('accepts the starter project, and checks each document on its own', () => {
    const start = starterProject()
    expect(integrityFaults(start)).toEqual([])
    expect(screenFaults(start, start.screens['scr_welcome0']!, REGISTRY)).toEqual([])
    expect(blockFaults(start, 'blk_promo000', REGISTRY)).toEqual([])
    expect(systemFaults(start, 'plain', REGISTRY)).toEqual([])
    expect(paletteFaults(start, 'azure')).toEqual([])
  })

  it('refuses a state whose data names no input, an element in a state the screen lacks, and a missing block', () => {
    const start = starterProject()
    const welcome = start.screens['scr_welcome0']!
    const faults = screenFaults(
      { ...start, blocks: {} },
      {
        ...welcome,
        states: [{ id: 'st_signedou', name: 'Out', data: { nobody: 1 } }],
      },
      REGISTRY,
    ).map((fault) => `${fault.path}: ${fault.message}`)
    expect(faults).toEqual([
      expect.stringMatching(/^screens\.scr_welcome0\.states\[0\]\.data\.nobody: /),
      expect.stringMatching(/^screens\.scr_welcome0\.root\.children\[4\]\.children\[1\]\.states: /),
      'screens.scr_welcome0: places the block `blk_promo000`, which the project lacks',
    ])
  })
})
