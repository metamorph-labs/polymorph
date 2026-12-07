'use client'

import { type ComponentStates } from '@polymorph/react'
import { EmojiPicker, type EmojiCategory, type EmojiPickerMessages } from './EmojiPicker'

/**
 * States fixture, from `design/components/emoji-picker.md`'s States table.
 *
 * A right-to-left page is not an entry, because the direction is the document's and no prop
 * sets it. The direction law renders every entry in a right-to-left document, and the
 * picker's test checks the rows and the arrows there.
 */

/** A product's short list: one group, so no row of categories. */
const QUICK: EmojiCategory[] = [
  {
    id: 'quick',
    label: 'Quick reactions',
    emojis: ['👍', '❤️', '😂', '🎉', '😮', '😢', '🙏', '👀'],
  },
]

/** A product's own groups. */
const GROUPS: EmojiCategory[] = [
  { id: 'status', label: 'Status', emojis: ['✅', '🚧', '⏳', '❌', '🔥', '🚀'] },
  {
    id: 'feelings',
    label: 'Feelings',
    emojis: ['👍', '👎', '❤️', '😂', '😮', '😢', '🙏', '👀', '💯'],
  },
]

/** German words. */
const GERMAN: EmojiPickerMessages = {
  categories: 'Emoji-Kategorien',
  smileys: 'Smileys und Emotionen',
  people: 'Menschen und Körper',
  animals: 'Tiere und Natur',
  food: 'Essen und Trinken',
  travel: 'Reisen und Orte',
  activities: 'Aktivitäten',
  objects: 'Objekte',
  symbols: 'Symbole und Flaggen',
}

const noop = () => {}

export const states: ComponentStates = {
  component: 'EmojiPicker',

  entries: [
    {
      name: 'every emoji — the built-in table in eight categories',
      render: () => <EmojiPicker label="Choose an emoji" onSelect={noop} />,
      expect: { role: 'group' },
    },
    {
      name: "a product's short list — one group, no categories",
      render: () => <EmojiPicker label="Choose a reaction" categories={QUICK} onSelect={noop} />,
    },
    {
      name: "a product's own groups",
      render: () => <EmojiPicker label="Choose a status" categories={GROUPS} onSelect={noop} />,
    },
    {
      name: 'messages — the words in German',
      render: () => <EmojiPicker label="Emoji auswählen" messages={GERMAN} onSelect={noop} />,
    },
    {
      name: 'empty — no emoji to offer',
      render: () => <EmojiPicker label="Choose an emoji" categories={[]} onSelect={noop} />,
      rendersNothing: true,
    },
  ],

  requiredSelectors: [':hover', ':focus-visible', ':active', "[aria-selected='true']"],
}
