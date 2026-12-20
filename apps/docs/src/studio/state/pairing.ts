import type { Pairing, Project } from '@polymorph/project'

/**
 * The pairing Studio works on: the one the view names while the project still holds its system
 * and palette, otherwise the project's main pairing. A system deleted or renamed by an undo
 * leaves the view's pairing naming nothing, and Studio falls back without a step of its own. The
 * design panel edits it, the system sheet draws it, and the export writes it.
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
