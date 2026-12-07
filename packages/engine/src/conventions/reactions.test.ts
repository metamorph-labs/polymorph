import { describe, expect, it } from 'vitest'

import { checkAgentReaction, reactionAdds, reactionPills, reactionsWords } from './reactions'

/**
 * The model every framework's Reactions draws (`design/components/reactions.md`).
 * The members' own tests press pills and choose in the picker in a browser;
 * these pin the sentences, the pills drawn and what a choice reports.
 */

describe('reactionPills', () => {
  it('names each pill with a sentence that says the count and whether the person reacted', () => {
    const pills = reactionPills([
      { emoji: '👍', count: 3, reacted: true },
      { emoji: '🎉', count: 1 },
      { emoji: '👀', count: 2 },
      { emoji: '🚀', count: 1, reacted: true },
    ])
    expect(pills.map((pill) => pill.name)).toEqual([
      '3 people reacted with 👍, including you',
      '1 person reacted with 🎉',
      '2 people reacted with 👀',
      'You reacted with 🚀',
    ])
    expect(pills.map((pill) => pill.reacted)).toEqual([true, false, false, true])
  })

  it('draws no reaction whose count is not above zero, and one pill per emoji', () => {
    const pills = reactionPills([
      { emoji: '👍', count: 0 },
      { emoji: '🎉', count: Number.NaN },
      { emoji: '👀', count: 2 },
      { emoji: '👀', count: 5 },
    ])
    expect(pills.map((pill) => [pill.emoji, pill.count])).toEqual([['👀', 2]])
  })

  it('gives a tip of who reacted only when the app names them', () => {
    const pills = reactionPills([
      { emoji: '👍', count: 2, names: ['Ana', 'You'] },
      { emoji: '🎉', count: 5, names: ['Ana', 'Ben'] },
      { emoji: '👀', count: 2, names: ['Ana'] },
      { emoji: '🚀', count: 2, names: [] },
      { emoji: '💯', count: 2 },
    ])
    expect(pills.map((pill) => pill.tip)).toEqual([
      'Ana and You',
      'Ana, Ben, and 3 others',
      'Ana and 1 other',
      undefined,
      undefined,
    ])
  })

  it('writes the words it is given', () => {
    const words = {
      ...reactionsWords(),
      reaction: (emoji: string, count: number) => `${emoji} × ${count}`,
    }
    expect(reactionPills([{ emoji: '👍', count: 4 }], words)[0]?.name).toBe('👍 × 4')
  })
})

describe('reactionAdds', () => {
  it('reports a choice the person has not reacted with, and never takes a reaction away', () => {
    const reactions = [
      { emoji: '👍', count: 3, reacted: true },
      { emoji: '🎉', count: 1 },
    ]
    expect(reactionAdds(reactions, '👍')).toBe(false)
    expect(reactionAdds(reactions, '🎉')).toBe(true)
    expect(reactionAdds(reactions, '😀')).toBe(true)
  })
})

describe('checkAgentReaction', () => {
  const reactions = [{ emoji: '👍', count: 3, reacted: true }]

  it('takes an emoji the row shows or the picker offers', () => {
    expect(() => checkAgentReaction(reactions, '👍', true)).not.toThrow()
    expect(() => checkAgentReaction(reactions, '😀', true)).not.toThrow()
  })

  it('refuses a row that takes no press, and text the picker does not offer', () => {
    expect(() => checkAgentReaction(reactions, '👍', false)).toThrow(/take no press/)
    expect(() => checkAgentReaction(reactions, 'thumbs up', true)).toThrow(/not an emoji/)
  })
})
