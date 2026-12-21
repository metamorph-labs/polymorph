import { throughBlocks, type Project, type ProjectRegistry } from '@polymorph/project'

import { useDispatch, useProject, useRegistry, type Dispatch } from '../state/context'

/**
 * A dispatch that takes a change named at an element of a placed block, `<placement>/<element>`,
 * and makes it in the block (`throughBlocks`), so it reaches every place the block is placed. A
 * change to a screen's own elements passes as it is. A change the core refuses, such as a move out
 * of a block, comes back refused without a step.
 *
 * The inspector and the layers hand their changes to this dispatch, so a part of a block is edited
 * where it is placed.
 */
export function dispatchThroughBlocks(
  project: Project,
  registry: ProjectRegistry,
  dispatch: Dispatch,
): Dispatch {
  return (ops, details) => {
    const through = throughBlocks(project, ops, { registry })
    if (!through.ok) return { ok: false, faults: through.faults }
    return dispatch(through.ops, details)
  }
}

/** `dispatchThroughBlocks` over the open project, for a part of Studio that reads the hooks. */
export function useDispatchThroughBlocks(): Dispatch {
  const project = useProject()
  const registry = useRegistry()
  const dispatch = useDispatch()
  return project === null ? dispatch : dispatchThroughBlocks(project, registry, dispatch)
}
