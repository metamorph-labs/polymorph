/**
 * Reactions' model (`design/components/reactions.md`): the pills a row draws,
 * the sentence each is named by, and what a choice in its picker and an
 * agent's toggle report. Every framework's Reactions calls these functions, so
 * each one names, counts and adds the same way.
 */

import { EMOJI_PICKER_WORDS, offersEmoji, type EmojiPickerWords } from './emoji'

/** One reaction under a message: an emoji, how many reacted with it, and whether the person did. */
export interface Reaction {
  emoji: string
  count: number
  /** The person reading the row reacted with this emoji. */
  reacted?: boolean
  /** The names of who reacted, for the tip a pill shows; the app writes "You" for the person. */
  names?: readonly string[]
}

/**
 * The words Reactions writes, with the words of the picker it opens. The
 * member's `messages` prop has this shape.
 */
export interface ReactionsWords extends EmojiPickerWords {
  /** A pill's name, a sentence: "3 people reacted with 👍, including you". */
  reaction: (emoji: string, count: number, reacted: boolean) => string
  /** A pill's tip, from the names the app gives and the whole count: "Ana, Ben and 3 others". */
  names: (names: readonly string[], count: number) => string
  /** The add button's name, and the name of the picker it opens. */
  add: string
}

const REACTIONS_WORDS: ReactionsWords = {
  ...EMOJI_PICKER_WORDS,
  reaction: (emoji, count, reacted) => {
    if (reacted && count === 1) return `You reacted with ${emoji}`
    const people = count === 1 ? '1 person' : `${count} people`
    return `${people} reacted with ${emoji}${reacted ? ', including you' : ''}`
  },
  names: (names, count) => {
    const others = count - names.length
    const all = others > 0 ? [...names, others === 1 ? '1 other' : `${others} others`] : names
    return new Intl.ListFormat('en', { type: 'conjunction' }).format(all)
  },
  add: 'Add reaction',
}

/** A reaction as a renderer draws it. */
export interface ReactionPill {
  emoji: string
  count: number
  reacted: boolean
  /** The pill's accessible name. */
  name: string
  /** The tip of who reacted, or `undefined` when the app gave no names. */
  tip: string | undefined
}

/**
 * The pills a row draws, in the order the app gives them, with their names. A
 * reaction whose count is not above zero is not drawn, and only the first of
 * two reactions with one emoji is.
 */
export function reactionPills(
  reactions: readonly Reaction[],
  messages?: ReactionsWords,
): ReactionPill[] {
  const words = messages ?? REACTIONS_WORDS
  const seen = new Set<string>()
  const pills: ReactionPill[] = []
  for (const reaction of reactions) {
    if (!(reaction.count > 0) || seen.has(reaction.emoji)) continue
    seen.add(reaction.emoji)
    const reacted = reaction.reacted === true
    pills.push({
      emoji: reaction.emoji,
      count: reaction.count,
      reacted,
      name: words.reaction(reaction.emoji, reaction.count, reacted),
      tip:
        reaction.names === undefined || reaction.names.length === 0
          ? undefined
          : words.names(reaction.names, reaction.count),
    })
  }
  return pills
}

/** Reactions' words: the app's, or the English defaults. */
export function reactionsWords(messages?: ReactionsWords): ReactionsWords {
  return messages ?? REACTIONS_WORDS
}

/**
 * Whether an emoji chosen in the add button's picker is reported: only one the
 * person has not reacted with, so a choice in the picker adds and never takes
 * a reaction away.
 */
export function reactionAdds(reactions: readonly Reaction[], emoji: string): boolean {
  return !reactions.some(
    (reaction) => reaction.emoji === emoji && reaction.reacted === true && reaction.count > 0,
  )
}

/**
 * Refuses an agent's toggle that a person could not make: any toggle on a row
 * that takes no press, and an emoji the row does not show and the picker does
 * not offer. An emoji the row shows toggles as its pill's press does, and any
 * other emoji the picker offers is added, as a choice in the picker adds it.
 */
export function checkAgentReaction(
  reactions: readonly Reaction[],
  emoji: string,
  interactive: boolean,
): void {
  if (!interactive) throw new Error('The reactions are shown and take no press.')
  if (reactionPills(reactions).some((pill) => pill.emoji === emoji)) return
  if (!offersEmoji(undefined, emoji)) {
    throw new Error(`"${emoji}" is not an emoji the picker offers.`)
  }
}
