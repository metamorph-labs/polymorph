import { SCREEN_FORMAT, type Screen } from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { smallProject } from '../storage/project.fixture'
import { pageDispatch } from './page-dispatch'
import { createProjectStore } from './project-store'
import { createViewStore } from './view-store'

/** The dispatch Studio's page hands its parts and the designer's agent. */
describe('the page dispatch', () => {
  const screen = (id: string, name: string): Screen => ({
    spec: SCREEN_FORMAT,
    id,
    name,
    purpose: 'Says hello.',
    inputs: [],
    inputs: [],
    root: { id: `n_${id.slice(4)}`, component: 'Text', children: ['Hello'] },
  })

  function open() {
    const store = createProjectStore({ registry: REGISTRY })
    store.open({
      project: smallProject(),
      place: { kind: 'none' },
      placeHolds: false,
      writable: true,
    })
    const view = createViewStore()
    return { store, view, dispatch: pageDispatch({ store, view }, REGISTRY) }
  }

  it('gives a new screen a frame on the canvas in the same step, and selects it', () => {
    const { store, view, dispatch } = open()
    const result = dispatch([{ type: 'screen.add', screen: screen('scr_first000', 'First') }], {
      label: 'Add a screen',
    })
    expect(result.ok).toBe(true)
    const project = store.getSnapshot().project
    const frame = project?.canvas.frames.find((each) => each.screen === 'scr_first000')
    expect(frame).toBeDefined()
    expect(view.getSnapshot().canvasSelection).toEqual([frame?.id])
    expect(store.getSnapshot().history.past).toHaveLength(1)
  })

  it('builds a second change on the first when both come before the page draws again', () => {
    const { store, dispatch } = open()
    dispatch([{ type: 'screen.add', screen: screen('scr_first000', 'First') }], { label: 'One' })
    dispatch([{ type: 'screen.add', screen: screen('scr_second00', 'Second') }], { label: 'Two' })
    const frames = store.getSnapshot().project?.canvas.frames ?? []
    const first = frames.find((frame) => frame.screen === 'scr_first000')
    const second = frames.find((frame) => frame.screen === 'scr_second00')
    expect(first).toBeDefined()
    expect(second).toBeDefined()
    // The second frame is placed beside the first, where a dispatch that read the project as the
    // page last drew it would have put it on top of the first.
    expect([second?.x, second?.y]).not.toEqual([first?.x, first?.y])
  })
})
