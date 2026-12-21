import { applyAll, type Operation, type Project } from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { smallProject } from '../storage/project.fixture'
import { canvasPins, pinnedThreads, stagePins } from './pins'
import { currentTarget } from './target'
import {
  deleteComment,
  deleteThread,
  framesFor,
  inPlace,
  newComment,
  onStage,
  pinName,
  repin,
  replyTo,
  resolveThread,
  startThread,
  targetWords,
  threadsByState,
} from './threads'
import { ago } from './words'

/**
 * Comment threads as steps the core takes, the words that say where a thread is, which threads
 * have lost their place, and where each pin is drawn.
 */

function after(project: Project, ops: readonly Operation[]): Project {
  const result = applyAll(project, ops, { registry: REGISTRY })
  if (!result.ok) throw new Error(result.faults.map((fault) => fault.message).join('; '))
  return result.project
}

const AT = new Date('2026-12-21T09:00:00.000Z')
const SCREEN = 'scr_welcome0'

/** The small project with a second state on its screen, `Empty`. */
function withStates(): Project {
  const project = smallProject()
  project.screens[SCREEN]!.states = [
    { id: 'st_default0', name: 'Default', data: {} },
    { id: 'st_empty000', name: 'Empty', data: {} },
  ]
  return project
}

describe('where a thread is', () => {
  it('says a screen, an element on it, a state and a note in words', () => {
    const project = withStates()
    expect(targetWords(project, { screen: SCREEN })).toBe('Welcome view')
    expect(targetWords(project, { screen: SCREEN, state: 'st_empty000' })).toBe(
      'Welcome view, in Empty',
    )
    expect(targetWords(project, { screen: SCREEN, element: 'n_start000' })).toBe(
      'Button “Start” on Welcome view',
    )
    expect(targetWords(project, { note: 'nte_first000' })).toBe('Note: First run only.')
  })

  it('says when the place is gone, and holds such a thread out of place', () => {
    const project = withStates()
    const element = { screen: SCREEN, element: 'n_gone0000' }
    expect(targetWords(project, element)).toBe('Welcome view: an element that is gone')
    expect(inPlace(project, element)).toBe(false)
    expect(inPlace(project, { screen: SCREEN, state: 'st_gone0000' })).toBe(false)
    expect(inPlace(project, { screen: 'scr_gone0000' })).toBe(false)
    expect(targetWords(project, { note: 'nte_gone0000' })).toBe('A note that is gone')
    expect(inPlace(project, { screen: SCREEN, element: 'n_start000' })).toBe(true)
  })
})

describe('steps', () => {
  it('starts a thread, answers it, resolves it, and an answer reopens it', () => {
    const project = smallProject()
    const start = startThread({ screen: SCREEN }, newComment(' Ada ', ' Too busy? ', AT))
    expect(start.thread.comments[0]).toMatchObject({ author: 'Ada', text: 'Too busy?' })
    let next = after(project, start.ops)
    next = after(next, resolveThread(start.thread, true).ops)
    expect(threadsByState(next).resolved.map((each) => each.id)).toEqual([start.thread.id])

    const resolved = next.comments.find((each) => each.id === start.thread.id)!
    const reply = replyTo(resolved, newComment('Bo', 'Fixed', AT))
    next = after(next, reply.ops)
    const reopened = next.comments.find((each) => each.id === start.thread.id)!
    expect(reopened.resolved).toBe(false)
    expect(reopened.comments.map((each) => each.text)).toEqual(['Too busy?', 'Fixed'])
  })

  it('lists open threads with the latest activity first', () => {
    const project = smallProject()
    const later = startThread({ screen: SCREEN }, newComment('Bo', 'Later', AT))
    const next = after(project, later.ops)
    expect(threadsByState(next).open.map((each) => each.id)).toEqual([
      later.thread.id,
      'thr_start000',
    ])
  })

  it('deletes a reply alone, and the thread with its only comment', () => {
    const project = smallProject()
    const thread = project.comments[0]!
    expect(deleteComment(thread, 'cmt_start000').ops).toEqual([
      { type: 'thread.remove', id: 'thr_start000' },
    ])
    const reply = newComment('Bo', 'Yes', AT)
    const answered = after(project, replyTo(thread, reply).ops)
    const step = deleteComment(answered.comments[0]!, reply.id)
    expect(after(answered, step.ops).comments[0]!.comments).toHaveLength(1)
    expect(after(project, deleteThread(thread).ops).comments).toEqual([])
  })

  it('pins a thread that lost its element to its screen, in the same order', () => {
    const project = smallProject()
    const lost = { ...project.comments[0]!, on: { screen: SCREEN, element: 'n_gone0000' } }
    const extra = startThread({ screen: SCREEN }, newComment('Bo', 'Second', AT))
    const held = after(project, [
      { type: 'thread.remove', id: lost.id },
      { type: 'thread.add', thread: lost, index: 0 },
      ...extra.ops,
    ])
    const next = after(held, repin(held, lost, { screen: SCREEN }).ops)
    expect(next.comments.map((each) => each.id)).toEqual(['thr_start000', extra.thread.id])
    expect(next.comments[0]!.on).toEqual({ screen: SCREEN })
  })
})

describe('pins', () => {
  it('names a pin by its author, its first words and its replies', () => {
    const thread = smallProject().comments[0]!
    expect(pinName(thread)).toBe('Comment by Ada: Bigger?')
    const replies = [1, 2].map((each) => newComment('Bo', String(each), AT))
    expect(pinName({ ...thread, comments: [...thread.comments, ...replies] })).toBe(
      'Comment by Ada: Bigger?. 2 replies',
    )
  })

  it('draws a pin on each frame showing its state, or on every frame of the screen', () => {
    const project = withStates()
    project.canvas.frames.push({
      id: 'frm_empty000',
      screen: SCREEN,
      state: 'st_empty000',
      x: 500,
      y: 0,
      width: 390,
      height: 844,
    })
    const ids = (on: Parameters<typeof framesFor>[1]) =>
      framesFor(project, on).map((frame) => frame.id)
    expect(ids({ screen: SCREEN })).toEqual(['frm_welcome0', 'frm_empty000'])
    expect(ids({ screen: SCREEN, state: 'st_empty000' })).toEqual(['frm_empty000'])
    expect(ids({ screen: SCREEN, state: 'st_default0' })).toEqual(['frm_welcome0'])
    expect(onStage(project, { screen: SCREEN, state: 'st_empty000' }, SCREEN, null)).toBe(false)
    expect(onStage(project, { screen: SCREEN, state: 'st_default0' }, SCREEN, null)).toBe(true)
  })

  it('places a pin inside the corner of its element, or of its frame while unmeasured', () => {
    const project = smallProject()
    const frames = new Map([['frm_welcome0', { x: 0, y: 0, width: 390, height: 844 }]])
    const threads = pinnedThreads(project, null)
    const unmeasured = canvasPins(project, threads, frames, () => null)
    expect(unmeasured).toMatchObject([{ frame: 'frm_welcome0', x: 390, y: 0, index: 0 }])
    const button = { x: 20, y: 700, width: 350, height: 44 }
    const measured = canvasPins(project, threads, frames, () => new Map([['n_start000', button]]))
    expect(measured).toMatchObject([{ x: 370, y: 700 }])
    // A frame drawn as a picture reports no element, and the pin stays where it was last seen.
    expect(canvasPins(project, threads, frames, () => null)).toMatchObject([{ x: 370, y: 700 }])
    expect(stagePins(project, threads, SCREEN, null, 390, new Map())).toMatchObject([
      { x: 390, y: 0 },
    ])
  })

  it('sets pins at one point side by side, and leaves resolved threads out unless open', () => {
    const project = smallProject()
    const second = startThread({ screen: SCREEN, element: 'n_start000' }, newComment('Bo', 'B', AT))
    const third = startThread({ note: 'nte_first000' }, newComment('Bo', 'C', AT))
    const next = after(project, [
      ...second.ops,
      ...third.ops,
      ...resolveThread(project.comments[0]!, true).ops,
    ])
    const frames = new Map([['frm_welcome0', { x: 0, y: 0, width: 390, height: 844 }]])
    expect(canvasPins(next, pinnedThreads(next, null), frames, () => null)).toMatchObject([
      { thread: { id: second.thread.id }, index: 0 },
      { thread: { id: third.thread.id }, x: 320, y: 900, place: 'centred' },
    ])
    const open = canvasPins(next, pinnedThreads(next, 'thr_start000'), frames, () => null)
    expect(open.map((pin) => pin.index)).toEqual([0, 1, 0])
  })
})

describe('the place a new comment is for', () => {
  it('is the one selected note, else the screen with its element and its state', () => {
    const project = withStates()
    const view = { screen: SCREEN, state: 'st_empty000', selection: ['n_start000'] }
    expect(currentTarget(project, view, ['nte_first000'])).toEqual({ note: 'nte_first000' })
    expect(currentTarget(project, view, [])).toEqual({
      screen: SCREEN,
      element: 'n_start000',
      state: 'st_empty000',
    })
    expect(currentTarget(smallProject(), { ...view, selection: [] }, [])).toEqual({
      screen: SCREEN,
    })
  })
})

describe('how long ago', () => {
  it('says the largest whole unit', () => {
    const now = Date.parse('2026-12-21T09:00:00.000Z')
    expect(ago('2026-12-21T08:59:50.000Z', now, 'en')).toBe('now')
    expect(ago('2026-12-21T08:55:00.000Z', now, 'en')).toBe('5 min. ago')
    expect(ago('2026-12-20T09:00:00.000Z', now, 'en')).toBe('yesterday')
    expect(ago('not a time', now, 'en')).toBe('')
  })
})
