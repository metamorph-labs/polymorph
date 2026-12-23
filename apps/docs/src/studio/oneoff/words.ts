import type { Impact, OneOffPlace, Project, Wish } from '@polymorph/project'

import { counted, listWords, screenWords } from '../blocks/words'

/**
 * The words the one-off question and the one-offs list say: a wish, a one-off as the project
 * records it, the rung a one-off takes, and what a system change reaches.
 */

const RADIUS_WORDS: Record<string, string> = {
  none: 'square corners',
  sm: 'small corners',
  md: 'medium corners',
  lg: 'large corners',
  pill: 'round corners',
}

const SIDE_WORDS: Record<string, string> = {
  p: 'padding',
  px: 'side padding',
  py: 'top and bottom padding',
  gap: 'space between',
}

/** A wish as a designer says it: “large corners”, “padding 6”, “compact density”. */
export function wishWords(wish: Wish): string {
  switch (wish.kind) {
    case 'radius':
      return RADIUS_WORDS[wish.step] ?? `${wish.step} corners`
    case 'space':
      return `${SIDE_WORDS[wish.side] ?? wish.side} ${wish.step}`
    case 'density':
      return `${wish.value} density`
    case 'tone':
      return 'inverted colours'
  }
}

/** The same with its first letter a capital, for a title. */
export const capitalised = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** What a one-off does, from the text the project records for it (`OneOffPlace.wish`). */
export function oneOffWords(place: Pick<OneOffPlace, 'wish' | 'component'>): string {
  const [kind, ...rest] = place.wish.split(' ')
  const value = rest.join(' ')
  switch (kind) {
    case 'density':
      return `${value} density`
    case 'tone':
      return value === 'inverse' ? 'inverted colours' : `${value} tone`
    case 'bespoke':
      return 'custom'
    case 'thirdparty':
      return 'from another library'
    case 'patch': {
      let fields: unknown
      try {
        fields = JSON.parse(value)
      } catch {
        return 'custom look'
      }
      if (typeof fields !== 'object' || fields === null) return 'custom look'
      const words = Object.entries(fields).map(([field, step]) =>
        field === 'radius'
          ? (RADIUS_WORDS[String(step)] ?? `${String(step)} corners`)
          : `${SIDE_WORDS[field] ?? field} ${String(step)}`,
      )
      return words.length === 0 ? 'custom look' : listWords(words)
    }
    default:
      return place.wish
  }
}

/** What a one-off at a rung does to the element, for “Just here”. */
export function rungWords(rung: 1 | 2 | 3 | 4, member: string): string {
  switch (rung) {
    case 1:
      return 'Nothing else changes.'
    case 2:
      return `Other ${member.toLowerCase()}s stay the same.`
    case 3:
      return `Other ${member.toLowerCase()}s stay the same.`
    case 4:
      return 'Drawn outside your system. A last resort.'
  }
}

/** Where a one-off is: on a screen, or in a block. */
export function placeWords(project: Project, place: Pick<OneOffPlace, 'screen' | 'block'>): string {
  if (place.block !== undefined) {
    return `Block “${project.blocks[place.block]?.name ?? place.block}”`
  }
  const screen = place.screen === undefined ? undefined : project.screens[place.screen]
  return screen === undefined ? '' : `${screenWords(screen)}`
}

/** What a change to a system reaches, for “Update the system” and for folding. */
export function impactWords(project: Project, impact: Impact): string {
  if (impact.screens.length === 0 && impact.blocks.length === 0) {
    return 'Not used on any screen yet.'
  }
  const parts: string[] = []
  if (impact.screens.length > 0) {
    const names = impact.screens.map((screen) => `“${screenWords(screen)}”`)
    parts.push(
      impact.screens.length <= 3
        ? `${counted(impact.screens.length, 'screen')} (${listWords(names)})`
        : counted(impact.screens.length, 'screen'),
    )
  }
  if (impact.blocks.length > 0) {
    const names = impact.blocks.map((id) => `“${project.blocks[id]?.name ?? id}”`)
    parts.push(`${impact.blocks.length === 1 ? 'the block' : 'the blocks'} ${listWords(names)}`)
  }
  return `Changes ${listWords(parts)}.`
}
