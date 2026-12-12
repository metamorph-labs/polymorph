import { render, screen } from '@testing-library/react'
import { useState } from 'react'
import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { TAB_PASSES_BUTTONS } from '@polymorph/conformance/engines'
import { assertGoverned } from '@polymorph/react'
import { createAgentBridge } from '@polymorph/engine/agent'
import { installTestTheme } from '@polymorph/engine/testing'
import { ToggleGroup, type ToggleGroupOption, type ToggleGroupProps } from './ToggleGroup'

/**
 * ToggleGroup, in a real browser.
 *
 * The tests cover what makes this member differ from its neighbours: every chip is its own
 * decision, so the value is a list reported in options order and the empty list is an answer
 * (not SegmentedControl); every chip is its own tab stop and the arrows do nothing (not a
 * composite); "on" is a glyph as well as a colour, and a chip keeps its width when it turns on,
 * so the row never reflows; and the chips wrap at a phone's width.
 */

beforeAll(installTestTheme)

afterEach(async () => {
  await page.viewport(1024, 768)
})

const FILTERS: ToggleGroupOption[] = [
  { value: 'open', label: 'Open' },
  { value: 'mine', label: 'Mine' },
  { value: 'overdue', label: 'Overdue' },
]

const group = () => screen.getByRole('group')
const toggles = () => screen.getAllByRole('button') as HTMLButtonElement[]
const toggle = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement

function mount(overrides: Partial<ToggleGroupProps> = {}) {
  return render(<ToggleGroup options={FILTERS} label="Filter tickets" {...overrides} />)
}

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<ToggleGroupProps>(true)
  })
})

describe('the answer', () => {
  it('is a named group of toggle buttons', () => {
    mount({ defaultValue: ['mine'] })
    expect(group().getAttribute('aria-label')).toBe('Filter tickets')
    expect(toggles().map((each) => each.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'false',
    ])
    expect(toggle('Mine').dataset['state']).toBe('on')
    expect(toggle('Open').dataset['state']).toBe('off')
  })

  it('turns one chip on without turning another off', async () => {
    mount({ defaultValue: ['open'] })
    await userEvent.click(toggle('Overdue'))
    expect(toggle('Open').getAttribute('aria-pressed')).toBe('true')
    expect(toggle('Overdue').getAttribute('aria-pressed')).toBe('true')
  })

  it('reports the values that are on in options order, not press order', async () => {
    const onChange = vi.fn()
    mount({ onChange })
    await userEvent.click(toggle('Overdue'))
    expect(onChange).toHaveBeenLastCalledWith(['overdue'])
    await userEvent.click(toggle('Open'))
    // Pressed second but reported first, because the value is a filter over the options.
    expect(onChange).toHaveBeenLastCalledWith(['open', 'overdue'])
  })

  it('treats the empty list as an answer', async () => {
    const onChange = vi.fn()
    mount({ onChange, defaultValue: ['mine'] })
    await userEvent.click(toggle('Mine'))
    expect(onChange).toHaveBeenLastCalledWith([])
    expect(toggle('Mine').getAttribute('aria-pressed')).toBe('false')
  })

  it('follows a controlled value without owning it', async () => {
    const onChange = vi.fn()
    mount({ value: ['mine'], onChange })
    await userEvent.click(toggle('Open'))
    expect(onChange).toHaveBeenLastCalledWith(['open', 'mine'])
    // Controlled, so nothing changes until the owner renders again.
    expect(toggle('Open').getAttribute('aria-pressed')).toBe('false')
  })
})

describe('in a form', () => {
  it('posts each value that is on under its name, in options order, and none while disabled', async () => {
    const { container, rerender } = render(
      <form>
        <ToggleGroup options={FILTERS} name="filter" label="Filter tickets" />
      </form>,
    )
    const form = () => new FormData(container.querySelector('form') as HTMLFormElement)
    expect(form().getAll('filter')).toEqual([])
    await userEvent.click(toggle('Overdue'))
    await userEvent.click(toggle('Open'))
    expect(form().getAll('filter')).toEqual(['open', 'overdue'])
    rerender(
      <form>
        <ToggleGroup
          options={FILTERS}
          value={['overdue', 'mine']}
          name="filter"
          label="Filter tickets"
        />
      </form>,
    )
    // A held value in another order still posts in options order.
    expect(form().getAll('filter')).toEqual(['mine', 'overdue'])
    rerender(
      <form>
        <ToggleGroup
          options={FILTERS}
          value={['mine']}
          name="filter"
          label="Filter tickets"
          disabled
        />
      </form>,
    )
    expect(form().getAll('filter')).toEqual([])
  })

  it('puts back the values it was drawn with when its form resets, and reports it once', async () => {
    const onChange = vi.fn()
    const { container } = render(
      <form>
        <ToggleGroup
          options={FILTERS}
          defaultValue={['mine']}
          name="filter"
          onChange={onChange}
          label="Filter tickets"
        />
      </form>,
    )
    const form = container.querySelector('form') as HTMLFormElement
    await userEvent.click(toggle('Open'))
    await userEvent.click(toggle('Mine'))
    onChange.mockClear()
    form.reset()
    await vi.waitFor(() => expect(toggle('Mine').getAttribute('aria-pressed')).toBe('true'))
    expect(toggle('Open').getAttribute('aria-pressed')).toBe('false')
    expect(onChange.mock.calls).toEqual([[['mine']]])
    expect(new FormData(form).getAll('filter')).toEqual(['mine'])
  })
})

describe('on is a shape as well as a colour', () => {
  const glyph = (button: HTMLElement) => button.querySelector('svg')

  it('draws the check on a chip that is on, and nothing on one that is off', async () => {
    mount({ defaultValue: ['open'] })
    expect(glyph(toggle('Open'))).not.toBeNull()
    expect(glyph(toggle('Mine'))).toBeNull()
    await userEvent.click(toggle('Mine'))
    await expect.poll(() => glyph(toggle('Mine'))).not.toBeNull()
    await userEvent.click(toggle('Open'))
    await expect.poll(() => glyph(toggle('Open'))).toBeNull()
  })

  it('puts the check in the icon’s place, so an icon chip draws one glyph', async () => {
    mount({
      options: [
        { value: 'email', label: 'Email', icon: 'mail' },
        { value: 'push', label: 'Push', icon: 'notification' },
      ],
      defaultValue: ['email'],
    })
    expect(toggle('Email').querySelectorAll('svg')).toHaveLength(1)
    expect(toggle('Push').querySelectorAll('svg')).toHaveLength(1)
  })

  it('keeps a chip’s width when it turns on, so the row does not reflow', async () => {
    mount()
    const before = toggles().map((each) => each.getBoundingClientRect().width)
    await userEvent.click(toggle('Mine'))
    await expect.poll(() => glyph(toggle('Mine'))).not.toBeNull()
    const after = toggles().map((each) => each.getBoundingClientRect().width)
    after.forEach((width, index) => expect(width).toBeCloseTo(before[index] as number, 0))
  })

  it('fills an on chip with the accent wash and border, and leaves an off chip unfilled', () => {
    mount({ defaultValue: ['open'] })
    const on = getComputedStyle(toggle('Open'))
    const off = getComputedStyle(toggle('Mine'))
    expect(on.backgroundColor).not.toBe(off.backgroundColor)
    expect(on.borderTopColor).not.toBe(off.borderTopColor)
    expect(on.borderTopWidth).toBe(off.borderTopWidth)
  })

  it('fills an on chip with the accent under a system that chooses the solid chip', () => {
    // The flag a system's `overrides.chip.on: solid` is written as, set on an ancestor as the
    // theme sets it on the root. The probe draws the two roles the recipe names.
    const { container } = render(
      <div style={{ ['--pm-chip-on' as string]: 'solid' }}>
        <ToggleGroup options={FILTERS} label="Filter tickets" defaultValue={['open']} />
        <span
          data-testid="probe"
          style={{ color: 'var(--pm-accent-contrast)', background: 'var(--pm-accent-bg)' }}
        />
      </div>,
    )
    const probe = getComputedStyle(container.querySelector('[data-testid="probe"]') as HTMLElement)
    const on = getComputedStyle(toggle('Open'))
    expect(on.backgroundColor).toBe(probe.backgroundColor)
    expect(on.color).toBe(probe.color)
    // The check stays, in the label's colour, so on is not said by colour alone.
    const check = toggle('Open').querySelector('svg') as SVGElement
    expect(check).not.toBeNull()
    expect(getComputedStyle(check).color).toBe(probe.color)
    // A chip that is off is drawn as under the default.
    expect(getComputedStyle(toggle('Mine')).backgroundColor).not.toBe(probe.backgroundColor)
  })
})

describe('the keyboard', () => {
  it.skipIf(TAB_PASSES_BUTTONS)('gives every chip its own tab stop', async () => {
    mount()
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(toggle('Open'))
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(toggle('Mine'))
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(toggle('Overdue'))
  })

  it('leaves the arrow keys inert, so they neither move focus nor change the value', async () => {
    const onChange = vi.fn()
    mount({ onChange })
    toggle('Open').focus()
    await userEvent.keyboard('{ArrowRight}')
    await userEvent.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(toggle('Open'))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('presses the focused chip with Space and with Enter', async () => {
    mount()
    toggle('Open').focus()
    await userEvent.keyboard(' ')
    await expect.poll(() => toggle('Open').getAttribute('aria-pressed')).toBe('true')
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => toggle('Open').getAttribute('aria-pressed')).toBe('false')
  })
})

describe('disabled, per option and whole', () => {
  it('disables every chip with the group, and none is a tab stop', () => {
    mount({ disabled: true, defaultValue: ['open'] })
    expect(group().hasAttribute('data-disabled')).toBe(true)
    for (const each of toggles()) {
      expect(each.disabled).toBe(true)
      expect(each.hasAttribute('data-disabled')).toBe(true)
    }
    // The on chip keeps its check, so the state is still legible.
    expect(toggle('Open').querySelector('svg')).not.toBeNull()
  })

  it('disables a single option through its own flag', async () => {
    const onChange = vi.fn()
    mount({
      options: [
        { value: 'open', label: 'Open' },
        { value: 'overdue', label: 'Overdue', disabled: true },
      ],
      onChange,
    })
    expect(toggle('Open').disabled).toBe(false)
    expect(toggle('Overdue').disabled).toBe(true)
    await userEvent.click(toggle('Overdue'), { force: true })
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('at a phone’s width', () => {
  it('wraps the chips onto more lines, each inside the row', async () => {
    await page.viewport(320, 640)
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    render(
      <ToggleGroup
        options={days.map((day) => ({ value: day.toLowerCase(), label: day }))}
        defaultValue={['mon', 'tue']}
        label="Repeat on"
      />,
    )
    const row = group().getBoundingClientRect()
    const tops = new Set(toggles().map((each) => Math.round(each.getBoundingClientRect().top)))
    expect(tops.size).toBeGreaterThan(1)
    for (const each of toggles()) {
      expect(each.getBoundingClientRect().right).toBeLessThanOrEqual(row.right + 0.5)
    }
  })

  it('ends a label longer than the row in an ellipsis, inside the row and the page', async () => {
    await page.viewport(320, 640)
    const long = 'Waiting on a reply from the customer for more than three working days'
    // A grid cell, whose item would otherwise be at least as wide as its longest label.
    const cell = document.createElement('div')
    cell.style.display = 'grid'
    document.body.append(cell)
    render(<ToggleGroup options={[{ value: 'waiting', label: long }]} label="Filter tickets" />, {
      container: cell,
    })
    const row = group().getBoundingClientRect()
    expect(row.right).toBeLessThanOrEqual(document.documentElement.clientWidth + 0.5)
    const chip = toggle(long)
    expect(chip.getBoundingClientRect().right).toBeLessThanOrEqual(row.right + 0.5)
    const label = chip.lastElementChild as HTMLElement
    expect(label.scrollWidth).toBeGreaterThan(label.clientWidth)
    expect(getComputedStyle(label).textOverflow).toBe('ellipsis')
  })
})

describe('an agent', () => {
  /**
   * The bridge waits for the member to render, and React holds every update inside a test's
   * `act` scope until the scope ends. An agent's steps run on a page, outside one.
   */
  async function asAgent<T>(run: () => Promise<T>): Promise<T> {
    const scope = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    const was = scope.IS_REACT_ACT_ENVIRONMENT
    scope.IS_REACT_ACT_ENVIRONMENT = false
    try {
      return await run()
    } finally {
      scope.IS_REACT_ACT_ENVIRONMENT = was
    }
  }

  /** Overdue is on and disabled: the view always includes it, and no one can turn it off. */
  const LOCKED: ToggleGroupOption[] = [
    { value: 'open', label: 'Open' },
    { value: 'mine', label: 'Mine' },
    { value: 'overdue', label: 'Overdue', disabled: true },
  ]

  /** The application around a controlled group: it holds `value` and sets it from the handler. */
  function Held({ onChange }: { onChange: (next: string[]) => void }) {
    const [value, setValue] = useState<string[]>(['open'])
    return (
      <ToggleGroup
        label="Show"
        options={LOCKED.slice(0, 2)}
        value={value}
        onChange={(next) => {
          setValue(next)
          onChange(next)
        }}
      />
    )
  }

  it('sets the whole set in options order, and keeps a disabled option as it was', async () => {
    const bridge = createAgentBridge()
    try {
      const free = vi.fn()
      const held = vi.fn()
      render(
        <ToggleGroup
          label="Filter tickets"
          options={LOCKED}
          defaultValue={['overdue']}
          onChange={free}
        />,
      )
      render(<Held onChange={held} />)
      const [filters, shown] = bridge.snapshot().members
      expect(filters).toMatchObject({
        member: 'ToggleGroup',
        name: 'Filter tickets',
        state: { value: ['overdue'], disabled: false },
        actions: [{ name: 'choose', argument: 'ids' }],
      })

      // Uncontrolled: the order of the ids does not matter, and the disabled chip stays on.
      const chosen = await asAgent(() =>
        bridge.act([{ id: filters?.id, action: 'choose', value: ['mine', 'open'] }]),
      )
      expect(chosen.results[0]).toMatchObject({ ok: true })
      expect(free).toHaveBeenLastCalledWith(['open', 'mine', 'overdue'])
      // An empty list turns every enabled chip off, and the disabled one keeps its state.
      await asAgent(() => bridge.act([{ id: filters?.id, action: 'choose', value: [] }]))
      expect(free).toHaveBeenLastCalledWith(['overdue'])

      // Controlled: the action calls the handler, and the application's value is what renders.
      const controlled = await asAgent(() =>
        bridge.act([{ id: shown?.id, action: 'choose', value: ['mine'] }]),
      )
      expect(controlled.results[0]).toMatchObject({
        ok: true,
        changed: { value: { from: ['open'], to: ['mine'] } },
      })
      expect(held).toHaveBeenLastCalledWith(['mine'])
      expect(screen.getAllByRole('button', { name: 'Mine', pressed: true })).toHaveLength(1)

      const refused = await bridge.act([{ id: filters?.id, action: 'choose', value: ['overdue'] }])
      expect(refused.results[0]).toMatchObject({ ok: false, error: { code: 'invalid-value' } })
    } finally {
      bridge.dispose()
    }
  })
})
