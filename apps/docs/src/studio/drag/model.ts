import { idsIn, type ProjectRegistry, type Screen, type ScreenElement } from '@polymorph/project'
import { takesNodeType } from '@polymorph/spec/validate'

import { depths, placesById } from '../screen/layers'
import type { Rect } from '../screen/hit'
import type { StageModel } from './stage'
import type { Carry } from './store'

/** The props of a member, a part or an exception primitive, as the vocabulary gives them. */
export function memberProps(
  member: string,
  registry: ProjectRegistry,
): readonly { name: string; type: string }[] {
  const [owner, part] = member.split('.') as [string, string | undefined]
  const component = registry.components.find((each) => each.name === owner)
  if (part !== undefined) return component?.parts.find((each) => each.name === part)?.props ?? []
  return (
    component?.props ??
    registry.exceptions.primitives.find((each) => each.name === owner)?.props ??
    []
  )
}

/** Whether an element's member holds drawn content: its children or a prop take a node. */
export function holdsContent(element: ScreenElement, registry: ProjectRegistry): boolean {
  return memberProps(element.component, registry).some(
    (prop) => !prop.name.includes('.') && takesNodeType(prop.type),
  )
}

/** The ids inside the nodes a carry moves, the nodes included. */
export function carriedIds(screen: Screen, carry: Carry): Set<string> {
  if (carry.carried.kind !== 'move') return new Set()
  const held = placesById(screen)
  return new Set(
    carry.carried.ids.flatMap((id) => {
      const node = held.get(id)?.node
      return node === undefined ? [] : idsIn(node)
    }),
  )
}

/** What the stage reads to find where a carry goes. */
export function stageModel(
  screen: Screen,
  boxes: ReadonlyMap<string, Rect>,
  carry: Carry,
  registry: ProjectRegistry,
): StageModel {
  return {
    screen,
    places: placesById(screen),
    boxes,
    depth: depths(screen),
    readings: carry.readings,
    carried: carriedIds(screen, carry),
    holdsContent: (element) => holdsContent(element, registry),
  }
}
