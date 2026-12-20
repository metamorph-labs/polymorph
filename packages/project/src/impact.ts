/**
 * What a change to a system reaches: the tokens it changes, the members that read them, the
 * screens that wear the system, and the elements of those screens that draw a reached member.
 *
 * Which tokens a member reads comes from the registry (`components[].tokens`), which `pnpm
 * registry` writes from each member's recipe and the recipes it composes. A screen wears a
 * system when its own pairing, or the project's main pairing when it has none, names the system.
 * A frame that previews a screen in a pairing of its own is listed apart, because the screen
 * itself does not wear that pairing.
 */

import { memberSlug } from '@polymorph/registry/exceptions'
import type { ComponentException } from '@polymorph/theme'

import type { Block, Pairing, Project, Screen, ScreenElement } from './model'
import { places } from './places'
import { familyOf, type SystemRegistry } from './system'
import { isElementValue, isPlacement, placedBlocks } from './tree'

/** A change to a system, as far as its reach is concerned. */
export type Change =
  /** Every token of a family: `radius`, `space`, `accent`, `type` and the other families. */
  | { kind: 'family'; family: string }
  /** These tokens, by their custom property names. */
  | { kind: 'tokens'; names: readonly string[] }
  /** A member exception: one member's own step for one class of one family. */
  | ({ kind: 'exception' } & Pick<ComponentException, 'component' | 'family' | 'class'>)

/** A screen that wears the system and draws a member the change reaches. */
export interface ScreenImpact {
  screen: string
  name: string
  /** The elements of the screen's own tree that draw a reached member, in document order. */
  elements: string[]
  /** The block placements in the screen whose block draws a reached member, by placement id. */
  placements: string[]
}

export interface Impact {
  system: string
  /** The tokens the change reaches. */
  tokens: string[]
  /** The members that read one of them, by name, in the registry's order. */
  members: string[]
  /** Every screen that wears the system, by id, in the project's order. */
  wearing: string[]
  /** The screens among them that draw a reached member. */
  screens: ScreenImpact[]
  /** The blocks that draw a reached member, by id. */
  blocks: string[]
  /** The frames that preview a screen in the system through a pairing of their own. */
  frames: string[]
}

/** The member an element draws: its own name, or the owner of the part it is. */
export const memberOf = (component: string): string => component.split('.')[0] as string

/** The pairing a screen wears: its own, or the project's main pairing. */
export function pairingOf(project: Project, screen: Screen): Pairing {
  return screen.theme ?? project.manifest.main
}

/** The screens that wear a system, by id, in the project's order. */
export function wearing(project: Project, system: string): string[] {
  return project.manifest.screens.filter((id) => {
    const screen = project.screens[id]
    return screen !== undefined && pairingOf(project, screen).system === system
  })
}

/** The elements of a tree that draw one of the members, by id, in document order. */
function drawing(root: ScreenElement, members: ReadonlySet<string>): string[] {
  return places(root)
    .filter((place) => isElementValue(place.node) && members.has(memberOf(place.node.component)))
    .map((place) => place.node.id as string)
}

/**
 * Which tokens, members, screens, blocks and frames a change to a system reaches. A change names
 * one or several changes; their reach is the union.
 */
export function impact(
  project: Project,
  system: string,
  change: Change | readonly Change[],
  registry: SystemRegistry,
): Impact {
  const changes = Array.isArray(change) ? (change as readonly Change[]) : [change as Change]
  const family = familyOf(registry)
  const tokens = new Set<string>()
  const read = new Set<string>()
  const members = new Set<string>()
  for (const item of changes) {
    if (item.kind === 'exception') {
      // An exception reaches its own member only, and only when the member reads the class.
      const token = `--pm-${item.family}-${item.class}`
      tokens.add(token)
      const member = registry.components.find(
        (component) => memberSlug(component.name) === memberSlug(item.component),
      )
      if (member?.tokens.includes(token)) members.add(member.name)
      continue
    }
    const names =
      item.kind === 'family'
        ? registry.theme.customProperties.filter((name) => family(name) === item.family)
        : item.names
    for (const name of names) {
      tokens.add(name)
      read.add(name)
    }
  }
  for (const component of registry.components) {
    if (component.tokens.some((token) => read.has(token))) members.add(component.name)
  }
  const ordered = registry.components
    .map((component) => component.name)
    .filter((name) => members.has(name))

  // Blocks that draw a reached member, at any depth through the blocks they place.
  const drawn = new Set(
    Object.values(project.blocks)
      .filter(
        (block: Block) => isElementValue(block.root) && drawing(block.root, members).length > 0,
      )
      .map((block) => block.id),
  )
  let grew = true
  while (grew) {
    grew = false
    for (const block of Object.values(project.blocks)) {
      if (!drawn.has(block.id) && placedBlocks(block.root).some((id) => drawn.has(id))) {
        drawn.add(block.id)
        grew = true
      }
    }
  }

  const worn = wearing(project, system)
  const screens: ScreenImpact[] = []
  for (const id of worn) {
    const screen = project.screens[id] as Screen
    const elements = drawing(screen.root, members)
    const placements = places(screen.root)
      .filter((place) => isPlacement(place.node) && drawn.has(place.node.$block))
      .map((place) => place.node.id as string)
    if (elements.length + placements.length > 0) {
      screens.push({ screen: id, name: screen.name, elements, placements })
    }
  }
  return {
    system,
    tokens: [...tokens].sort(),
    members: ordered,
    wearing: worn,
    screens,
    blocks: project.manifest.blocks.filter((id) => drawn.has(id)),
    frames: project.canvas.frames
      .filter((frame) => frame.theme?.system === system && !worn.includes(frame.screen))
      .map((frame) => frame.id),
  }
}
