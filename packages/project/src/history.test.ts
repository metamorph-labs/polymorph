import { describe, expect, it } from 'vitest'

import {
  commit,
  compact,
  compare,
  createHistory,
  forgetVersion,
  fromLog,
  head,
  historyEntry,
  logSize,
  nameVersion,
  perform,
  projectAt,
  record,
  redo,
  restore,
  restoreVersion,
  sameContent,
  startLog,
  toLog,
  undo,
  type History,
  type Log,
} from './history'
import { toBase64 } from './base64'
import type { Project, ScreenElement } from './model'
import { applyAll, type Operation } from './ops'
import { equal } from './places'
import { generate, random } from './random.fixture'
import { canonical, counterIds, deepFreeze, PNG, REGISTRY, starterProject } from './ops.fixture'

/**
 * The history: undo and redo with merging by tag, the log and its files, restoring a version by
 * operations, and comparing two projects. The laws at the end run over sequences the seeded
 * generator makes: every step the log records can be had back, and `restore` turns any point of a
 * sequence into any other.
 */

const ctx = { registry: REGISTRY }
const WELCOME = 'scr_welcome0'
const start = deepFreeze(starterProject())
const at = '2026-03-01T10:00:00.000Z'

const setPurpose = (value: string): Operation => ({
  type: 'screen.set',
  id: WELCOME,
  field: 'purpose',
  value,
})

function step(project: Project, history: History, ops: Operation[], label: string, tag?: string) {
  const result = perform(project, history, ops, { label, at, ...(tag ? { tag } : {}) }, ctx)
  if (!result.ok) throw new Error(JSON.stringify(result.faults))
  return result
}

describe('undo and redo', () => {
  it('take a step back and forward again, and a new step clears what was undone', () => {
    let { project, history } = step(start, createHistory(), [setPurpose('One.')], 'Purpose')
    ;({ project, history } = step(project, history, [setPurpose('Two.')], 'Purpose'))
    const back = undo(project, history, ctx)
    if (!back.ok) throw new Error('refused')
    expect(back.project.screens[WELCOME]?.purpose).toBe('One.')
    expect(back.entry.label).toBe('Undo Purpose')
    const again = redo(back.project, back.history, ctx)
    if (!again.ok) throw new Error('refused')
    expect(again.project.screens[WELCOME]?.purpose).toBe('Two.')
    const twice = undo(back.project, back.history, ctx)
    if (!twice.ok) throw new Error('refused')
    expect(canonical(twice.project)).toBe(canonical(start))
    const branch = step(twice.project, twice.history, [setPurpose('Three.')], 'Purpose')
    expect(branch.history.future).toEqual([])
  })

  it('say there is nothing to undo or redo', () => {
    expect(undo(start, createHistory(), ctx)).toMatchObject({
      ok: false,
      faults: [{ message: 'there is nothing to undo' }],
    })
    expect(redo(start, createHistory(), ctx)).toMatchObject({
      ok: false,
      faults: [{ message: 'there is nothing to redo' }],
    })
  })

  it('merge a continued edit by its tag into one step with the first inverse', () => {
    let { project, history } = step(start, createHistory(), [setPurpose('T')], 'Typing', 'purpose')
    ;({ project, history } = step(project, history, [setPurpose('Ty')], 'Typing', 'purpose'))
    ;({ project, history } = step(project, history, [setPurpose('Typed.')], 'Typing', 'purpose'))
    expect(history.past).toHaveLength(1)
    expect(history.past[0]?.ops).toEqual([setPurpose('Typed.')])
    const back = undo(project, history, ctx)
    expect(back.ok && canonical(back.project)).toBe(canonical(start))
  })

  it('keep both groups of a merged step when they set different things', () => {
    let { project, history } = step(start, createHistory(), [setPurpose('A.')], 'Drag', 'drag')
    ;({ project, history } = step(
      project,
      history,
      [{ type: 'frame.set', id: 'frm_phone000', field: 'x', value: 10 }],
      'Drag',
      'drag',
    ))
    expect(history.past[0]?.ops).toHaveLength(2)
    const back = undo(project, history, ctx)
    expect(back.ok && canonical(back.project)).toBe(canonical(start))
  })

  it('end a continued edit at undo, so the next commit is a step of its own', () => {
    let { project, history } = step(start, createHistory(), [setPurpose('A.')], 'Typing', 'purpose')
    ;({ project, history } = step(project, history, [setPurpose('B.')], 'Other'))
    const back = undo(project, history, ctx)
    if (!back.ok) throw new Error('refused')
    const next = step(back.project, back.history, [setPurpose('C.')], 'Typing', 'purpose')
    expect(next.history.past).toHaveLength(2)
  })

  it('keep at most the limit, dropping the oldest', () => {
    let history = createHistory(3)
    for (const label of ['a', 'b', 'c', 'd', 'e']) {
      history = commit(history, historyEntry([], [], { label, at }))
    }
    expect(history.past.map((entry) => entry.label)).toEqual(['c', 'd', 'e'])
  })

  it('refuse a step whose operations are refused, keeping the project and the history', () => {
    const history = createHistory()
    const result = perform(
      start,
      history,
      [{ type: 'screen.remove', id: WELCOME }],
      { label: 'x' },
      ctx,
    )
    expect(result).toMatchObject({ ok: false, project: start, history })
  })
})

describe('the log', () => {
  function logged(count: number, every: number): { log: Log; projects: Project[] } {
    let log = startLog(start)
    let project = start
    const projects = [start]
    for (let index = 1; index <= count; index += 1) {
      const result = applyAll(project, [setPurpose(`Step ${index}.`)], ctx)
      if (!result.ok) throw new Error('refused')
      project = result.project
      projects.push(project)
      log = record(
        log,
        historyEntry([setPurpose(`Step ${index}.`)], result.inverse, { label: 'Purpose', at }),
        project,
        {
          snapshotEvery: every,
        },
      )
    }
    return { log, projects }
  }

  it('keeps a snapshot every so many entries, and gives back the project after any step', () => {
    const { log, projects } = logged(12, 5)
    expect(log.snapshots.map((snapshot) => snapshot.seq)).toEqual([0, 5, 10])
    expect(head(log)).toBe(12)
    for (let seq = 0; seq <= 12; seq += 1) {
      const result = projectAt(log, seq, ctx)
      expect(result.ok && canonical(result.project), `step ${seq}`).toBe(canonical(projects[seq]))
    }
    expect(projectAt(log, 13, ctx).ok).toBe(false)
  })

  it('replaces its last entry when a commit merged into it', () => {
    const first = historyEntry([setPurpose('A')], [setPurpose(start.screens[WELCOME]!.purpose)], {
      label: 'Typing',
      at,
      id: 'hst_typing00',
    })
    let log = record(startLog(start), first, start)
    log = record(log, { ...first, ops: [setPurpose('AB')] }, start)
    expect(log.entries).toHaveLength(1)
    expect(log.entries[0]?.ops).toEqual([setPurpose('AB')])
  })

  it('writes its files with stable names and reads them back', () => {
    const { log: unnamed, projects } = logged(7, 3)
    const { log, version } = nameVersion(unnamed, 'Before the review', projects[7] as Project, {
      id: 'ver_review00',
      at,
    })
    expect(version).toEqual({ id: 'ver_review00', name: 'Before the review', at, snapshot: 7 })
    const files = toLog(log, { chunk: 4 })
    expect([...files.keys()]).toEqual([
      'history/.gitignore',
      'history/versions.json',
      'history/log/1.json',
      'history/log/5.json',
      'history/snapshots/0.json',
      'history/snapshots/3.json',
      'history/snapshots/6.json',
      'history/snapshots/7.json',
    ])
    expect(files.get('history/.gitignore')).toBe('*\n')
    const read = fromLog(files)
    if (!read.ok) throw new Error(JSON.stringify(read.faults))
    expect(canonical(read.log)).toBe(canonical(log))
    expect(fromLog(Object.fromEntries(files)).ok).toBe(true)
  })

  it('keeps the bytes of the project’s files in a snapshot', () => {
    const files = toLog(startLog(start))
    const read = fromLog(files)
    expect(read.ok && [...(read.log.snapshots[0]?.project.files['ast_hero0000'] ?? [])]).toEqual([
      ...PNG,
    ])
  })

  it('refuses files it did not write, naming each', () => {
    const { log } = logged(4, 2)
    const files = toLog(log)
    files.delete('history/snapshots/0.json')
    files.delete('history/log/1.json')
    files.set(
      'history/log/1.json',
      JSON.stringify({
        format: 'polymorph-history/1',
        from: 1,
        entries: [log.entries[0], log.entries[2]],
      }),
    )
    files.set('history/versions.json', '{')
    expect(fromLog(files)).toEqual({
      ok: false,
      faults: [
        { path: 'history/versions.json', message: 'is not JSON' },
        { path: 'history/log', message: 'the entry before step 3 is missing' },
        {
          path: 'history/log',
          message: 'the entries begin at step 1, and no snapshot holds step 0',
        },
      ],
    })
    expect(fromLog(new Map())).toEqual({
      ok: false,
      faults: [{ path: 'history/snapshots', message: 'a log holds at least one snapshot' }],
    })
    expect(fromLog({ 'history/snapshots/0.json': '{"format":"other"}' })).toMatchObject({
      ok: false,
      faults: [
        { path: 'history/snapshots/0.json', message: 'is not a `polymorph-history/1` file' },
      ],
    })
  })

  it('drops its oldest part beyond a size, and keeps every snapshot a version names', () => {
    const { log: early, projects } = logged(4, 2)
    const named = nameVersion(early, 'First draft', projects[4] as Project, {
      id: 'ver_draft000',
      at,
    }).log
    let log = named
    let project = projects[4] as Project
    for (let index = 5; index <= 12; index += 1) {
      const result = applyAll(project, [setPurpose(`Later ${index}.`)], ctx)
      if (!result.ok) throw new Error('refused')
      project = result.project
      log = record(
        log,
        historyEntry([setPurpose(`Later ${index}.`)], result.inverse, { label: 'Purpose', at }),
        project,
        {
          snapshotEvery: 2,
          sizeLimit: Number.POSITIVE_INFINITY,
        },
      )
    }
    const limit = logSize(log) - 1
    const small = compact(log, limit)
    expect(logSize(small)).toBeLessThanOrEqual(limit)
    expect(small.entries[0]?.seq).toBeGreaterThan(1)
    expect(small.snapshots.map((snapshot) => snapshot.seq)).toContain(4)
    expect(projectAt(small, 1, ctx).ok).toBe(false)
    expect(projectAt(small, 12, ctx).ok).toBe(true)
    const restored = restoreVersion(project, small, 'ver_draft000', ctx)
    expect(restored.ok).toBe(true)
    const tiny = compact(forgetVersion(log, 'ver_draft000'), 0)
    expect(tiny.snapshots.map((snapshot) => snapshot.seq)).toEqual([12])
    expect(tiny.entries).toEqual([])
  })
})

describe('restoring', () => {
  it('is no operations between equal projects', () => {
    expect(restore(start, starterProject(), ctx)).toEqual({ ok: true, ops: [] })
  })

  it('refuses a version the log does not have', () => {
    expect(restoreVersion(start, startLog(start), 'ver_missing0', ctx)).toEqual({
      ok: false,
      faults: [{ path: 'version', message: 'the log has no version `ver_missing0`' }],
    })
  })

  it('swaps elements between two screens, emptying one first', () => {
    const settingsRoot = start.screens['scr_settings']?.root as ScreenElement
    const theirs: ScreenElement = {
      id: 'n_plain000',
      component: 'Text',
      children: ['Plain words.'],
    }
    const ours = start.screens[WELCOME]?.root.children?.[0] as ScreenElement
    const before = applyAll(
      start,
      [
        { type: 'thread.remove', id: 'thr_thread01' },
        {
          type: 'element.insert',
          screen: 'scr_settings',
          parent: settingsRoot.id as string,
          index: 0,
          node: theirs,
        },
      ],
      ctx,
    )
    if (!before.ok) throw new Error(JSON.stringify(before.faults))
    const swapped = applyAll(
      before.project,
      [
        { type: 'element.remove', screen: WELCOME, id: 'n_heading0' },
        { type: 'element.remove', screen: 'scr_settings', id: 'n_plain000' },
        {
          type: 'element.insert',
          screen: 'scr_settings',
          parent: settingsRoot.id as string,
          index: 0,
          node: ours,
        },
        { type: 'element.insert', screen: WELCOME, parent: 'n_welcome0', index: 0, node: theirs },
      ],
      ctx,
    )
    if (!swapped.ok) throw new Error(JSON.stringify(swapped.faults))
    for (const [from, to] of [
      [before.project, swapped.project],
      [swapped.project, before.project],
    ] as const) {
      const built = restore(from, to, { ...ctx, newId: counterIds(5000) })
      if (!built.ok) throw new Error(JSON.stringify(built.faults))
      expect(built.ops.filter((op) => op.type === 'screen.replace')).toHaveLength(3)
      const emptied = built.ops.find(
        (op) =>
          op.type === 'screen.replace' &&
          equal(op.screen.root, { id: counterIds(5000)('element'), component: 'Stack' }),
      )
      expect(emptied).toBeDefined()
    }
  })

  it('writes again what uses an asset whose bytes changed under the same id', () => {
    const image = (start.screens[WELCOME]?.root.children?.[2] as ScreenElement).id as string
    const removed = applyAll(
      start,
      [
        {
          type: 'element.setProp',
          screen: WELCOME,
          id: image,
          name: 'src',
          value: 'hero.png',
        },
        { type: 'asset.remove', id: 'ast_hero0000' },
        {
          type: 'asset.add',
          asset: { id: 'ast_hero0000', kind: 'image', name: 'Hero', file: 'hero.png' },
          data: toBase64(new Uint8Array([...PNG, 9, 9, 9])),
        },
        {
          type: 'element.setProp',
          screen: WELCOME,
          id: image,
          name: 'src',
          value: { $asset: 'ast_hero0000' },
        },
      ],
      ctx,
    )
    if (!removed.ok) throw new Error(JSON.stringify(removed.faults))
    const built = restore(start, removed.project, ctx)
    if (!built.ok) throw new Error(JSON.stringify(built.faults))
    expect(built.ops.map((op) => op.type)).toContain('asset.remove')
  })
})

it('removes a palette before the palette it names as its more-contrast partner', () => {
  const azure = start.palettes['azure']!
  const added = applyAll(
    start,
    [
      { type: 'palette.add', palette: { ...azure, name: 'ocean-strong' } },
      { type: 'palette.add', palette: { ...azure, name: 'ocean', moreContrast: 'ocean-strong' } },
    ],
    ctx,
  )
  if (!added.ok) throw new Error(JSON.stringify(added.faults))
  const built = restore(added.project, start, ctx)
  expect(built.ok && built.ops).toEqual([
    { type: 'palette.remove', name: 'ocean' },
    { type: 'palette.remove', name: 'ocean-strong' },
  ])
})

describe('comparing', () => {
  it('lists what changed, part by part and element by element', () => {
    const next = applyAll(
      start,
      [
        { type: 'project.rename', name: 'Holidays' },
        { type: 'element.setText', screen: WELCOME, id: 'n_heading0', index: 0, text: 'Hi' },
        { type: 'element.move', screen: WELCOME, id: 'n_start000', parent: 'n_welcome0', index: 0 },
        { type: 'system.set', name: 'plain', path: ['overrides', 'radius', 'md'], value: 6 },
        { type: 'note.remove', id: 'nte_legal000' },
        { type: 'thread.remove', id: 'thr_thread02' },
      ]
        .reverse()
        .sort((a) => (a.type === 'thread.remove' ? -1 : 0)) as Operation[],
      ctx,
    )
    if (!next.ok) throw new Error(JSON.stringify(next.faults))
    const comparison = compare(start, next.project)
    expect(comparison.project).toEqual(['name'])
    expect(comparison.screens.changed).toEqual([WELCOME])
    expect(comparison.screens.elements[WELCOME]).toEqual({
      added: [],
      removed: [],
      changed: ['n_welcome0', 'n_heading0', 'n_actions0'],
      moved: ['n_start000'],
    })
    expect(comparison.systems).toEqual({ added: [], removed: [], changed: ['plain'] })
    expect(comparison.canvas.notes).toEqual({ added: [], removed: ['nte_legal000'], changed: [] })
    expect(comparison.comments.removed).toEqual(['thr_thread02'])
    expect(comparison.same).toBe(false)
    expect(compare(start, starterProject()).same).toBe(true)
  })

  it('lists the elements of a changed block', () => {
    const next = applyAll(
      start,
      [
        {
          type: 'block.set',
          id: 'blk_promo000',
          name: 'Offer card',
          root: {
            ...(start.blocks['blk_promo000']?.root as ScreenElement),
            props: { label: 'Offer' },
          },
        },
      ],
      ctx,
    )
    if (!next.ok) throw new Error(JSON.stringify(next.faults))
    expect(compare(start, next.project).blocks).toEqual({
      added: [],
      removed: [],
      changed: ['blk_promo000'],
      elements: { blk_promo000: { added: [], removed: [], changed: ['n_promo000'], moved: [] } },
    })
  })

  it('notices a new order on its own', () => {
    const next = applyAll(
      start,
      [{ type: 'project.reorder', screens: ['scr_settings', WELCOME] }],
      ctx,
    )
    expect(next.ok && compare(start, next.project)).toMatchObject({
      project: ['screens'],
      same: false,
    })
  })
})

describe('over generated sequences', () => {
  const SEQUENCES = 150
  const LENGTH = 8

  it(
    `restores any point from any other, and the log gives back every step (${SEQUENCES} sequences)`,
    { timeout: 120_000 },
    () => {
      let restored = 0
      for (let seed = 1; seed <= SEQUENCES; seed += 1) {
        const rand = random(seed + 50_000)
        const make = counterIds(seed * 1000 + 500_000)
        let project: Project = start
        let log = startLog(start)
        const points: Project[] = [start]
        for (let index = 0; index < LENGTH; index += 1) {
          const { label, ops } = generate(project, rand, REGISTRY, make)
          const result = applyAll(project, ops, ctx)
          if (!result.ok) continue
          project = result.project
          points.push(project)
          log = record(log, historyEntry(ops, result.inverse, { label, at }), project, {
            snapshotEvery: 3,
          })
        }
        const read = fromLog(toLog(log, { chunk: 2 }))
        if (!read.ok) throw new Error(`seed ${seed}: ${JSON.stringify(read.faults)}`)
        points.forEach((point, seq) => {
          const again = projectAt(read.log, seq, ctx)
          expect(again.ok && sameContent(again.project, point), `seed ${seed}, step ${seq}`).toBe(
            true,
          )
        })
        const from = points[rand.int(points.length)] as Project
        const to = points[rand.int(points.length)] as Project
        for (const [a, b] of [
          [from, to],
          [to, from],
          [project, start],
        ] as const) {
          const built = restore(a, b, { ...ctx, newId: make })
          expect(built.ok, `seed ${seed}: ${JSON.stringify(built)}`).toBe(true)
          if (built.ok) restored += 1
        }
      }
      expect(restored).toBe(SEQUENCES * 3)
    },
  )
})
