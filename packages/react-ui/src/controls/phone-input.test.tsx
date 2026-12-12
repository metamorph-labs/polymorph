import { render, screen } from '@testing-library/react'
import { useState } from 'react'
import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { phoneInputLaw, type PhoneInputLawProps } from '@polymorph/conformance/phone-input'
import { phoneInputFieldLaw } from '@polymorph/conformance/phone-input-field'
import { createAgentBridge } from '@polymorph/engine/agent'
import { installTestTheme } from '@polymorph/engine/testing'
import { assertGoverned } from '@polymorph/react'
import { AuthPage } from '../archetypes/AuthPage'
import { FormField } from './FormField'
import { PhoneInput, type PhoneInputProps } from './PhoneInput'
import { tokenLength } from './token-probe'

/**
 * What a browser settles for PhoneInput: how FormField names and describes the group and its
 * two controls, the form's autofill tokens, the number's direction in a right-to-left page, and
 * the row's layout. What the member reports (typing, the commit, a country chosen, the paste
 * rule, the shared calling codes, the controlled value and the limit) is the law's
 * (`@polymorph/conformance/phone-input`), which this file calls for React.
 */

beforeAll(installTestTheme)

afterEach(() => {
  document.documentElement.removeAttribute('dir')
})

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<PhoneInputProps>(true)
  })
})

/** The field in a component that holds its value, as the application around it does. */
function Held({
  props,
  onChange,
  expose,
}: {
  props: PhoneInputLawProps
  onChange: (value: string) => void
  expose: (set: (value: string) => void) => void
}) {
  const [value, setValue] = useState(props.value)
  expose(setValue)
  return <PhoneInput {...props} value={value} onChange={onChange} />
}

phoneInputLaw({
  shell: 'React',
  async mount({ props, onChange }) {
    let set: (value: string) => void = () => {}
    render(<Held props={props} onChange={onChange} expose={(setter) => (set = setter)} />)
    return { set: (value) => set(value) }
  },
})

/**
 * A key an input method is handling, dispatched on `target`: marked `isComposing`, or reported
 * with key code 229 after the composition has ended, as Safari sends the Enter that confirms it.
 */
function inputMethodKey(
  target: HTMLElement,
  key: string,
  how: 'composing' | 'processed',
): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    isComposing: how === 'composing',
  })
  if (how === 'processed') Object.defineProperty(event, 'keyCode', { value: 229 })
  target.dispatchEvent(event)
  return event
}

describe('PhoneInput and an input method', () => {
  it('commits nothing on an Enter an input method is handling', async () => {
    const onChange = vi.fn()
    render(
      <PhoneInput aria-label="Mobile" defaultCountry="GB" locale="en-GB" onChange={onChange} />,
    )
    const number = screen.getByRole('textbox', { name: 'Mobile' })
    await userEvent.click(number)
    await userEvent.keyboard('7700900123')
    inputMethodKey(number, 'Enter', 'composing')
    inputMethodKey(number, 'Enter', 'processed')
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(onChange).not.toHaveBeenCalled()
    await userEvent.keyboard('{Enter}')
    expect(onChange).toHaveBeenLastCalledWith('+447700900123')
  })
})

describe('PhoneInput in a form', () => {
  it('renders its Enter commit before the key goes on, so the submit reads the number', async () => {
    const submitted = vi.fn()
    function Signup() {
      const [phone, setPhone] = useState('')
      return (
        <form
          // The application submits from its own key handler, in the dispatch of the key that
          // commits, where React has not yet run a render it scheduled.
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            event.currentTarget.requestSubmit()
          }}
          onSubmit={(event) => {
            event.preventDefault()
            submitted(phone)
          }}
        >
          <PhoneInput
            aria-label="Mobile"
            defaultCountry="GB"
            locale="en-GB"
            value={phone}
            onChange={setPhone}
          />
        </form>
      )
    }
    render(<Signup />)
    await userEvent.click(screen.getByRole('textbox', { name: 'Mobile' }))
    await userEvent.keyboard('2079460958{Enter}')
    expect(submitted).toHaveBeenCalledExactlyOnceWith('+442079460958')
  })

  it('puts back the number and the country it was drawn with when its form resets, and reports it once', async () => {
    const bridge = createAgentBridge()
    try {
      const changes: string[] = []
      render(
        <form>
          <PhoneInput
            aria-label="Mobile"
            defaultValue="+442079460958"
            locale="en-GB"
            name="phone"
            onChange={(value) => changes.push(value)}
          />
        </form>,
      )
      const form = document.querySelector('form')
      if (form === null) throw new Error('no form')
      const number = screen.getByRole('textbox', { name: 'Mobile' })
      const shown = (number as HTMLInputElement).value
      const id = bridge.snapshot().members[0]?.id
      await bridge.act([{ id, action: 'set', value: '+1 (415) 555-0132' }])
      expect(bridge.snapshot().members[0]?.state).toMatchObject({
        value: '+14155550132',
        country: 'US',
      })
      form.reset()
      await vi.waitFor(() =>
        expect(bridge.snapshot().members[0]?.state).toMatchObject({
          value: '+442079460958',
          country: 'GB',
        }),
      )
      expect(number).toHaveValue(shown)
      expect(new FormData(form).get('phone')).toBe('+442079460958')
      expect(changes).toEqual(['+14155550132', '+442079460958'])
    } finally {
      bridge.dispose()
    }
  })
})

phoneInputFieldLaw({
  shell: 'React',
  async mountInField(label, props) {
    render(
      <FormField label={label}>
        <PhoneInput {...props} />
      </FormField>,
    )
  },
})

describe('PhoneInput in a FormField', () => {
  it('is one group named by the label, with both controls described and named apart', () => {
    render(
      <FormField label="Mobile" description="We text a code to it" required>
        <PhoneInput defaultCountry="GB" locale="en-GB" />
      </FormField>,
    )
    const group = screen.getByRole('group', { name: 'Mobile' })
    const description = screen.getByText('We text a code to it')
    const number = screen.getByRole('textbox', { name: 'Mobile' })
    const country = screen.getByRole('combobox', { name: 'Country calling code Mobile' })

    for (const part of [group, number, country]) {
      expect(part.getAttribute('aria-describedby')).toContain(description.id)
    }
    expect(number.getAttribute('aria-required')).toBe('true')
    expect(group.contains(number) && group.contains(country)).toBe(true)
  })

  it('takes the error from FormField on both controls', () => {
    render(
      <FormField label="Mobile" error="Enter a mobile number">
        <PhoneInput defaultCountry="GB" locale="en-GB" />
      </FormField>,
    )
    const error = screen.getByText('Enter a mobile number')
    for (const part of [screen.getByRole('textbox'), screen.getByRole('combobox')]) {
      expect(part.getAttribute('aria-invalid')).toBe('true')
      expect(part.getAttribute('aria-describedby')).toContain(error.id)
    }
  })

  it('puts the id on the number, so a link to the field reaches a control that takes focus', () => {
    render(
      <FormField label="Mobile" id="mobile">
        <PhoneInput defaultCountry="GB" locale="en-GB" />
      </FormField>,
    )
    const number = document.getElementById('mobile')
    expect(number?.getAttribute('type')).toBe('tel')
  })
})

describe('PhoneInput — the form and the page', () => {
  it('asks autofill for the national number and nothing for the country', () => {
    render(<PhoneInput defaultCountry="GB" aria-label="Phone" />)
    expect(screen.getByRole('textbox').getAttribute('autocomplete')).toBe('tel-national')
    expect(screen.getByRole('combobox').getAttribute('autocomplete')).toBe('off')
  })

  it('reads the number left to right in a right-to-left page, with no dir attribute', () => {
    document.documentElement.setAttribute('dir', 'rtl')
    render(<PhoneInput defaultValue="+442079460958" locale="en-GB" aria-label="Phone" />)
    const number = screen.getByRole('textbox')
    expect(getComputedStyle(number).direction).toBe('ltr')
    expect(document.querySelector('[dir="ltr"]')).toBeNull()
    // The row mirrors: the country is at the inline start, which is the right.
    const country = screen.getByRole('combobox')
    expect(country.getBoundingClientRect().left).toBeGreaterThan(
      number.getBoundingClientRect().left,
    )
  })

  it('writes the calling code as a left-to-right isolate in the country text', () => {
    render(<PhoneInput defaultValue="+442079460958" locale="en-GB" aria-label="Phone" />)
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('⁦+44⁩ United Kingdom')
  })

  it('gives the number the rest of the row', () => {
    render(
      <div style={{ inlineSize: '600px' }}>
        <PhoneInput defaultValue="+442079460958" locale="en-GB" aria-label="Phone" />
      </div>,
    )
    const root = document.querySelector<HTMLElement>('[data-member="phone-input"]') as HTMLElement
    const [country, number] = [...root.children] as HTMLElement[]
    const width = root.getBoundingClientRect().width
    expect(width).toBe(600)
    expect(number?.getBoundingClientRect().width).toBeGreaterThan(
      country?.getBoundingClientRect().width ?? Infinity,
    )
  })

  /** The width `text` takes in an input's font. */
  function textWidth(input: HTMLInputElement, text: string): number {
    const style = getComputedStyle(input)
    const probe = document.createElement('span')
    probe.style.font = style.font
    probe.style.fontVariantNumeric = style.fontVariantNumeric
    probe.style.position = 'absolute'
    probe.style.whiteSpace = 'pre'
    probe.textContent = text
    document.body.append(probe)
    const width = probe.getBoundingClientRect().width
    probe.remove()
    return width
  }

  /** The width an input shows its text in: its box less its padding. */
  function shown(input: HTMLInputElement): number {
    const style = getComputedStyle(input)
    return (
      input.getBoundingClientRect().width -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight)
    )
  }

  /**
   * On a phone the country shows a calling code of four characters with its plus sign, the
   * longest there is, and the number holds the longest national number E.164 allows, fourteen
   * digits. A row that holds both floors keeps them on one line, the country taking the room
   * first; a narrower row wraps, the number under the country, each as wide as the row. A
   * sign-in card on a phone gives the field about 280 to 311px, and on a 320px page about 240px.
   */
  it.each([
    [240, 320, true],
    [280, 375, true],
    [311, 375, false],
  ])(
    'keeps a four-character calling code and fourteen digits whole in a %ipx row',
    async (row, viewport, wraps) => {
      await page.viewport(viewport, 800)
      const view = render(
        <div style={{ inlineSize: `${row}px` }}>
          <PhoneInput defaultValue="+998901234567" locale="en-GB" aria-label="Phone" />
        </div>,
      )
      const root = document.querySelector<HTMLElement>('[data-member="phone-input"]') as HTMLElement
      const [country, number] = [...root.children] as HTMLElement[]
      const code = country?.querySelector('input') as HTMLInputElement
      const input = number?.querySelector('input') as HTMLInputElement
      expect(code.value).toContain('+998')
      expect(shown(code)).toBeGreaterThanOrEqual(textWidth(code, '+998') - 0.5)
      expect(shown(input)).toBeGreaterThanOrEqual(textWidth(input, '00000000000000') - 0.5)
      const [above, below] = [country, number].map((part) =>
        (part as HTMLElement).getBoundingClientRect(),
      )
      expect((below?.top ?? 0) >= (above?.bottom ?? 0), 'the number is under the country').toBe(
        wraps,
      )
      if (wraps) {
        expect(above?.width).toBeCloseTo(row, 0)
        expect(below?.width).toBeCloseTo(row, 0)
      } else {
        expect(below?.width).toBeGreaterThan(above?.width ?? Infinity)
      }
      // Nothing reaches past the row.
      expect(root.scrollWidth).toBeLessThanOrEqual(row)
      view.unmount()
      await page.viewport(1280, 800)
    },
  )

  it.each([320, 375])(
    'fits a sign-in card on a %ipx page with no sideways scroll, its calling code whole',
    async (viewport) => {
      await page.viewport(viewport, 800)
      const view = render(
        <AuthPage title="Sign in" onSubmit={() => {}}>
          <FormField label="Phone number">
            <PhoneInput defaultValue="+998901234567" locale="en-GB" />
          </FormField>
        </AuthPage>,
      )
      const code = screen.getByRole('combobox') as HTMLInputElement
      expect(shown(code)).toBeGreaterThanOrEqual(textWidth(code, '+998') - 0.5)
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(viewport)
      view.unmount()
      await page.viewport(1280, 800)
    },
  )

  /**
   * The phone register (`phone-input.md`, "The row"): in a container narrower than `30rem` the
   * number takes the row's room and the country keeps its floor, its code whole and its name
   * cut. AuthPage's body is the container its card measures, so a sign-in card on a
   * phone is in the phone register, and the same card on a wide page is not: there the country
   * takes the room first.
   */
  describe('the row in the phone register', () => {
    afterEach(async () => {
      await page.viewport(1280, 800)
    })

    /** The country's floor at `md`: three text-entry ems, the padding, the gap and the chevron. */
    function countryFloor(): number {
      const length = (name: string) => Number.parseFloat(tokenLength(name))
      return (
        length('--pm-text-entry-size') * 3 +
        length('--pm-space-5') * 2 +
        length('--pm-space-3') +
        length('--pm-icon-size-md')
      )
    }

    function signIn() {
      return render(
        <AuthPage title="Sign in" onSubmit={() => {}}>
          <FormField label="Phone number">
            <PhoneInput defaultValue="+998901234567" locale="en-GB" />
          </FormField>
        </AuthPage>,
      )
    }

    function parts() {
      const root = document.querySelector<HTMLElement>('[data-member="phone-input"]') as HTMLElement
      const [country, number] = [...root.children] as [HTMLElement, HTMLElement]
      return {
        row: root.getBoundingClientRect(),
        country: country.getBoundingClientRect(),
        number: number.getBoundingClientRect(),
        code: country.querySelector('input') as HTMLInputElement,
      }
    }

    it('gives the number the room on a 390px phone and keeps the country at its floor', async () => {
      await page.viewport(390, 844)
      signIn()
      const { row, country, number, code } = parts()
      const gap = Number.parseFloat(tokenLength('--pm-space-2'))
      // One line: the country at its floor, the number the rest of the row.
      expect(number.top).toBeCloseTo(country.top, 0)
      expect(country.width).toBeCloseTo(countryFloor(), 0)
      expect(number.left - country.right).toBeCloseTo(gap, 0)
      expect(number.right).toBeCloseTo(row.right, 0)
      expect(number.width).toBeGreaterThan(row.width / 2)
      // The code shows whole, and the name after it is cut.
      expect(shown(code)).toBeGreaterThanOrEqual(textWidth(code, '+998') - 0.5)
      expect(textWidth(code, code.value)).toBeGreaterThan(shown(code))
    })

    it('still wraps on a 320px phone, where the row cannot hold both floors', async () => {
      await page.viewport(320, 844)
      signIn()
      const { row, country, number } = parts()
      expect(number.top).toBeGreaterThanOrEqual(country.bottom)
      expect(country.width).toBeCloseTo(row.width, 0)
      expect(number.width).toBeCloseTo(row.width, 0)
    })

    it('gives the country the room first on a wide page', async () => {
      await page.viewport(1280, 800)
      signIn()
      const { country, number } = parts()
      expect(number.top).toBeCloseTo(country.top, 0)
      expect(country.width).toBeGreaterThan(countryFloor() + 1)
    })
  })

  it('shows the country as read-only text when the field is read-only', () => {
    render(<PhoneInput readOnly defaultValue="+442079460958" locale="en-GB" aria-label="Phone" />)
    expect(screen.queryByRole('combobox')).toBeNull()
    const country = screen.getByRole('textbox', { name: 'Country calling code' })
    expect((country as HTMLInputElement).readOnly).toBe(true)
    expect((country as HTMLInputElement).value).toContain('United Kingdom')
  })
})

/**
 * An agent sees one PhoneInput where a person sees one phone field, and sets and clears its
 * number through the member's own commit, as the spec's `agent` fence declares
 * (`design/components/phone-input.md`, Agent).
 */
describe('an agent', () => {
  it('sets a number with its calling code or under the shown country, and clears it', async () => {
    const bridge = createAgentBridge()
    try {
      const changes: string[] = []
      render(
        <PhoneInput
          defaultCountry="GB"
          locale="en-GB"
          onChange={(value) => changes.push(value)}
          aria-label="Phone"
        />,
      )
      const members = bridge.snapshot().members
      expect(members.map((member) => [member.member, member.name])).toEqual([
        ['PhoneInput', 'Phone'],
      ])
      const id = members[0]?.id
      expect(members[0]?.state).toMatchObject({ value: '', country: 'GB', readonly: false })
      const { results } = await bridge.act([
        { id, action: 'set', value: '+1 (415) 555-0132' },
        { id, action: 'set', value: '416 555 0132' },
        { id, action: 'clear' },
      ])
      expect(results).toMatchObject([
        {
          ok: true,
          changed: { value: { from: '', to: '+14155550132' }, country: { from: 'GB', to: 'US' } },
        },
        { ok: true, changed: { value: { from: '+14155550132', to: '+14165550132' } } },
        { ok: true, changed: { value: { from: '+14165550132', to: '' } } },
      ])
      expect(changes).toEqual(['+14155550132', '+14165550132', ''])
      expect(bridge.snapshot().members[0]?.state['country']).toBe('US')
    } finally {
      bridge.dispose()
    }
  })

  it('reports through a controlled caller, and refuses text it cannot read and a read-only field', async () => {
    const bridge = createAgentBridge()
    try {
      function Held() {
        const [value, setValue] = useState('+442079460958')
        return <PhoneInput value={value} onChange={setValue} locale="en-GB" aria-label="Held" />
      }
      render(
        <>
          <Held />
          <PhoneInput readOnly defaultValue="+442079460958" locale="en-GB" aria-label="Fixed" />
        </>,
      )
      const [held, fixed] = bridge.snapshot().members
      const moved = await bridge.act([{ id: held?.id, action: 'set', value: '020 7946 0959' }])
      expect(moved.results[0]).toMatchObject({
        ok: true,
        changed: { value: { from: '+442079460958', to: '+442079460959' } },
      })
      for (const [id, step, words] of [
        [held?.id, { action: 'set', value: 'call me' }, 'not a phone number'],
        [held?.id, { action: 'set', value: '+999 123' }, 'not a phone number'],
        [fixed?.id, { action: 'set', value: '+14155550132' }, 'read-only'],
        [fixed?.id, { action: 'clear' }, 'read-only'],
      ] as const) {
        const { results } = await bridge.act([{ id, ...step }])
        expect(results[0]).toMatchObject({
          ok: false,
          error: { code: 'failed', message: expect.stringContaining(words) },
        })
      }
      expect(bridge.snapshot().members.map((member) => member.state['value'])).toEqual([
        '+442079460959',
        '+442079460958',
      ])
    } finally {
      bridge.dispose()
    }
  })
})
