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
      return 'the opposite tone'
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
      return value === 'inverse' ? 'the opposite tone' : `${value} tone`
    case 'bespoke':
      return 'drawn its own way'
    case 'thirdparty':
      return 'drawn by another library'
    case 'patch': {
      let fields: unknown
      try {
        fields = JSON.parse(value)
      } catch {
        return 'its own look'
      }
      if (typeof fields !== 'object' || fields === null) return 'its own look'
      const words = Object.entries(fields).map(([field, step]) =>
        field === 'radius'
          ? (RADIUS_WORDS[String(step)] ?? `${String(step)} corners`)
          : `${SIDE_WORDS[field] ?? field} ${String(step)}`,
      )
      return words.length === 0 ? 'its own look' : listWords(words)
    }
    default:
      return place.wish
  }
}

/** What a one-off at a rung does to the element, for “Just here”. */
export function rungWords(rung: 1 | 2 | 3 | 4, member: string): string {
  switch (rung) {
    case 1:
      return `Sets this ${member}’s own setting. Nothing else changes.`
    case 2:
      return `Wraps this ${member} so it is drawn that way. Other ${member}s keep the system’s look, and the list of one-offs keeps this one.`
    case 3:
      return `Changes this ${member} only. Other ${member}s keep the system’s look, and the list of one-offs keeps this one.`
    case 4:
      return `Draws this part its own way, outside the system. Use it when nothing else fits.`
  }
}

/** Where a one-off is: on a screen, or in a block. */
export function placeWords(project: Project, place: Pick<OneOffPlace, 'screen' | 'block'>): string {
  if (place.block !== undefined) {
    return `In the block “${project.blocks[place.block]?.name ?? place.block}”`
  }
  const screen = place.screen === undefined ? undefined : project.screens[place.screen]
  return screen === undefined ? '' : `On “${screenWords(screen)}”`
}

/** What a change to a system reaches, for “Update the system” and for folding. */
export function impactWords(project: Project, impact: Impact): string {
  const system = `“${impact.system}”`
  if (impact.screens.length === 0 && impact.blocks.length === 0) {
    return `No screen in ${system} draws it yet, so nothing on your screens moves now.`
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
  return `Changes ${listWords(parts)} in ${system}.`
}
