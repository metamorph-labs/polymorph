import { render, screen } from '@testing-library/react'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { TAB_PASSES_BUTTONS } from '@polymorph/conformance/engines'
import { reactionsLaw } from '@polymorph/conformance/reactions'
import { createAgentBridge } from '@polymorph/engine/agent'
import { agentRegistrations, installTestTheme } from '@polymorph/engine/testing'
import { Reactions, type ReactionsProps } from './Reactions'

/**
 * Reactions (`design/components/reactions.md`). The sentences, a press, a choice in the picker
 * and the pressed drawing are `@polymorph/conformance/reactions`, which every web shell's
 * Reactions test calls. This file adds what only the React member shows: its closed surface,
 * the tip that lists who reacted, and the agent's handle.
 */

beforeAll(installTestTheme)

reactionsLaw({
  shell: 'React',
  async mount(props) {
    render(<Reactions {...props} />)
  },
})

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<ReactionsProps>(true)
  })
})

describe('who reacted', () => {
  it.skipIf(TAB_PASSES_BUTTONS)('lists the names in a tip on a pill that has focus', async () => {
    render(
      <Reactions
        label="Reactions"
        reactions={[{ emoji: '👍', count: 5, reacted: true, names: ['You', 'Ana', 'Ben'] }]}
        onToggle={() => undefined}
      />,
    )
    const pill = screen.getByRole('button', { name: '5 people reacted with 👍, including you' })
    await userEvent.keyboard('{Tab}')
    await vi.waitFor(() => expect(document.activeElement).toBe(pill))
    const tip = await vi.waitFor(() => screen.getByRole('tooltip'))
    expect(tip.textContent).toBe('You, Ana, Ben, and 2 others')
  })

  it('gives a disabled pill no tip, since it takes no focus', () => {
    render(
      <Reactions
        label="Reactions"
        reactions={[{ emoji: '👍', count: 2, names: ['Ana', 'Ben'] }]}
        onToggle={() => undefined}
        disabled
      />,
    )
    const pill = screen.getByRole('button', { name: '2 people reacted with 👍' })
    expect(pill.hasAttribute('data-state')).toBe(false)
  })
})

/**
 * An agent reads the reactions and toggles one as a press or a choice does, as the spec's
 * `agent` fence declares (`design/components/reactions.md`, Agent), and is refused a toggle no
 * press makes.
 */
describe('an agent', () => {
  it('sees one Reactions and none of the members it draws', () => {
    render(
      <Reactions
        label="Reactions"
        reactions={[{ emoji: '👍', count: 1 }]}
        onToggle={() => undefined}
      />,
    )
    const registration = agentRegistrations().find((entry) => entry.member === 'Reactions')
    const add = screen.getByRole('button', { name: 'Add reaction' })
    expect(registration?.withholds?.some((held) => held?.contains(add))).toBe(true)
    const bridge = createAgentBridge()
    try {
      expect(bridge.snapshot().members.map((member) => [member.member, member.name])).toEqual([
        ['Reactions', 'Reactions'],
      ])
    } finally {
      bridge.dispose()
    }
  })

  it('reads the reactions and toggles a pill’s emoji or a new one', async () => {
    const bridge = createAgentBridge()
    try {
      const onToggle = vi.fn()
      render(
        <Reactions
          label="Reactions"
          reactions={[
            { emoji: '👍', count: 3, reacted: true },
            { emoji: '🎉', count: 0 },
          ]}
          onToggle={onToggle}
        />,
      )
      const [row] = bridge.snapshot().members
      expect(row).toMatchObject({
        member: 'Reactions',
        state: { reactions: [{ emoji: '👍', count: 3, reacted: true }], disabled: false },
      })
      const { results } = await bridge.act([
        { id: row?.id, action: 'toggle', value: '👍' },
        { id: row?.id, action: 'toggle', value: '🚀' },
      ])
      expect(results).toMatchObject([{ ok: true }, { ok: true }])
      expect(onToggle.mock.calls).toEqual([['👍'], ['🚀']])
    } finally {
      bridge.dispose()
    }
  })

  it('refuses a shown row, and an emoji the picker does not offer', async () => {
    const bridge = createAgentBridge()
    try {
      const onToggle = vi.fn()
      render(
        <>
          <Reactions label="Shown" reactions={[{ emoji: '👍', count: 3 }]} />
          <Reactions label="Pressable" reactions={[]} onToggle={onToggle} />
        </>,
      )
      const [shown, pressable] = bridge.snapshot().members
      for (const [id, value, words] of [
        [shown?.id, '👍', 'take no press'],
        [pressable?.id, '👍🏽', 'not an emoji the picker offers'],
        [pressable?.id, 'yes', 'not an emoji the picker offers'],
      ] as const) {
        const { results } = await bridge.act([{ id, action: 'toggle', value }])
        expect(results[0]).toMatchObject({
          ok: false,
          error: { code: 'failed', message: expect.stringContaining(words) },
        })
      }
      expect(onToggle).not.toHaveBeenCalled()
    } finally {
      bridge.dispose()
    }
  })
})
