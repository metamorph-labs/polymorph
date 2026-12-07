'use client'

import { type ComponentStates } from '@polymorph/react'
import { Text } from '../structure/Text'
import { CommentThread } from '../structure/CommentThread'
import { Reactions, type Reaction, type ReactionsMessages } from './Reactions'

/**
 * States fixture, from `design/components/reactions.md`'s States table.
 *
 * The open picker is not an entry, because no prop opens it: the add Button does, and the
 * Reactions test opens it and chooses in it. A right-to-left page is not an entry either; the
 * direction law renders every entry in a right-to-left document.
 */

/** Three reactions, the first the person's own. */
const MESSAGE: Reaction[] = [
  { emoji: '👍', count: 3, reacted: true },
  { emoji: '🎉', count: 1 },
  { emoji: '👀', count: 2 },
]

/** The same, with who reacted, for the pills' tips. */
const NAMED: Reaction[] = [
  { emoji: '👍', count: 3, reacted: true, names: ['You', 'Ana Ruiz', 'Ben Okafor'] },
  { emoji: '🎉', count: 7, names: ['Ana Ruiz', 'Chen Wei'] },
]

/** Many reactions, with counts of one to four digits, which wrap at a phone's width. */
const MANY: Reaction[] = [
  { emoji: '👍', count: 1204, reacted: true },
  { emoji: '❤️', count: 128 },
  { emoji: '😂', count: 42 },
  { emoji: '🎉', count: 12, reacted: true },
  { emoji: '😮', count: 9 },
  { emoji: '😢', count: 3 },
  { emoji: '🙏', count: 2 },
  { emoji: '👀', count: 1 },
  { emoji: '🚀', count: 1 },
  { emoji: '💯', count: 1 },
]

/** German words, with the picker's. */
const GERMAN: ReactionsMessages = {
  categories: 'Emoji-Kategorien',
  smileys: 'Smileys und Emotionen',
  people: 'Menschen und Körper',
  animals: 'Tiere und Natur',
  food: 'Essen und Trinken',
  travel: 'Reisen und Orte',
  activities: 'Aktivitäten',
  objects: 'Objekte',
  symbols: 'Symbole und Flaggen',
  reaction: (emoji, count, reacted) =>
    reacted
      ? `${count} ${count === 1 ? 'Person hat' : 'Personen haben'} mit ${emoji} reagiert, auch du`
      : `${count} ${count === 1 ? 'Person hat' : 'Personen haben'} mit ${emoji} reagiert`,
  names: (names, count) =>
    count > names.length
      ? `${names.join(', ')} und ${count - names.length} weitere`
      : names.join(', '),
  add: 'Reaktion hinzufügen',
}

const noop = () => {}

export const states: ComponentStates = {
  component: 'Reactions',

  entries: [
    {
      name: "a message's reactions — the first the reader's own",
      render: () => <Reactions label="Reactions" reactions={MESSAGE} onToggle={noop} />,
      expect: { role: 'group' },
    },
    {
      name: 'who reacted — names in a tip',
      render: () => <Reactions label="Reactions" reactions={NAMED} onToggle={noop} />,
    },
    {
      name: 'many — the row wraps',
      render: () => <Reactions label="Reactions" reactions={MANY} onToggle={noop} />,
    },
    {
      name: 'none yet — the add button alone',
      render: () => <Reactions label="Reactions" reactions={[]} onToggle={noop} />,
    },
    {
      name: 'read-only — shown, with no way to react',
      render: () => <Reactions label="Reactions" reactions={MESSAGE} />,
    },
    {
      name: 'disabled',
      render: () => <Reactions label="Reactions" reactions={MESSAGE} onToggle={noop} disabled />,
      expect: { 'data-disabled': '' },
    },
    {
      name: 'under a comment',
      render: () => (
        <CommentThread label="Comments">
          <CommentThread.Comment author="Ana Ruiz" time="2 hours ago">
            <Text>The release notes are ready for a last read.</Text>
            <Reactions label="Reactions" reactions={MESSAGE} onToggle={noop} />
          </CommentThread.Comment>
        </CommentThread>
      ),
    },
    {
      name: 'messages — the words in German',
      render: () => (
        <Reactions label="Reaktionen" reactions={MESSAGE} onToggle={noop} messages={GERMAN} />
      ),
    },
    {
      name: 'nothing to show — read-only and empty',
      render: () => <Reactions label="Reactions" reactions={[]} />,
      rendersNothing: true,
    },
  ],

  requiredSelectors: [':hover', ':focus-visible', ':active', ':disabled', '[data-reacted]'],
}
