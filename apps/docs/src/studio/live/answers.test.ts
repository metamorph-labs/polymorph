import type { LiveAnswer, LiveRequest } from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { createProjectStore, type ProjectStore } from '../state/project-store'
import { START } from '../state/view-store'
import { smallProject } from '../storage/project.fixture'
import { answer, liveView, projectAnswer, type ApplyThrough } from './answers'

/**
 * What Studio tells a connected agent and how it answers, with the project store a designer's
 * edits go through. The connection that carries these is tested in a browser
 * (`LiveConnection.test.tsx`), and the agent's end in `packages/mcp/src/live.test.ts`.
 */

function opened(writable = true): ProjectStore {
  const store = createProjectStore({ registry: REGISTRY })
  store.open({ project: smallProject(), place: { kind: 'none' }, placeHolds: false, writable })
  return store
}

const through = (store: ProjectStore): ApplyThrough => ({
  dispatch: store.dispatch,
  current: store.getSnapshot,
})

const apply = (operations: unknown[], label = 'Rename the start button'): LiveRequest => ({
  kind: 'apply',
  operations,
  label,
})

const RENAME = {
  type: 'element.setProp',
  screen: 'scr_welcome0',
  id: 'n_start000',
  name: 'label',
  value: 'Begin',
}

describe('what Studio shows the agent', () => {
  it('says no project is open, and that nothing can change', () => {
    const view = liveView({ project: null, revision: 0, writable: true }, START)
    expect(view).toMatchObject({ project: null, writable: false, screen: null, selection: [] })
  })

  it('names the screen on show, its file and its first state when none is chosen', () => {
    const store = opened()
    const view = liveView(store.getSnapshot(), START)
    expect(view.project).toBe('Relay')
    expect(view.screen).toEqual({
      id: 'scr_welcome0',
      name: 'WelcomeView',
      file: 'screens/welcome-view.json',
    })
    expect(view.state).toBeNull()
    expect(view.writable).toBe(true)
  })

  it('reads each selected element’s member, props and words, by lasting id', () => {
    const store = opened()
    const view = liveView(store.getSnapshot(), {
      ...START,
      screen: 'scr_welcome0',
      selection: ['n_start000', 'n_hello000', 'n_gone0000'],
      canvasSelection: ['frm_welcome0', 'nte_first000', 'frm_gone0000'],
    })
    expect(view.selection).toEqual([
      { id: 'n_start000', member: 'Button', props: { label: 'Start', onClick: { $: 'onStart' } } },
      { id: 'n_hello000', member: 'Text', text: 'Welcome' },
      { id: 'n_gone0000' },
    ])
    expect(view.canvas).toEqual([
      { id: 'frm_welcome0', kind: 'frame', screen: 'scr_welcome0' },
      { id: 'nte_first000', kind: 'note' },
    ])
  })
})

describe('reading the project', () => {
  it('answers each JSON file parsed, lists the assets, and names the revision', () => {
    const store = opened()
    const read = projectAnswer(store.getSnapshot()) as Extract<LiveAnswer, { kind: 'project' }>
    expect(read.kind).toBe('project')
    expect(read.revision).toBe(store.getSnapshot().revision)
    expect(Object.keys(read.files)).toContain('project.json')
    expect(read.files['screens/welcome-view.json']).toMatchObject({ id: 'scr_welcome0' })
    expect(read.assets).toEqual(['assets/images/logo.png'])
  })

  it('answers only the files asked for, and refuses a path the project has no file at', () => {
    const store = opened()
    const some = projectAnswer(store.getSnapshot(), ['project.json'])
    expect(some.kind === 'project' && Object.keys(some.files)).toEqual(['project.json'])
    const none = projectAnswer(store.getSnapshot(), ['project.json', 'screens/nowhere.json'])
    expect(none).toEqual({
      kind: 'refused',
      faults: [
        { path: 'paths', message: '`screens/nowhere.json` is not a JSON file of the project' },
      ],
    })
  })

  it('refuses when no project is open', () => {
    const store = createProjectStore({ registry: REGISTRY })
    expect(answer('Claude', { kind: 'project' }, through(store)).kind).toBe('refused')
  })
})

describe('changing the project', () => {
  it('applies a lawful group as one step labelled with the agent’s name', () => {
    const store = opened()
    const before = store.getSnapshot().revision
    const answered = answer('Claude', apply([RENAME]), through(store))
    const after = store.getSnapshot()
    const step = after.history.past.at(-1)
    expect(answered).toEqual({
      kind: 'applied',
      step: step?.id,
      before,
      revision: after.revision,
    })
    expect(step?.label).toBe('Claude: Rename the start button')
    expect(after.project?.screens['scr_welcome0']?.root.children?.[2]).toMatchObject({
      props: { label: 'Begin' },
    })
    // The designer undoes it as they undo their own.
    expect(store.undo().ok).toBe(true)
    expect(store.getSnapshot().project?.screens['scr_welcome0']?.root.children?.[2]).toMatchObject({
      props: { label: 'Start' },
    })
  })

  it('refuses a group the checker refuses, whole, and changes nothing', () => {
    const store = opened()
    const before = store.getSnapshot()
    const answered = answer(
      'Claude',
      apply([RENAME, { ...RENAME, name: 'tone', value: 'purple' }]),
      through(store),
    )
    expect(answered.kind).toBe('refused')
    expect(answered.kind === 'refused' && answered.faults.length).toBeGreaterThan(0)
    expect(store.getSnapshot().project).toBe(before.project)
    expect(store.getSnapshot().history).toBe(before.history)
  })

  it('refuses what is not an operation before it reaches the project', () => {
    const store = opened()
    for (const operations of [
      ['rename'],
      [{ type: 'element.paint' }],
      [{ type: 'element.setProp' }],
    ]) {
      const answered = answer('Claude', apply(operations), through(store))
      expect(answered.kind, JSON.stringify(operations)).toBe('refused')
    }
    expect(store.getSnapshot().history.past).toEqual([])
  })

  it('refuses an empty group, too large a group and a label that names nothing', () => {
    const store = opened()
    const refused = (request: LiveRequest) => {
      const answered = answer('Claude', request, through(store))
      return answered.kind === 'refused' ? answered.faults.map((fault) => fault.path) : []
    }
    expect(refused(apply([]))).toEqual(['operations'])
    expect(refused(apply(Array.from({ length: 201 }, () => RENAME)))).toEqual(['operations'])
    expect(refused(apply([RENAME], '  '))).toEqual(['label'])
    expect(refused(apply([RENAME], 'x'.repeat(81)))).toEqual(['label'])
    expect(store.getSnapshot().history.past).toEqual([])
  })

  it('refuses in a tab that only reads the project', () => {
    const store = opened(false)
    const answered = answer('Claude', apply([RENAME]), through(store))
    expect(answered.kind === 'refused' && answered.faults[0]?.message).toContain('only reads')
  })

  it('refuses when no project is open', () => {
    const store = createProjectStore({ registry: REGISTRY })
    const answered = answer('Claude', apply([RENAME]), through(store))
    expect(answered.kind === 'refused' && answered.faults[0]?.message).toContain('No project')
  })
})
