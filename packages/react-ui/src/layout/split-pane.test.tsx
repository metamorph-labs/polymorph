import { render, screen } from '@testing-library/react'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { createAgentBridge } from '@polymorph/engine/agent'
import { installTestTheme } from '@polymorph/engine/testing'
import { Button } from '../controls/Button'
import { FormField } from '../controls/FormField'
import { Input } from '../controls/Input'
import { reachCuts, shadowCuts, shadowReach, tokenLength } from '../controls/token-probe'
import { SplitPane, type SplitPaneOrientation, type SplitPaneProps } from './SplitPane'
import { Stack } from './Stack'
import { states } from './split-pane.states'

/**
 * SplitPane in a real browser, where a ratio becomes a number of pixels.
 *
 * Three claims. The separator is a real WAI window-splitter: named, valued,
 * fully keyboard-operable, and accurate about its clamp. The
 * `aria-valuemin`/`-max` it publishes are the px floors measured over its
 * actual box, not a fixed 0/100. The floors apply twice: the paint through
 * `minmax()`, and the interaction through the same numbers. The orientation
 * words are inverted on purpose: side-by-side panes have a vertical divider
 * line, and this test pins the inversion so nobody mistakes it for a bug.
 */

beforeAll(installTestTheme)

const divider = () => screen.getByRole('separator')

/** A box the grid can be measured against: 400px of usable rail plus the seam. */
function mount(node: React.ReactElement, size = 400) {
  const { container } = render(
    <div style={{ inlineSize: `${size}px`, blockSize: `${size}px` }}>{node}</div>,
  )
  return container.firstElementChild?.firstElementChild as HTMLElement
}

const panes = () => (
  <SplitPane label="Resize navigator" start={<p>navigator</p>} end={<p>canvas</p>} />
)

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<SplitPaneProps>(true)
  })
})

describe('the separator', () => {
  it('is named, valued, and controls the start pane', () => {
    mount(panes())
    const handle = screen.getByRole('separator', { name: 'Resize navigator' })
    expect(handle.getAttribute('aria-valuenow')).toBe('50')
    const startPane = document.getElementById(handle.getAttribute('aria-controls') ?? '')
    expect(startPane?.textContent).toBe('navigator')
  })

  it('reports the divider line’s axis, not the panes’, as the spec requires', () => {
    mount(panes())
    expect(divider().getAttribute('aria-orientation')).toBe('vertical')
  })

  it('inverts the other way when the panes stack', () => {
    mount(
      <SplitPane
        label="Resize response"
        orientation="vertical"
        start={<p>request</p>}
        end={<p>response</p>}
      />,
    )
    expect(divider().getAttribute('aria-orientation')).toBe('horizontal')
    expect(divider().parentElement?.getAttribute('data-orientation')).toBe('vertical')
  })

  it('publishes the measured clamp, not a fixed 0/100', async () => {
    mount(
      <SplitPane
        label="Resize navigator"
        startMin={100}
        endMin={100}
        start={<p>navigator</p>}
        end={<p>canvas</p>}
      />,
    )
    // 400px box minus the seam leaves the usable rail; 100px each side of it.
    await vi.waitFor(() => {
      const min = Number(divider().getAttribute('aria-valuemin'))
      const max = Number(divider().getAttribute('aria-valuemax'))
      expect(min).toBeGreaterThan(20)
      expect(min).toBeLessThan(30)
      expect(max).toBe(100 - min)
    })
  })
})

describe('the keyboard contract', () => {
  it('steps along the split axis and commits every step as a release', async () => {
    const onRatioChange = vi.fn()
    const onCommit = vi.fn()
    mount(
      <SplitPane
        label="Resize navigator"
        onRatioChange={onRatioChange}
        onCommit={onCommit}
        start={<p>navigator</p>}
        end={<p>canvas</p>}
      />,
    )
    divider().focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(divider().getAttribute('aria-valuenow')).toBe('52')
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(divider().getAttribute('aria-valuenow')).toBe('48')
    expect(onRatioChange).toHaveBeenCalledTimes(3)
    expect(onCommit).toHaveBeenCalledTimes(3)
    expect(onCommit).toHaveBeenLastCalledWith(0.48)
  })

  it('ignores the cross-axis arrows, so scrolling past never moves the layout', async () => {
    mount(panes())
    divider().focus()
    await userEvent.keyboard('{ArrowDown}{ArrowUp}')
    expect(divider().getAttribute('aria-valuenow')).toBe('50')
  })

  it('pages by ten and moves Home/End to the clamp’s ends', async () => {
    mount(
      <SplitPane
        label="Resize navigator"
        startMin={100}
        endMin={100}
        start={<p>navigator</p>}
        end={<p>canvas</p>}
      />,
    )
    // Let the ResizeObserver publish the measured clamp first.
    await vi.waitFor(() => {
      expect(Number(divider().getAttribute('aria-valuemin'))).toBeGreaterThan(0)
    })
    divider().focus()
    await userEvent.keyboard('{PageDown}')
    expect(divider().getAttribute('aria-valuenow')).toBe('40')
    await userEvent.keyboard('{Home}')
    expect(divider().getAttribute('aria-valuenow')).toBe(divider().getAttribute('aria-valuemin'))
    await userEvent.keyboard('{End}')
    expect(divider().getAttribute('aria-valuenow')).toBe(divider().getAttribute('aria-valuemax'))
  })

  it('steps the block axis when stacked', async () => {
    mount(
      <SplitPane
        label="Resize response"
        orientation="vertical"
        start={<p>request</p>}
        end={<p>response</p>}
      />,
    )
    divider().focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(divider().getAttribute('aria-valuenow')).toBe('52')
    await userEvent.keyboard('{ArrowLeft}')
    expect(divider().getAttribute('aria-valuenow')).toBe('52')
  })
})

describe('pointer dragging', () => {
  it('follows a drag, shows the held state, and commits on release', async () => {
    const onCommit = vi.fn()
    const root = mount(
      <SplitPane
        label="Resize navigator"
        onCommit={onCommit}
        start={<p>navigator</p>}
        end={<p>canvas</p>}
      />,
    )

    const handle = divider()
    const rect = root.getBoundingClientRect()
    const from = handle.getBoundingClientRect()
    const grabX = from.left + from.width / 2
    const grabY = from.top + from.height / 2

    // Real pointer events, not a synthesised sequence, because capture and
    // release are part of what is tested.
    handle.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 1,
        clientX: grabX,
        clientY: grabY,
      }),
    )
    // The press, the move and the release all go through React's flush, so
    // each is awaited rather than read synchronously.
    await vi.waitFor(() => expect(handle.getAttribute('data-state')).toBe('dragging'))

    const targetX = rect.left + rect.width * 0.75
    handle.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerId: 1,
        clientX: targetX,
        clientY: grabY,
      }),
    )
    await vi.waitFor(() => {
      const now = Number(handle.getAttribute('aria-valuenow'))
      expect(now).toBeGreaterThan(70)
      expect(now).toBeLessThan(80)
    })
    const dragged = Number(handle.getAttribute('aria-valuenow'))

    handle.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        pointerId: 1,
        clientX: targetX,
        clientY: grabY,
      }),
    )
    await vi.waitFor(() => expect(handle.getAttribute('data-state')).toBeNull())
    expect(onCommit).toHaveBeenCalledTimes(1)
    // `aria-valuenow` is the ratio rounded to a percent; the commit is exact.
    expect(onCommit.mock.calls[0]?.[0]).toBeCloseTo(dragged / 100, 1)
  })

  it('ignores pointer movement without a press', () => {
    mount(panes())
    divider().dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 10, clientY: 10 }),
    )
    expect(divider().getAttribute('aria-valuenow')).toBe('50')
  })
})

describe('the floors', () => {
  it('clamps what it reports to the same numbers minmax paints', async () => {
    mount(
      <SplitPane
        label="Resize navigator"
        startMin={100}
        endMin={100}
        start={<p>navigator</p>}
        end={<p>canvas</p>}
      />,
    )
    await vi.waitFor(() => {
      expect(Number(divider().getAttribute('aria-valuemin'))).toBeGreaterThan(0)
    })
    divider().focus()
    // Four page steps of 10 from 50 would reach 10, past the floor of about 25 that
    // 100px of a 400px box sets. The clamp holds.
    await userEvent.keyboard('{PageDown}{PageDown}{PageDown}{PageDown}')
    expect(divider().getAttribute('aria-valuenow')).toBe(divider().getAttribute('aria-valuemin'))
  })

  it('keeps a controlled ratio, but reports the clamped value', async () => {
    mount(
      <SplitPane
        label="Resize navigator"
        ratio={0.95}
        endMin={100}
        start={<p>navigator</p>}
        end={<p>canvas</p>}
      />,
    )
    await vi.waitFor(() => {
      const now = Number(divider().getAttribute('aria-valuenow'))
      expect(now).toBeLessThan(95)
      expect(now).toBe(Number(divider().getAttribute('aria-valuemax')))
    })
  })
})

describe('an agent', () => {
  it('reads the position the separator reports, and sets it as a drag does and commits', async () => {
    const onRatioChange = vi.fn()
    const onCommit = vi.fn()
    const bridge = createAgentBridge()
    try {
      mount(
        <SplitPane
          label="Resize navigator"
          onRatioChange={onRatioChange}
          onCommit={onCommit}
          start={<p>navigator</p>}
          end={<p>canvas</p>}
        />,
      )
      const [split] = bridge.snapshot().members
      expect(split).toMatchObject({
        member: 'SplitPane',
        name: 'Resize navigator',
        state: { position: 50 },
        actions: [{ name: 'set', argument: 'number' }],
      })
      const { results } = await bridge.act([{ id: split?.id ?? '', action: 'set', value: 30 }])
      expect(results[0]).toMatchObject({
        ok: true,
        changed: { position: { from: 50, to: 30 } },
      })
      expect(divider().getAttribute('aria-valuenow')).toBe('30')
      expect(onRatioChange).toHaveBeenCalledExactlyOnceWith(0.3)
      expect(onCommit).toHaveBeenCalledExactlyOnceWith(0.3)
    } finally {
      bridge.dispose()
    }
  })

  it('stops at the bounds the floors give, as the keyboard does', async () => {
    const bridge = createAgentBridge()
    try {
      mount(
        <SplitPane
          label="Resize navigator"
          startMin={100}
          endMin={100}
          start={<p>navigator</p>}
          end={<p>canvas</p>}
        />,
      )
      await vi.waitFor(() => {
        expect(Number(divider().getAttribute('aria-valuemin'))).toBeGreaterThan(0)
      })
      const id = bridge.snapshot().members[0]?.id ?? ''
      await bridge.act([{ id, action: 'set', value: 0 }])
      expect(bridge.snapshot().members[0]?.state['position']).toBe(
        Number(divider().getAttribute('aria-valuemin')),
      )
      await bridge.act([{ id, action: 'set', value: 100 }])
      expect(bridge.snapshot().members[0]?.state['position']).toBe(
        Number(divider().getAttribute('aria-valuemax')),
      )
    } finally {
      bridge.dispose()
    }
  })

  it('stays where a controlled caller holds it, and still reports the set', async () => {
    const onRatioChange = vi.fn()
    const bridge = createAgentBridge()
    try {
      mount(
        <SplitPane
          label="Resize navigator"
          ratio={0.66}
          onRatioChange={onRatioChange}
          start={<p>navigator</p>}
          end={<p>canvas</p>}
        />,
      )
      const id = bridge.snapshot().members[0]?.id ?? ''
      const { results } = await bridge.act([{ id, action: 'set', value: 40 }])
      expect(results[0]).toMatchObject({ ok: true, changed: {} })
      expect(onRatioChange).toHaveBeenCalledExactlyOnceWith(0.4)
      expect(divider().getAttribute('aria-valuenow')).toBe('66')
    } finally {
      bridge.dispose()
    }
  })
})

/**
 * A stacked split divides the height its container gives it. With none, it has only its
 * content's, and the ratio leaves each pane half of what it holds. The fixture gives the
 * stacked entry a box with a height, so the gallery shows both panes whole.
 */
describe('the stacked fixture entry', () => {
  it('gives the split a height, so neither pane cuts what it holds', () => {
    const entry = states.entries.find((candidate) => candidate.name.startsWith('stacked'))
    const { container } = render(<>{entry?.render()}</>)
    const split = container.querySelector('[data-orientation="vertical"]') as HTMLElement
    const [start, , end] = [...split.children] as HTMLElement[]
    for (const pane of [start, end]) {
      expect(pane?.clientHeight).toBeGreaterThan(0)
      expect(pane?.scrollHeight).toBe(pane?.clientHeight)
    }
  })
})

/**
 * Room at the seam. A pane clips what it holds at its padding edge: a field's or a Button's seat
 * shadow, and a control's focus mark, a 2px line drawn a `space-1` gap outside it. At the seam the
 * pane takes that room from the divider's column. The outer sides are the edges of the region the
 * split fills, and have none.
 */
describe('room at the seam', () => {
  const form = (
    <Stack gap={3}>
      <Input aria-label="Name" defaultValue="Orbit" />
      <FormField label="Owner">
        <Input defaultValue="Platform" />
      </FormField>
      <Button variant="solid" tone="accent" label="Save" />
    </Stack>
  )

  /** The cuts on one side of each control in a pane, of the seat and of a focus mark. */
  function cutsAt(pane: HTMLElement, side: 'left' | 'right' | 'top'): string[] {
    const mark = Number.parseFloat(tokenLength('--pm-space-1')) + 2
    const controls = [
      ...pane.querySelectorAll<HTMLElement>('[data-member="input"], [data-member="button"]'),
    ]
    expect(controls).toHaveLength(3)
    return controls.flatMap((control) => {
      expect(shadowReach(control).bottom, 'the control draws no seat').toBeGreaterThan(0)
      return [...shadowCuts(control), ...reachCuts(control, mark)].filter((cut) =>
        cut.startsWith(`${side},`),
      )
    })
  }

  for (const orientation of ['horizontal', 'vertical'] as const) {
    it(`cuts neither a seat nor a focus mark at the seam, ${orientation}, and moves nothing`, () => {
      // Inside a padded host, so the window's edge is not a pane's.
      const { container } = render(
        <div style={{ padding: 40 }}>
          <div style={{ inlineSize: '480px', blockSize: '480px' }}>
            <SplitPane label="Resize" orientation={orientation} start={form} end={form} />
          </div>
        </div>,
      )
      const split = container.querySelector('[data-orientation]') as HTMLElement
      const [start, seam, end] = [...split.children] as [HTMLElement, HTMLElement, HTMLElement]
      const line = seam.getBoundingClientRect()
      const first = (pane: HTMLElement) =>
        (pane.querySelector('[data-member="input"]') as HTMLElement).getBoundingClientRect()
      if (orientation === 'horizontal') {
        expect(cutsAt(start, 'right'), 'the start pane').toEqual([])
        expect(cutsAt(end, 'left'), 'the end pane').toEqual([])
        expect(first(start).right, 'the start pane’s content').toBeCloseTo(line.left, 1)
        expect(first(end).left, 'the end pane’s content').toBeCloseTo(line.right, 1)
      } else {
        expect(cutsAt(end, 'top'), 'the end pane').toEqual([])
        expect(first(end).top, 'the end pane’s content').toBeCloseTo(line.bottom, 1)
      }
      for (const pane of [start, end]) {
        expect(pane.scrollWidth, 'a pane pans').toBe(pane.clientWidth)
        expect(pane.scrollHeight, 'a pane scrolls').toBe(pane.clientHeight)
      }
    })
  }
})

/**
 * One pane. An `end` that holds nothing draws the start pane alone, as large as the split, with
 * no separator. The start pane is the same element with or without the end pane, so what it
 * holds stays when the end pane comes and goes.
 */
describe('one pane', () => {
  function Held({ end, orientation }: { end: boolean; orientation?: SplitPaneOrientation }) {
    return (
      <div style={{ inlineSize: '600px', blockSize: '300px' }}>
        <SplitPane
          label="Resize navigator"
          orientation={orientation}
          start={<textarea aria-label="Draft" />}
          end={end ? <p>canvas</p> : null}
          startMin={320}
          endMin={280}
        />
      </div>
    )
  }

  it('fills the split with the start pane and draws no separator', () => {
    const { container } = render(<Held end={false} />)
    const split = container.querySelector('[data-member="split-pane"]') as HTMLElement
    expect(screen.queryByRole('separator')).toBeNull()
    expect(split.children).toHaveLength(1)
    const pane = split.firstElementChild as HTMLElement
    expect(pane.getBoundingClientRect().width).toBeCloseTo(600, 0)
    expect(pane.getBoundingClientRect().height).toBeCloseTo(300, 0)
  })

  it('takes no end at all, and then draws the start pane alone', () => {
    const { container } = render(
      <div style={{ inlineSize: '600px', blockSize: '300px' }}>
        <SplitPane label="Resize navigator" start={<textarea aria-label="Draft" />} />
      </div>,
    )
    const split = container.querySelector('[data-member="split-pane"]') as HTMLElement
    expect(screen.queryByRole('separator')).toBeNull()
    expect(split.children).toHaveLength(1)
    expect((split.firstElementChild as HTMLElement).getBoundingClientRect().width).toBeCloseTo(
      600,
      0,
    )
  })

  it('fills a stacked split too, with no room kept for a seam', () => {
    const { container } = render(<Held end={false} orientation="vertical" />)
    const split = container.querySelector('[data-member="split-pane"]') as HTMLElement
    const pane = split.firstElementChild as HTMLElement
    const style = getComputedStyle(pane)
    expect([style.marginBlockEnd, style.paddingBlockEnd]).toEqual(['0px', '0px'])
    expect(pane.getBoundingClientRect().height).toBeCloseTo(300, 0)
  })

  it('keeps the start pane and what it holds when the end pane comes and goes', async () => {
    const view = render(<Held end={false} />)
    const field = screen.getByRole('textbox', { name: 'Draft' }) as HTMLTextAreaElement
    field.focus()
    await userEvent.keyboard('kept')
    view.rerender(<Held end />)
    expect(await screen.findByRole('separator', { name: 'Resize navigator' })).toBeTruthy()
    expect(screen.getByRole('textbox', { name: 'Draft' })).toBe(field)
    expect(field.value).toBe('kept')
    expect(document.activeElement).toBe(field)
    view.rerender(<Held end={false} />)
    expect(screen.queryByRole('separator')).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Draft' })).toBe(field)
    expect(document.activeElement).toBe(field)
  })

  it('measures its floors again when the separator arrives', async () => {
    // Floors of 200px each fit the one pane's whole 402px, where they are 50% and 50%. The width
    // the seam leaves cannot hold both, so the bounds measured with it are the whole range.
    const split = (end: boolean) => (
      <div style={{ inlineSize: '402px', blockSize: '200px' }}>
        <SplitPane
          label="Resize navigator"
          start={<p>navigator</p>}
          end={end ? <p>canvas</p> : null}
          startMin={200}
          endMin={200}
        />
      </div>
    )
    const view = render(split(false))
    await new Promise((settle) => requestAnimationFrame(() => settle(undefined)))
    view.rerender(split(true))
    const separator = await screen.findByRole('separator', { name: 'Resize navigator' })
    expect(separator.getBoundingClientRect().width).toBeGreaterThanOrEqual(2)
    await vi.waitFor(() => expect(separator.getAttribute('aria-valuemin')).toBe('0'))
    expect(separator.getAttribute('aria-valuemax')).toBe('100')
  })

  it('is not shown to an agent', async () => {
    render(<Held end={false} />)
    const bridge = createAgentBridge()
    try {
      expect(bridge.snapshot().members.filter((member) => member.member === 'SplitPane')).toEqual(
        [],
      )
    } finally {
      bridge.dispose()
    }
  })
})
