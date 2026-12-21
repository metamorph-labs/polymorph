import type { ProjectRegistry } from '@polymorph/project'

import { DEVICES } from '../../harness/studio/ScreenFrame'
import { dispatchThroughBlocks } from '../blocks/dispatch'
import { withFrames } from '../canvas/framing'
import { frameBox } from '../canvas/geometry'
import { showOnCanvas } from '../canvas/run'
import { canvasSpace } from '../canvas/space'
import type { Dispatch } from './context'
import type { ProjectStore } from './project-store'
import { deviceWidth, type ViewStore } from './view-store'

/**
 * The dispatch Studio's page hands its parts and the designer's agent. An edit to an element of a
 * placed block is made in the block (`../blocks/dispatch.ts`), and a screen added anywhere gets a
 * frame on the canvas in the same step, at the size of the device on show
 * (`../canvas/framing.ts`). Those frames become the canvas's selection, and the canvas, when it
 * is on show, brings them into view.
 *
 * Each call reads the store's project and view as they are when it runs, not as the page last
 * drew them, so a second change made before the page draws again builds on the first: two of an
 * agent's changes that arrive together, or two screens added in one handler.
 */
export function pageDispatch(
  session: { store: ProjectStore; view: ViewStore },
  registry: ProjectRegistry,
): Dispatch {
  return (ops, details) => {
    const project = session.store.getSnapshot().project
    if (project === null) return session.store.dispatch(ops, details)
    const view = session.view.getSnapshot()
    const width = deviceWidth(view.device)
    const named = Object.values(DEVICES).find((device) => device.width === width)
    const size = { width, height: named?.height ?? DEVICES.desktop.height }
    const framed = withFrames(project, ops, size, canvasSpace(project))
    const result = dispatchThroughBlocks(project, registry, session.store.dispatch)(framed, details)
    if (result.ok && framed !== ops) {
      const added = framed.flatMap((op) =>
        op.type === 'frame.add' && !ops.includes(op) ? [op.frame] : [],
      )
      const setView = session.view.set
      setView({ canvasSelection: added.map((frame) => frame.id) })
      showOnCanvas({ setView }, added.map(frameBox))
    }
    return result
  }
}
