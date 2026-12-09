import { afterEach, describe, expect, it, vi } from 'vitest'

import { followFormReset } from './field-focus'
import { followFieldset, followForm, inDisabledFieldset } from './fieldset'

/**
 * A member's ties to its form (`fieldset.ts`): the fieldsets around it and the form's reset. The
 * members here are plain DOM, and the form law (`@polymorph/conformance/form`) runs the same two
 * things on every member that holds a value.
 */

afterEach(() => {
  document.body.replaceChildren()
})

/** The markup as the body's content, and the element with `id="field"` in it. */
function page(html: string): HTMLElement {
  document.body.innerHTML = html
  return document.getElementById('field') as HTMLElement
}

/** One turn of the observer's queue, after which a change to an attribute has been heard. */
const heard = () => new Promise<void>((settle) => setTimeout(settle, 0))

describe('inDisabledFieldset', () => {
  it('holds inside a disabled fieldset, at any depth', () => {
    expect(
      inDisabledFieldset(page('<fieldset disabled><div><span id="field"></span></div></fieldset>')),
    ).toBe(true)
  })

  it('does not hold inside an enabled fieldset, or outside one', () => {
    expect(inDisabledFieldset(page('<fieldset><span id="field"></span></fieldset>'))).toBe(false)
    expect(inDisabledFieldset(page('<span id="field"></span>'))).toBe(false)
  })

  it('holds when an outer fieldset is disabled and the inner one is not', () => {
    expect(
      inDisabledFieldset(
        page('<fieldset disabled><fieldset><span id="field"></span></fieldset></fieldset>'),
      ),
    ).toBe(true)
  })

  it('does not hold in the first legend of the disabled fieldset, as for a native control', () => {
    const field = page('<fieldset disabled><legend><span id="field"></span></legend></fieldset>')
    expect(inDisabledFieldset(field)).toBe(false)
    // The browser's own reading of a native control in the same place.
    const native = document.createElement('input')
    field.append(native)
    expect(native.matches(':disabled')).toBe(false)
  })

  it('holds in a second legend, which the browser does not except', () => {
    const field = page(
      '<fieldset disabled><legend>Billing</legend><legend><span id="field"></span></legend></fieldset>',
    )
    expect(inDisabledFieldset(field)).toBe(true)
    const native = document.createElement('input')
    field.append(native)
    expect(native.matches(':disabled')).toBe(true)
  })

  it('holds in the legend of an inner fieldset when an outer one is disabled', () => {
    expect(
      inDisabledFieldset(
        page(
          '<fieldset disabled><fieldset disabled><legend><span id="field"></span></legend></fieldset></fieldset>',
        ),
      ),
    ).toBe(true)
  })
})

describe('followFieldset', () => {
  it('says where the member stands at the call, and again when a fieldset changes', async () => {
    const field = page('<fieldset><span id="field"></span></fieldset>')
    const fieldset = field.parentElement as HTMLFieldSetElement
    const said = vi.fn()
    const stop = followFieldset(field, said)
    expect(said.mock.calls).toEqual([[false]])

    fieldset.disabled = true
    await heard()
    expect(said.mock.calls).toEqual([[false], [true]])

    fieldset.disabled = false
    await heard()
    expect(said.mock.calls).toEqual([[false], [true], [false]])
    stop()
  })

  it('says nothing when another fieldset changes, or a control is disabled', async () => {
    const field = page(
      '<fieldset><span id="field"></span><input id="own" /></fieldset><fieldset id="other"></fieldset>',
    )
    const said = vi.fn()
    const stop = followFieldset(field, said)
    ;(document.getElementById('other') as HTMLFieldSetElement).disabled = true
    ;(document.getElementById('own') as HTMLInputElement).disabled = true
    await heard()
    expect(said.mock.calls).toEqual([[false]])
    stop()
  })

  it('says nothing after it is stopped', async () => {
    const field = page('<fieldset><span id="field"></span></fieldset>')
    const said = vi.fn()
    followFieldset(field, said)()
    ;(field.parentElement as HTMLFieldSetElement).disabled = true
    await heard()
    expect(said.mock.calls).toEqual([[false]])
  })

  it('reads the element a function names at each change, and reads none as enabled', async () => {
    const field = page(
      '<fieldset disabled><span id="field"></span></fieldset><fieldset id="other"></fieldset>',
    )
    let now: Element | null = null
    const said = vi.fn()
    const stop = followFieldset(() => now, said)
    expect(said.mock.calls).toEqual([[false]])

    // The member is drawn inside the disabled fieldset, and the next change of any fieldset reads it.
    now = field
    ;(document.getElementById('other') as HTMLFieldSetElement).disabled = true
    await heard()
    expect(said.mock.calls).toEqual([[false], [true]])
    stop()
  })

  it('serves every caller, and the callers left once one has stopped', async () => {
    const field = page('<fieldset><span id="field"></span><span id="second"></span></fieldset>')
    const fieldset = field.parentElement as HTMLFieldSetElement
    const first = vi.fn()
    const second = vi.fn()
    const stopFirst = followFieldset(field, first)
    const stopSecond = followFieldset(document.getElementById('second') as HTMLElement, second)

    fieldset.disabled = true
    await heard()
    expect(first.mock.calls).toEqual([[false], [true]])
    expect(second.mock.calls).toEqual([[false], [true]])

    stopFirst()
    fieldset.disabled = false
    await heard()
    expect(first.mock.calls).toEqual([[false], [true]])
    expect(second.mock.calls).toEqual([[false], [true], [false]])
    stopSecond()

    // A caller that starts after the last one stopped is served by a new observer.
    const third = vi.fn()
    const stopThird = followFieldset(field, third)
    fieldset.disabled = true
    await heard()
    expect(third.mock.calls).toEqual([[false], [true]])
    stopThird()
  })
})

describe('followFormReset', () => {
  it('runs when the form around the field resets, and not for another form', () => {
    const field = page('<form id="own"><span id="field"></span></form><form id="other"></form>')
    const reset = vi.fn()
    const stop = followFormReset(field, reset)
    ;(document.getElementById('other') as HTMLFormElement).reset()
    expect(reset).not.toHaveBeenCalled()
    ;(document.getElementById('own') as HTMLFormElement).reset()
    expect(reset).toHaveBeenCalledTimes(1)
    stop()
    ;(document.getElementById('own') as HTMLFormElement).reset()
    expect(reset).toHaveBeenCalledTimes(1)
  })

  it('reaches a field moved into a form after the call', () => {
    const field = page('<span id="field"></span><form id="later"></form>')
    const reset = vi.fn()
    const stop = followFormReset(field, reset)
    const form = document.getElementById('later') as HTMLFormElement
    form.reset()
    expect(reset).not.toHaveBeenCalled()
    form.append(field)
    form.reset()
    expect(reset).toHaveBeenCalledTimes(1)
    stop()
  })

  it('reads the element a function names when the form resets', () => {
    const field = page('<form id="own"><span id="field"></span></form>')
    let now: Element | null = null
    const reset = vi.fn()
    const stop = followFormReset(() => now, reset)
    const form = document.getElementById('own') as HTMLFormElement
    form.reset()
    expect(reset).not.toHaveBeenCalled()
    now = field
    form.reset()
    expect(reset).toHaveBeenCalledTimes(1)
    stop()
  })
})

describe('followForm', () => {
  it('follows both, and one call ends both', async () => {
    const field = page('<form><fieldset><span id="field"></span></fieldset></form>')
    const fieldset = field.parentElement as HTMLFieldSetElement
    const form = fieldset.parentElement as HTMLFormElement
    const disabled = vi.fn()
    const reset = vi.fn()
    const stop = followForm(field, { disabled, reset })

    fieldset.disabled = true
    await heard()
    form.reset()
    expect(disabled.mock.calls).toEqual([[false], [true]])
    expect(reset).toHaveBeenCalledTimes(1)

    stop()
    fieldset.disabled = false
    await heard()
    form.reset()
    expect(disabled.mock.calls).toEqual([[false], [true]])
    expect(reset).toHaveBeenCalledTimes(1)
  })

  it('follows only what it is given', () => {
    const field = page('<form><span id="field"></span></form>')
    const reset = vi.fn()
    const stop = followForm(field, { reset })
    ;(field.parentElement as HTMLFormElement).reset()
    expect(reset).toHaveBeenCalledTimes(1)
    stop()
    // With neither tie there is nothing to end, and the call still returns a function.
    expect(() => followForm(field, {})()).not.toThrow()
  })
})
