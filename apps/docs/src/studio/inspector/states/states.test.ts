import { applyAll, placeOf, type Operation, type Project, type Screen } from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../../registry'
import { loadStarter } from '../../starter/starter'
import {
  addState,
  duplicateState,
  freeName,
  moveState,
  nameFault,
  removalOf,
  removeState,
  renameState,
  showIn,
  type Planned,
} from './states'

/**
 * What the states section does to a screen's states, applied to the starter project with the
 * core's `applyAll`, so each group is held to the checker as the page's store holds it.
 */

const starter: Project = await loadStarter()
const INBOX = 'scr_inbox000'

/** Ids for new states that a test can name. */
const ids = () => {
  let count = 0
  return () => `st_test${String((count += 1)).padStart(4, '0')}`
}

function applied(project: Project, planned: Planned): Project {
  if (!planned.ok) throw new Error(planned.reason)
  const result = applyAll(project, planned.ops, { registry: REGISTRY })
  if (!result.ok) throw new Error(JSON.stringify(result.faults))
  return result.project
}

const inbox = (project: Project = starter): Screen => project.screens[INBOX] as Screen
const names = (screen: Screen) => (screen.states ?? []).map((state) => state.name)

describe('a state’s name', () => {
  it('is refused when it is empty or reads the same as another in code', () => {
    expect(nameFault(inbox(), '  ')).toBe('Give the state a name.')
    expect(nameFault(inbox(), 'Empty')).toBe('This screen already has a state called “Empty”.')
    expect(nameFault(inbox(), 'EMPTY ')).toBe(
      '“EMPTY” reads the same as “Empty” in code. Choose a name that differs by more than capitals or spaces.',
    )
    // A state keeps its own name when renamed to it.
    expect(nameFault(inbox(), 'Empty', 'st_f6xk1iqs')).toBeUndefined()
    expect(freeName(inbox(), 'Empty')).toBe('Empty 2')
  })
})

describe('adding a state', () => {
  it('adds it last, with the data of the state it starts from, or none', () => {
    const planned = addState(inbox(), 'Full', 'st_ic97vaku', ids())
    const project = applied(starter, planned)
    expect(names(inbox(project))).toEqual(['Default', 'Empty', 'Loading', 'Full'])
    const [first, , , added] = inbox(project).states ?? []
    expect(added?.data).toEqual(first?.data)
    expect(added?.data).not.toBe(first?.data)
    const bare = applied(starter, addState(inbox(), 'Bare', undefined, ids()))
    expect(inbox(bare).states?.at(-1)?.data).toEqual({})
  })

  it('is refused with the name’s fault', () => {
    expect(addState(inbox(), 'loading', undefined)).toEqual({
      ok: false,
      reason:
        '“loading” reads the same as “Loading” in code. Choose a name that differs by more than capitals or spaces.',
    })
  })
})

describe('renaming, duplicating and moving a state', () => {
  it('renames it', () => {
    const project = applied(starter, renameState(inbox(), 'st_f6xk1iqs', ' No tickets '))
    expect(names(inbox(project))).toEqual(['Default', 'No tickets', 'Loading'])
  })

  it('duplicates it after itself, shown with every element the original shows', () => {
    // Show the list's empty state's message only in Empty, then duplicate Empty.
    const shown = applied(
      starter,
      showIn(inbox(), placeOf(inbox().root, 'n_tickettb')!.node as never, ['st_f6xk1iqs']),
    )
    const planned = duplicateState(inbox(shown), 'st_f6xk1iqs', ids())
    const project = applied(shown, planned)
    expect(names(inbox(project))).toEqual(['Default', 'Empty', 'Empty copy', 'Loading'])
    const table = placeOf(inbox(project).root, 'n_tickettb')!.node as { states?: string[] }
    expect(table.states).toEqual(['st_f6xk1iqs', 'st_test0001'])
  })

  it('moves it up and down, and not past either end', () => {
    const project = applied(starter, moveState(inbox(), 'st_jlwffxfz', -1))
    expect(names(inbox(project))).toEqual(['Default', 'Loading', 'Empty'])
    expect(moveState(inbox(), 'st_ic97vaku', -1)).toEqual({
      ok: false,
      reason: 'The state cannot move further.',
    })
  })
})

describe('deleting a state', () => {
  it('takes the elements shown only in it, and shows the rest in the other states', () => {
    const screen = inbox()
    const table = placeOf(screen.root, 'n_tickettb')!.node as never
    const button = placeOf(screen.root, 'n_7ugzikga')!.node as never
    let project = applied(starter, showIn(screen, table, ['st_f6xk1iqs']))
    project = applied(project, showIn(inbox(project), button, ['st_f6xk1iqs', 'st_jlwffxfz']))
    const removal = removalOf(project, inbox(project), 'st_f6xk1iqs')
    expect(removal.elements.map((element) => element.id)).toEqual(['n_tickettb'])
    const after = applied(project, removeState(project, inbox(project), 'st_f6xk1iqs'))
    expect(names(inbox(after))).toEqual(['Default', 'Loading'])
    expect(placeOf(inbox(after).root, 'n_tickettb')).toBeUndefined()
    expect(
      (placeOf(inbox(after).root, 'n_7ugzikga')!.node as { states?: string[] }).states,
    ).toEqual(['st_jlwffxfz'])
  })

  it('shows the first state in a frame that showed it, and keeps comments on the screen', () => {
    const frame = starter.canvas.frames.find((each) => each.screen === INBOX)!
    const thread = {
      id: 'thr_test0001',
      on: { screen: INBOX, state: 'st_jlwffxfz' },
      resolved: false,
      comments: [
        { id: 'cmt_test0001', author: 'Ana', at: '2026-01-01T00:00:00Z', text: 'Spinner?' },
      ],
    }
    const ops: Operation[] = [
      { type: 'frame.set', id: frame.id, field: 'state', value: 'st_jlwffxfz' },
      { type: 'thread.add', thread },
    ]
    const result = applyAll(starter, ops, { registry: REGISTRY })
    if (!result.ok) throw new Error(JSON.stringify(result.faults))
    const project = result.project
    expect(removalOf(project, inbox(project), 'st_jlwffxfz')).toMatchObject({
      frames: 1,
      threads: 1,
    })
    const after = applied(project, removeState(project, inbox(project), 'st_jlwffxfz'))
    expect(after.canvas.frames.find((each) => each.id === frame.id)?.state).toBeUndefined()
    expect(after.comments.find((each) => each.id === thread.id)?.on).toEqual({ screen: INBOX })
  })
})

describe('showing an element in some states', () => {
  it('writes the states chosen, none for every state, and refuses none', () => {
    const screen = inbox()
    const table = placeOf(screen.root, 'n_tickettb')!.node as never
    expect(showIn(screen, table, ['st_jlwffxfz', 'st_ic97vaku'])).toEqual({
      ok: true,
      ops: [
        {
          type: 'element.setStates',
          screen: INBOX,
          id: 'n_tickettb',
          states: ['st_ic97vaku', 'st_jlwffxfz'],
        },
      ],
    })
    expect(showIn(screen, table, ['st_ic97vaku', 'st_f6xk1iqs', 'st_jlwffxfz'])).toEqual({
      ok: true,
      ops: [{ type: 'element.setStates', screen: INBOX, id: 'n_tickettb' }],
    })
    expect(showIn(screen, table, [])).toMatchObject({ ok: false })
  })
})
