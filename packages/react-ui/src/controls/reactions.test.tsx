import { render, screen } from '@testing-library/react'
import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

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
 * the tip that lists who reacted, and the agent's handle; and the recipe's solid choice, which
 * every renderer shares.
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
 * The solid choice (`reactions.md`, the reacted rows): a system that fills a chip that is on fills
 * the person's own reaction too, as it fills a ToggleGroup chip, and the pill keeps an edge the
 * others do not have. Measured on a phone, 390 by 844.
 */
describe('under a system that chooses the solid chip', () => {
  afterEach(async () => {
    await page.viewport(1280, 800)
  })

  const ROW = [
    { emoji: '👍', count: 3, reacted: true },
    { emoji: '🎉', count: 1 },
  ]

  /**
   * The flag a system's `overrides.chip.on: solid` is written as, set on an ancestor as the theme
   * sets it on the root, and a probe that draws the two roles the recipe names.
   */
  function solid(disabled = false) {
    return render(
      <div style={{ ['--pm-chip-on' as string]: 'solid' }}>
        <Reactions
          label="Reactions"
          reactions={ROW}
          onToggle={() => undefined}
          disabled={disabled}
        />
        <span
          data-testid="probe"
          style={{ color: 'var(--pm-accent-contrast)', background: 'var(--pm-accent-bg)' }}
        />
      </div>,
    )
  }

  const own = () => screen.getByRole('button', { name: '3 people reacted with 👍, including you' })
  const other = () => screen.getByRole('button', { name: '1 person reacted with 🎉' })

  it('fills the person’s own reaction with the accent and keeps an edge the others lack', async () => {
    await page.viewport(390, 844)
    solid()
    const probe = getComputedStyle(screen.getByTestId('probe'))
    const pressed = getComputedStyle(own())
    expect(pressed.backgroundColor).toBe(probe.backgroundColor)
    expect(pressed.color).toBe(probe.color)
    // The accent border is the fill's colour here, so the edge is the line inside it, drawn in
    // the fill's contrast colour.
    expect(pressed.boxShadow).toContain('inset')
    expect(pressed.boxShadow).toContain(probe.color)
    // A pill that is not the person's is drawn as under the default: no fill of the accent, no edge.
    const plain = getComputedStyle(other())
    expect(plain.backgroundColor).not.toBe(probe.backgroundColor)
    expect(plain.boxShadow).toBe('none')
    expect(plain.borderTopColor).toBe('rgba(0, 0, 0, 0)')
  })

  it('keeps the wash on a disabled reaction, whose figures fade', async () => {
    await page.viewport(390, 844)
    solid(true)
    const probe = getComputedStyle(screen.getByTestId('probe'))
    const pressed = getComputedStyle(own())
    expect(pressed.backgroundColor).not.toBe(probe.backgroundColor)
    expect(pressed.boxShadow).toBe('none')
    expect(pressed.borderTopColor).not.toBe('rgba(0, 0, 0, 0)')
  })

  it('takes the fill’s own hover step, not the wash’s', async () => {
    await page.viewport(390, 844)
    render(
      <div style={{ ['--pm-chip-on' as string]: 'solid' }}>
        <Reactions label="Reactions" reactions={ROW} onToggle={() => undefined} />
        <span data-testid="hover" style={{ background: 'var(--pm-accent-bg-hover)' }} />
      </div>,
    )
    const hover = getComputedStyle(screen.getByTestId('hover')).backgroundColor
    await userEvent.hover(own())
    // The fill changes on the state-feedback transition, so it is read once it has ended.
    await vi.waitFor(() => expect(getComputedStyle(own()).backgroundColor).toBe(hover))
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
