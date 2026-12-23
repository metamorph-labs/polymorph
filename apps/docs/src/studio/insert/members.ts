import type { Registry, RegistryComponent } from '@polymorph/registry'
import { searchRegistry } from '@polymorph/registry/search'
import { placeOf, type Screen, type ScreenElement } from '@polymorph/project'

import { memberWords } from '../screen/names'

/**
 * What Insert offers: the vocabulary's members by kind, in a designer's words, the parts of the
 * members around the selection, and what a search finds. The search is the registry's own
 * (`@polymorph/registry/search`), the one the agent's `search_components` and the components page
 * use, so a member is found by its name, its purpose or another system's word for it ("modal",
 * "sidebar").
 */

/** One thing Insert offers: a member, or a part of one (`AppShell.NavItem`). */
export interface Offer {
  /** The name a screen writes: `Button`, `AppShell.NavItem`. */
  member: string
  /** What the row says: the name in words. */
  title: string
  /** What it is for, in one line. */
  description: string
}

/** The kinds of member, in the order Insert lists them, each with its name in words. */
export const KINDS: readonly { tier: string; title: string }[] = [
  { tier: 'archetypes', title: 'Pages' },
  { tier: 'layout', title: 'Layout' },
  { tier: 'structure', title: 'Content' },
  { tier: 'controls', title: 'Controls' },
  { tier: 'overlays', title: 'Overlays and menus' },
  { tier: 'charts', title: 'Charts' },
  { tier: 'ai', title: 'AI' },
  { tier: 'icon', title: 'Icons' },
]

/** A purpose's first sentence, as a row's description. */
export function firstSentence(purpose: string): string {
  const end = purpose.search(/[.:;](\s|$)/)
  const sentence = end === -1 ? purpose : purpose.slice(0, end)
  return sentence.trim().replace(/\s+/g, ' ')
}

const offerOf = (component: RegistryComponent): Offer => ({
  member: component.name,
  title: memberWords(component.name),
  description: firstSentence(component.purpose),
})

/** Every member of a kind, by name. */
export function membersOf(registry: Registry, tier: string): Offer[] {
  return registry.components
    .filter((component) => component.tier === tier)
    .map(offerOf)
    .sort((a, b) => a.title.localeCompare(b.title))
}

/** The members a search finds, best first. */
export function found(registry: Registry, query: string, limit = 30): Offer[] {
  const trimmed = query.trim()
  if (trimmed === '') return []
  const hits = searchRegistry(registry, { query: trimmed, limit })
  const parts = partsFound(registry, trimmed)
  // A part named in full, as the layers name it (`SettingsRow.Group`), comes first.
  const named = (offer: Offer) => offer.member.toLowerCase() === trimmed.toLowerCase()
  return [
    ...parts.filter(named),
    ...hits.flatMap((hit) => {
      const component = registry.components.find((each) => each.name === hit.name)
      return component === undefined ? [] : [offerOf(component)]
    }),
    ...parts.filter((offer) => !named(offer)),
  ]
}

/** The parts whose name, or whose name with its member's, holds the query. */
function partsFound(registry: Registry, query: string): Offer[] {
  const term = query.toLowerCase().replace(/\s+/g, '')
  return registry.components.flatMap((component) =>
    component.parts
      .filter(
        (part) =>
          part.name.toLowerCase().includes(term) ||
          `${component.name}.${part.name}`.toLowerCase().includes(term),
      )
      .map((part) => partOffer(component.name, part.name)),
  )
}

const partOffer = (owner: string, part: string): Offer => ({
  member: `${owner}.${part}`,
  title: memberWords(part),
  description: `Goes inside ${memberWords(owner)}.`,
})

/**
 * The parts of the members around the selection, nearest first: the selected element's own
 * member, then each element that holds it. A part goes inside its member, so these are the parts
 * a designer adds there.
 */
export function partsAround(
  registry: Registry,
  screen: Screen | null,
  selection: readonly string[],
): { owner: string; offers: Offer[] }[] {
  const id = selection.at(-1)?.split('/')[0]
  if (screen === null || id === undefined) return []
  const owners: string[] = []
  let place = placeOf(screen.root, id)
  while (place !== undefined) {
    const node = place.node
    if ('component' in node) {
      const owner = (node as ScreenElement).component.split('.')[0] as string
      if (!owners.includes(owner)) owners.push(owner)
    }
    place = place.parent === null ? undefined : placeOf(screen.root, place.parent.id)
  }
  return owners.flatMap((owner) => {
    const component = registry.components.find((each) => each.name === owner)
    if (component === undefined || component.parts.length === 0) return []
    return [{ owner, offers: component.parts.map((part) => partOffer(owner, part.name)) }]
  })
}
