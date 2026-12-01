import { render } from '@testing-library/react'
import { useState } from 'react'
import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { createAgentBridge } from '@polymorph/engine/agent'
import { fixedWidthHost, installTestTheme } from '@polymorph/engine/testing'
import { FormField } from './FormField'
import { Input } from './Input'
import { NumberInput, type NumberInputProps } from './NumberInput'
import { tokenLength } from './token-probe'

/**
 * NumberInput in a real browser. These tests cover the commit boundary (unparsed text is
 * never reported), the steppers' substrate behaviour (limits, exclusion from the Tab
 * order, ignoring the wheel), and the recipe comparison against Input that
 * `number-input.md` cites instead of restating.
 */

beforeAll(installTestTheme)

function mount(node: React.ReactElement): HTMLElement {
  return render(node).container.firstElementChild as HTMLElement
}

const input = (field: HTMLElement) =>
  field.querySelector('input:not([type="hidden"])') as HTMLInputElement

const steppers = (field: HTMLElement) =>
  [...field.querySelectorAll('button')] as HTMLButtonElement[]

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<NumberInputProps>(true)
  })
})

describe('NumberInput — the field', () => {
  const shared = (element: Element) => {
    const style = getComputedStyle(element)
    return {
      height: style.height,
      background: style.backgroundColor,
      border: `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`,
      radius: style.borderTopLeftRadius,
      paddingInline: style.paddingLeft,

      // The control seat shadow, used by the whole field family. Compared here so it
      // cannot drift.
      shadow: style.boxShadow,
    }
  }

  for (const size of ['sm', 'md', 'lg'] as const) {
    it(`is Input's container at ${size}`, () => {
      expect(shared(mount(<NumberInput size={size} aria-label="Agents" />))).toEqual(
        shared(mount(<Input size={size} aria-label="Subject" />)),
      )
    })
  }

  it('is a text field with a number-field role description, not a spinbutton', () => {
    // Following the substrate: a focusable spinbutton misbehaves under VoiceOver, so
    // the field uses a role description instead.
    const field = mount(<NumberInput defaultValue={5} aria-label="Agents" />)
    const inner = input(field)
    expect(inner.getAttribute('role')).toBeNull()
    expect(inner.getAttribute('aria-roledescription')).toBeTruthy()
    expect(inner.getAttribute('inputmode')).toBeTruthy()
    expect(inner.getAttribute('autocorrect')).toBe('off')
    expect(inner.getAttribute('spellcheck')).toBe('false')
  })

  it('formats currency for display and posts the plain number', () => {
    const { container } = render(
      <form>
        <NumberInput
          name="price"
          defaultValue={29}
          format={{ style: 'currency', currency: 'USD' }}
          aria-label="Price per seat"
        />
      </form>,
    )
    const form = container.firstElementChild as HTMLFormElement
    expect((form.querySelector('input:not([type="hidden"])') as HTMLInputElement).value).toBe(
      '$29.00',
    )
    // "$29.00" never reaches a server that expected 29.
    expect(new FormData(form).get('price')).toBe('29')
  })

  it('uses Intl percent semantics, where the value is the ratio', () => {
    const field = mount(
      <NumberInput defaultValue={0.9} format={{ style: 'percent' }} aria-label="CSAT target" />,
    )
    expect(input(field).value).toBe('90%')
  })

  it('renders no steppers under readOnly', () => {
    const field = mount(<NumberInput readOnly defaultValue={5} aria-label="Agents" />)
    expect(steppers(field)).toHaveLength(0)
    expect(input(field).readOnly).toBe(true)
  })

  it('keeps its frame and disables the steppers when the field is disabled', () => {
    const field = mount(<NumberInput disabled defaultValue={5} aria-label="Agents" />)
    const pair = steppers(field)
    expect(pair).toHaveLength(2)
    expect(pair.every((button) => button.disabled)).toBe(true)
  })

  it('keeps its affixes whole in a narrow field, where the value gives way', () => {
    const affixes = (field: HTMLElement) =>
      [...field.querySelectorAll('span[aria-hidden="true"]')].map((node) =>
        node.getBoundingClientRect(),
      )
    const natural = affixes(
      mount(<NumberInput prefix="$" suffix="/ month" defaultValue={120} aria-label="Cap" />),
    ).map((box) => box.width)

    const host = fixedWidthHost(200)
    const { container } = render(
      <NumberInput
        prefix="$"
        suffix="/ month"
        defaultValue={1234567890123}
        aria-label="Monthly cap"
      />,
      { container: host },
    )
    const field = container.firstElementChild as HTMLElement
    const frame = field.getBoundingClientRect()
    const style = getComputedStyle(field)
    const start =
      frame.left + Number.parseFloat(style.borderLeftWidth) + Number.parseFloat(style.paddingLeft)
    const end =
      frame.right -
      Number.parseFloat(style.borderRightWidth) -
      Number.parseFloat(style.paddingRight)
    const [prefix, suffix] = affixes(field) as [DOMRect, DOMRect]
    const pair = steppers(field).map((button) => button.getBoundingClientRect())

    expect(frame.width, 'the field fits its container').toBeLessThanOrEqual(200.5)
    expect([prefix.width, suffix.width], 'each affix keeps the width of its text').toEqual(
      natural.map((width) => expect.closeTo(width, 0)),
    )
    expect(prefix.left, 'the field keeps its padding before the prefix').toBeGreaterThanOrEqual(
      start - 0.5,
    )
    expect(suffix.right, 'the suffix ends before the steppers').toBeLessThanOrEqual(
      (pair[0] as DOMRect).left + 0.5,
    )
    expect(
      (pair.at(-1) as DOMRect).right,
      'the field keeps its padding at its end',
    ).toBeLessThanOrEqual(end + 0.5)
    const inner = input(field)
    expect(inner.scrollWidth, 'the value does not fit').toBeGreaterThan(inner.clientWidth)
    expect(getComputedStyle(inner).textOverflow, 'the value ends in an ellipsis').toBe('ellipsis')
    host.remove()
  })
})

describe('NumberInput in a FormField', () => {
  it('is named by the label, says nothing in the console, and names its steppers with it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const { getByRole } = render(
        <FormField label="Seats">
          <NumberInput defaultValue={5} />
        </FormField>,
      )
      expect(getByRole('textbox', { name: 'Seats' })).toBeTruthy()
      expect(getByRole('button', { name: 'Increase Seats' })).toBeTruthy()
      expect(getByRole('button', { name: 'Decrease Seats' })).toBeTruthy()
      expect(warn.mock.calls.map((call) => String(call[0]))).not.toContainEqual(
        expect.stringContaining('visible label'),
      )
    } finally {
      warn.mockRestore()
    }
  })

  it('keeps a name of its own', () => {
    const { getByRole } = render(
      <FormField label="Seats">
        <NumberInput aria-label="Seats on the plan" defaultValue={5} />
      </FormField>,
    )
    expect(getByRole('textbox', { name: 'Seats on the plan' })).toBeTruthy()
  })
})

describe('NumberInput — the commit boundary', () => {
  it('reports committed numbers on blur, never unparsed text', async () => {
    const onChange = vi.fn()
    const field = mount(<NumberInput onChange={onChange} aria-label="Agents" />)
    const inner = input(field)

    await userEvent.click(inner)
    await userEvent.keyboard('1234.5')
    // Nothing is reported while typing.
    expect(onChange).not.toHaveBeenCalled()

    await userEvent.keyboard('{Tab}')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(1234.5))
  })

  it('clamps a typed value to the limits at commit', async () => {
    const onChange = vi.fn()
    const field = mount(<NumberInput max={10} onChange={onChange} aria-label="Agents" />)
    await userEvent.click(input(field))
    await userEvent.keyboard('99{Tab}')

    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(10))
    expect(input(field).value).toBe('10')
  })

  it('restores the last committed value when the text cannot parse', async () => {
    const onChange = vi.fn()
    const field = mount(<NumberInput defaultValue={5} onChange={onChange} aria-label="Agents" />)
    const inner = input(field)

    await userEvent.tripleClick(inner)
    await userEvent.keyboard('not a number{Tab}')

    await vi.waitFor(() => expect(inner.value).toBe('5'))
    // NaN is never reported.
    for (const call of onChange.mock.calls) expect(Number.isNaN(call[0])).toBe(false)
  })

  it('fires onBlur after the commit settles, so touched-validation reads the committed number', async () => {
    const order: string[] = []
    const field = mount(
      <NumberInput
        onChange={(next) => order.push(`change:${next}`)}
        onBlur={() => order.push('blur')}
        aria-label="Agents"
      />,
    )
    await userEvent.click(input(field))
    await userEvent.keyboard('7{Tab}')

    await vi.waitFor(() => expect(order).toContain('blur'))
    expect(order.indexOf('change:7')).toBeLessThan(order.indexOf('blur'))
  })
})

/**
 * Dispatches a real `paste` event with real clipboard data, as a person's paste does. An engine
 * may give a script's paste event a clipboard of its own that reads empty, so the event carries
 * the test's wherever it does not read the text back (the OTPInput law does the same).
 */
function paste(target: HTMLElement, text: string): void {
  const data = new DataTransfer()
  data.setData('text/plain', text)
  const event = new ClipboardEvent('paste', {
    bubbles: true,
    cancelable: true,
    clipboardData: data,
  })
  if (event.clipboardData?.getData('text/plain') !== text) {
    Object.defineProperty(event, 'clipboardData', { value: data })
  }
  target.dispatchEvent(event)
}

/**
 * A currency field writes its currency as `currencyDisplay` says and reads a figure written with
 * any of the currency's marks in its locale. In American English the Canadian dollar's symbol is
 * "CA$", its narrow symbol "$", its code "CAD" and its name "Canadian dollars".
 */
describe('NumberInput — a currency written its own way', () => {
  const DISPLAYS = [
    ['symbol', 'CA$1,234.00'],
    ['narrowSymbol', '$1,234.00'],
    ['code', 'CAD 1,234.00'],
    ['name', '1,234.00 Canadian dollars'],
  ] as const

  for (const [display, shown] of DISPLAYS) {
    it(`writes the ${display} and commits a typed figure as the number`, async () => {
      const onChange = vi.fn()
      const field = mount(
        <NumberInput
          defaultValue={29}
          format={{ style: 'currency', currency: 'CAD', currencyDisplay: display }}
          onChange={onChange}
          aria-label="Price per seat"
        />,
      )
      const inner = input(field)
      // `Intl` writes a no-break space after a code.
      expect(inner.value.replace(/\s/g, ' ')).toBe(shown.replace('1,234', '29'))

      await userEvent.tripleClick(inner)
      await userEvent.keyboard('1234{Enter}')
      await vi.waitFor(() => expect(onChange.mock.calls).toEqual([[1234]]))
      expect(inner.value.replace(/\s/g, ' ')).toBe(shown)
    })
  }

  it('reads a pasted figure written with the symbol, the narrow symbol, the code or the name', async () => {
    const onChange = vi.fn()
    const field = mount(
      <NumberInput
        defaultValue={29}
        format={{ style: 'currency', currency: 'CAD', currencyDisplay: 'code' }}
        onChange={onChange}
        aria-label="Price per seat"
      />,
    )
    const inner = input(field)
    const written = ['CA$1,001.50', '$1,002.50', 'CAD 1,003.50', '1,004.50 Canadian dollars']
    for (const text of written) {
      inner.focus()
      inner.select()
      paste(inner, text)
      await vi.waitFor(() =>
        expect(onChange).toHaveBeenLastCalledWith(Number(text.replace(/[^\d.]/g, ''))),
      )
    }
    expect(inner.value.replace(/\s/g, ' ')).toBe('CAD 1,004.50')
  })

  it('refuses a pasted figure written another locale’s way, as a typed one', async () => {
    const onChange = vi.fn()
    const field = mount(<NumberInput defaultValue={5} onChange={onChange} aria-label="Agents" />)
    const inner = input(field)
    inner.focus()
    inner.select()
    // React Aria reads `1.234,50` in American English as 1.2345.
    paste(inner, '1.234,50')
    await vi.waitFor(() => expect(inner.value).toBe('5'))
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('NumberInput — stepping', () => {
  it('steps from the keyboard and commits as it goes', async () => {
    const onChange = vi.fn()
    const field = mount(
      <NumberInput defaultValue={5} step={1} onChange={onChange} aria-label="Agents" />,
    )
    input(field).focus()
    await userEvent.keyboard('{ArrowUp}')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(6))
  })

  it('steps percent fields by 0.01 unless step says otherwise', async () => {
    const onChange = vi.fn()
    const field = mount(
      <NumberInput
        defaultValue={0.9}
        format={{ style: 'percent' }}
        onChange={onChange}
        aria-label="CSAT target"
      />,
    )
    input(field).focus()
    await userEvent.keyboard('{ArrowUp}')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(0.91))
  })

  it('moves to the limits on Home and End', async () => {
    const onChange = vi.fn()
    const field = mount(
      <NumberInput defaultValue={5} min={1} max={10} onChange={onChange} aria-label="Agents" />,
    )
    input(field).focus()
    await userEvent.keyboard('{End}')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(10))
    await userEvent.keyboard('{Home}')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(1))
  })

  it('names its buttons, wires them to the input, and keeps them out of the Tab order', () => {
    const field = mount(<NumberInput defaultValue={5} aria-label="Agents" />)
    const [down, up] = steppers(field)
    expect(down?.getAttribute('aria-label')).toContain('Decrease')
    expect(up?.getAttribute('aria-label')).toContain('Increase')
    expect(down?.getAttribute('aria-controls')).toBe(input(field).id)
    // Arrow keys on the input already step, so two extra tab stops per field would add
    // keyboard work with no new function.
    expect(down?.tabIndex).toBe(-1)
    expect(up?.tabIndex).toBe(-1)
  })

  it('orders the buttons down then up, and disables the one at its limit', async () => {
    const onChange = vi.fn()
    const field = mount(
      <NumberInput defaultValue={1} min={1} onChange={onChange} aria-label="Agents" />,
    )
    const [down, up] = steppers(field) as [HTMLButtonElement, HTMLButtonElement]
    // The button that cannot move disables itself; the other keeps working.
    expect(down.disabled).toBe(true)
    expect(up.disabled).toBe(false)

    await userEvent.click(up)
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(2))
    expect(down.disabled).toBe(false)
  })

  it('ignores the wheel, because scrolling past the field is not an edit', async () => {
    const onChange = vi.fn()
    const field = mount(<NumberInput defaultValue={5} onChange={onChange} aria-label="Agents" />)
    const inner = input(field)
    inner.focus()

    inner.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, bubbles: true, cancelable: true }))
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(onChange).not.toHaveBeenCalled()
    expect(inner.value).toBe('5')
  })
})

describe('the focus-zoom floor, below 30rem', () => {
  const WIDE = 1280

  afterEach(async () => {
    await page.viewport(WIDE, 800)
  })

  it('sets the input to the text-entry floor’s size and line height, and nothing else', async () => {
    await page.viewport(420, 800)
    const field = mount(<NumberInput size="sm" defaultValue={5} aria-label="Agents" />)
    const inner = input(field)

    await vi.waitFor(() => {
      const style = getComputedStyle(inner)
      expect(style.fontSize).toBe(tokenLength('--pm-text-entry-size'))
    })
    // The floor applies only to the input. The container's metrics do not change.
    expect(getComputedStyle(field).height).toBe(tokenLength('--pm-control-height-sm'))
  })
})

/**
 * An agent sets and clears a NumberInput as a typed commit does, as its spec's `agent` fence
 * declares (`design/components/number-input.md`, Agent): the number is held within `min` and
 * `max`, and `onChange` reports it whether or not the caller controls the value.
 */
describe('an agent', () => {
  it('sets and clears an uncontrolled NumberInput, held within its limits', async () => {
    const bridge = createAgentBridge()
    try {
      const onChange = vi.fn()
      const field = mount(
        <NumberInput
          defaultValue={5}
          min={1}
          max={10}
          onChange={onChange}
          format={{ style: 'currency', currency: 'USD' }}
          aria-label="Seats"
        />,
      )
      const [member] = bridge.snapshot().members
      expect(member).toMatchObject({ member: 'NumberInput', name: 'Seats', state: { value: 5 } })

      const { results } = await bridge.act([
        { id: member?.id, action: 'set', value: 7 },
        { id: member?.id, action: 'set', value: 40 },
        { id: member?.id, action: 'clear' },
      ])
      expect(results).toMatchObject([
        { ok: true, changed: { value: { from: 5, to: 7 } } },
        { ok: true, changed: { value: { from: 7, to: 10 } } },
        { ok: true, changed: { value: { from: 10, to: null } } },
      ])
      expect(onChange.mock.calls).toEqual([[7], [10], [null]])
      expect(input(field).value).toBe('')
    } finally {
      bridge.dispose()
    }
  })

  it('sets a controlled NumberInput through the caller', async () => {
    const bridge = createAgentBridge()
    try {
      function Held() {
        const [value, setValue] = useState<number | null>(2)
        return <NumberInput value={value} onChange={setValue} aria-label="Held" />
      }
      const kept = vi.fn()
      render(
        <>
          <Held />
          <NumberInput value={3} onChange={kept} aria-label="Kept" />
        </>,
      )
      const [held, fixed] = bridge.snapshot().members
      const moved = await bridge.act([{ id: held?.id, action: 'set', value: 12.5 }])
      expect(moved.results[0]).toMatchObject({
        ok: true,
        changed: { value: { from: 2, to: 12.5 } },
      })
      // A caller that keeps its value shows it, as after a person's commit.
      const stayed = await bridge.act([{ id: fixed?.id, action: 'set', value: 9 }])
      expect(stayed.results[0]).toEqual({ ok: true, id: fixed?.id, changed: {} })
      expect(kept).toHaveBeenCalledWith(9)
    } finally {
      bridge.dispose()
    }
  })

  it('is refused by a read-only NumberInput, which keeps its value', async () => {
    const bridge = createAgentBridge()
    try {
      const onChange = vi.fn()
      mount(<NumberInput readOnly defaultValue={5} onChange={onChange} aria-label="Fixed" />)
      const [member] = bridge.snapshot().members
      for (const step of [{ action: 'set', value: 6 }, { action: 'clear' }]) {
        const { results } = await bridge.act([{ id: member?.id, ...step }])
        expect(results[0]).toMatchObject({
          ok: false,
          error: { code: 'failed', message: expect.stringContaining('read-only') },
        })
      }
      expect(onChange).not.toHaveBeenCalled()
    } finally {
      bridge.dispose()
    }
  })
})
