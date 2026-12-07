import { render } from '@testing-library/react'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { emojiPickerLaw } from '@polymorph/conformance/emoji-picker'
import { createAgentBridge } from '@polymorph/engine/agent'
import { installTestTheme } from '@polymorph/engine/testing'
import { EmojiPicker, type EmojiPickerProps } from './EmojiPicker'

/**
 * EmojiPicker (`design/components/emoji-picker.md`). What a press and a key do, the tabs and
 * the grid's rows are `@polymorph/conformance/emoji-picker`, which every web shell's
 * EmojiPicker test calls. This file adds what only the React member shows: its closed surface,
 * the agent's handle, and how the built-in table draws in a browser.
 */

beforeAll(installTestTheme)

emojiPickerLaw({
  shell: 'React',
  async mount(props) {
    render(<EmojiPicker {...props} />)
  },
})

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<EmojiPickerProps>(true)
  })
})

/**
 * Every emoji of the built-in table draws as one picture in the theme's type: a sequence the
 * font does not join draws as two or more pictures side by side, wider than one cell's emoji.
 * The widths are read from the text's own box, so the reading is the browser's shaping.
 */
describe('the built-in table', () => {
  it('draws each emoji as one picture no wider than an emoji', async () => {
    render(<EmojiPicker label="Choose an emoji" />)
    const tabs = () => [...document.querySelectorAll<HTMLElement>('[role="tab"]')]
    const wide: string[] = []
    let drawn = 0
    for (const tab of tabs()) {
      await userEvent.click(tab)
      await vi.waitFor(() => expect(tab.getAttribute('aria-selected')).toBe('true'))
      for (const button of document.querySelectorAll<HTMLElement>(
        '[data-emoji-picker-part="emoji"]',
      )) {
        const range = document.createRange()
        range.selectNodeContents(button)
        const width = range.getBoundingClientRect().width
        const size = Number.parseFloat(getComputedStyle(button).fontSize)
        drawn += 1
        if (width > size * 1.4 || width < size * 0.5) wide.push(`${button.textContent} ${width}`)
      }
    }
    expect(drawn).toBe(1368)
    expect(wide).toEqual([])
  })
})

/**
 * An agent reads the category shown and chooses an emoji as a press does, as the spec's
 * `agent` fence declares (`design/components/emoji-picker.md`, Agent), and is refused one the
 * picker does not offer.
 */
describe('an agent', () => {
  it('reads the category shown, and chooses an emoji the picker offers', async () => {
    const bridge = createAgentBridge()
    try {
      const onSelect = vi.fn()
      render(<EmojiPicker label="Choose an emoji" onSelect={onSelect} />)
      const [picker] = bridge.snapshot().members
      expect(picker).toMatchObject({
        member: 'EmojiPicker',
        name: 'Choose an emoji',
        state: { category: 'Smileys and emotion' },
      })
      // An emoji of another category than the one shown is still one the picker offers.
      const { results } = await bridge.act([
        { id: picker?.id, action: 'choose', value: '🍕' },
        { id: picker?.id, action: 'choose', value: '❤️' },
      ])
      expect(results).toMatchObject([{ ok: true }, { ok: true }])
      expect(onSelect.mock.calls).toEqual([['🍕'], ['❤️']])
    } finally {
      bridge.dispose()
    }
  })

  it('refuses an emoji the picker does not offer: a skin tone, a flag, one outside the caller’s groups', async () => {
    const bridge = createAgentBridge()
    try {
      const onSelect = vi.fn()
      render(
        <>
          <EmojiPicker label="Every emoji" onSelect={onSelect} />
          <EmojiPicker
            label="Quick"
            onSelect={onSelect}
            categories={[{ id: 'quick', label: 'Quick', emojis: ['👍', '🎉'] }]}
          />
        </>,
      )
      const [every, quick] = bridge.snapshot().members
      for (const [id, value] of [
        [every?.id, '👍🏽'],
        [every?.id, '🇫🇷'],
        [every?.id, 'a'],
        [quick?.id, '😀'],
      ] as const) {
        const { results } = await bridge.act([{ id, action: 'choose', value }])
        expect(results[0]).toMatchObject({
          ok: false,
          error: {
            code: 'failed',
            message: expect.stringContaining('not an emoji the picker offers'),
          },
        })
      }
      expect(onSelect).not.toHaveBeenCalled()
    } finally {
      bridge.dispose()
    }
  })
})
