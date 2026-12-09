import { cleanup, render, screen } from '@testing-library/react'
import { useRef, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useFormControl, useFormReset } from './form'

/**
 * Tests `useFormControl` in isolation, on a control of its own. The form law
 * (`@polymorph/conformance/form`) runs the same two things on every member that holds a value.
 */

afterEach(cleanup)

interface ProbeProps {
  disabled?: boolean
  /** Hears each reset with the count the control holds at that moment. */
  onReset?: (count: number) => void
  /** Draws the control's root as a `<div>` while true, so the hook's element changes between draws. */
  boxed?: boolean
}

/** A control that counts its presses, says when it is disabled and puts the count back on a reset. */
function Probe({ disabled: disabledProp = false, onReset, boxed = false }: ProbeProps) {
  const rootRef = useRef<HTMLElement>(null)
  const [count, setCount] = useState(0)
  const disabled =
    useFormControl(rootRef, () => {
      onReset?.(count)
      setCount(0)
    }) || disabledProp
  const content = (
    <button type="button" disabled={disabled} onClick={() => setCount(count + 1)}>
      Pressed {count}
    </button>
  )
  return boxed ? (
    <div ref={rootRef as React.RefObject<HTMLDivElement>} data-disabled={disabled ? '' : undefined}>
      {content}
    </div>
  ) : (
    <span
      ref={rootRef as React.RefObject<HTMLSpanElement>}
      data-disabled={disabled ? '' : undefined}
    >
      {content}
    </span>
  )
}

const root = () => screen.getByRole('button', { hidden: true }).parentElement as HTMLElement

describe('a disabled fieldset', () => {
  it('disables the control it holds from its first draw', () => {
    render(
      <fieldset disabled>
        <Probe />
      </fieldset>,
    )
    expect(root().hasAttribute('data-disabled')).toBe(true)
  })

  it('disables the control when it is disabled later, and lets it go when enabled', async () => {
    const { container } = render(
      <fieldset>
        <Probe />
      </fieldset>,
    )
    const fieldset = container.querySelector('fieldset') as HTMLFieldSetElement
    expect(root().hasAttribute('data-disabled')).toBe(false)

    fieldset.disabled = true
    await vi.waitFor(() => expect(root().hasAttribute('data-disabled')).toBe(true))

    fieldset.disabled = false
    await vi.waitFor(() => expect(root().hasAttribute('data-disabled')).toBe(false))
  })

  it('adds to the prop: a control disabled by its prop stays so in an enabled fieldset', () => {
    render(
      <fieldset>
        <Probe disabled />
      </fieldset>,
    )
    expect(root().hasAttribute('data-disabled')).toBe(true)
  })

  it('reads the root the control has now, after it drew another element', async () => {
    const { container, rerender } = render(
      <fieldset>
        <Probe />
      </fieldset>,
    )
    rerender(
      <fieldset>
        <Probe boxed />
      </fieldset>,
    )
    expect(root().tagName).toBe('DIV')
    ;(container.querySelector('fieldset') as HTMLFieldSetElement).disabled = true
    await vi.waitFor(() => expect(root().hasAttribute('data-disabled')).toBe(true))
  })
})

describe('a form reset', () => {
  it('runs the reset the control gave at its last draw', async () => {
    const onReset = vi.fn()
    const { container } = render(
      <form>
        <Probe onReset={onReset} />
      </form>,
    )
    const button = screen.getByRole('button')
    button.click()
    await vi.waitFor(() => expect(button.textContent).toBe('Pressed 1'))
    button.click()
    await vi.waitFor(() => expect(button.textContent).toBe('Pressed 2'))
    ;(container.querySelector('form') as HTMLFormElement).reset()
    // The reset read the count of the last draw, not of the first.
    expect(onReset.mock.calls).toEqual([[2]])
    await vi.waitFor(() => expect(button.textContent).toBe('Pressed 0'))
  })

  it('does not run for a form the control is not in, or once the control has left the page', () => {
    const onReset = vi.fn()
    const { container, unmount } = render(
      <>
        <form id="own">
          <Probe onReset={onReset} />
        </form>
        <form id="other" />
      </>,
    )
    const own = container.querySelector('#own') as HTMLFormElement
    ;(container.querySelector('#other') as HTMLFormElement).reset()
    expect(onReset).not.toHaveBeenCalled()
    unmount()
    document.body.append(own)
    own.reset()
    own.remove()
    expect(onReset).not.toHaveBeenCalled()
  })

  it('leaves the reset to the field a wrapper draws, when the wrapper gives none', () => {
    const inner = vi.fn()
    function Field() {
      const ref = useRef<HTMLSpanElement>(null)
      useFormControl(ref, inner)
      return <span ref={ref} />
    }
    function Wrapper({ reset }: { reset?: () => void }) {
      const ref = useRef<HTMLDivElement>(null)
      useFormControl(ref, reset)
      return (
        <div ref={ref}>
          <Field />
        </div>
      )
    }
    const outer = vi.fn()
    const { container, rerender } = render(
      <form>
        <Wrapper />
      </form>,
    )
    const form = container.querySelector('form') as HTMLFormElement
    form.reset()
    expect(inner).toHaveBeenCalledTimes(1)
    // A wrapper that resets holds its field's value, so its reset is the only one run.
    rerender(
      <form>
        <Wrapper reset={outer} />
      </form>,
    )
    form.reset()
    expect(outer).toHaveBeenCalledTimes(1)
    expect(inner).toHaveBeenCalledTimes(1)
  })

  it('runs the reset given to useFormReset, read at its last draw', async () => {
    const onReset = vi.fn()
    function Late() {
      const ref = useRef<HTMLButtonElement>(null)
      const disabled = useFormControl(ref)
      const [count, setCount] = useState(0)
      useFormReset(ref, () => {
        onReset(count)
        setCount(0)
      })
      return (
        <button ref={ref} type="button" disabled={disabled} onClick={() => setCount(count + 1)}>
          Pressed {count}
        </button>
      )
    }
    const { container } = render(
      <form>
        <Late />
      </form>,
    )
    const button = screen.getByRole('button')
    button.click()
    await vi.waitFor(() => expect(button.textContent).toBe('Pressed 1'))
    ;(container.querySelector('form') as HTMLFormElement).reset()
    expect(onReset.mock.calls).toEqual([[1]])
    await vi.waitFor(() => expect(button.textContent).toBe('Pressed 0'))
  })
})
