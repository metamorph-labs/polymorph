import type { Pairing, Project } from '@polymorph/project'

import type { StudioSlotProps } from '../shell/slots'
import { DesignPanel } from './DesignPanel'

/**
 * The pairing the panel edits: the one the view names while the project still holds its system
 * and palette, otherwise the project's main pairing. A system deleted or renamed by an undo
 * leaves the view's pairing naming nothing, and the panel falls back without a step of its own.
 */
export function editedPairing(project: Project, chosen: Pairing | null): Pairing {
  if (
    chosen !== null &&
    Object.hasOwn(project.systems, chosen.system) &&
    Object.hasOwn(project.palettes, chosen.palette)
  ) {
    return chosen
  }
  return project.manifest.main
}

/** The design panel joined to Studio's stores: the body of the page's design slot. */
export function StudioDesign({ project, dispatch, view, setView }: StudioSlotProps) {
  return (
    <DesignPanel
      project={project}
      pairing={editedPairing(project, view.pairing)}
      dispatch={(ops, options) => dispatch([...ops], options)}
      onPairingChange={(pairing) => setView({ pairing })}
    />
  )
}
