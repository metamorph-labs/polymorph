import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { followFieldFocus, followFormReset } from './field-focus'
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

describe('followFieldFocus', () => {
  it('reports a leave once the code running now has finished, and none after it is stopped', async () => {
    const field = page('<div id="field"><input id="text" /></div><button id="away">Away</button>')
    const text = document.getElementById('text') as HTMLInputElement
    const left = vi.fn()
    text.focus()
    const stop = followFieldFocus(field, { entered: () => {}, left })
    text.blur()
    await Promise.resolve()
    expect(left).toHaveBeenCalledTimes(1)

    text.focus()
    text.blur()
    stop()
    await Promise.resolve()
    expect(left).toHaveBeenCalledTimes(1)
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

  it('resets nothing when a listener cancels the reset', () => {
    const field = page('<form><span id="field"></span></form>')
    const form = field.parentElement as HTMLFormElement
    const reset = vi.fn()
    const stop = followForm(field, { reset })
    const stopOld = followFormReset(field, reset)
    form.addEventListener('reset', (event) => event.preventDefault())
    form.reset()
    expect(reset).not.toHaveBeenCalled()
    stop()
    stopOld()
  })

  it('runs the outermost member only, of members drawn in each other', () => {
    const inner = page(
      '<form><div id="outer"><span id="field"></span></div><span id="beside"></span></form>',
    )
    const outer = document.getElementById('outer') as HTMLElement
    const beside = document.getElementById('beside') as HTMLElement
    const ran: string[] = []
    const stops = [
      followForm(inner, { reset: () => ran.push('inner') }),
      followForm(outer, { reset: () => ran.push('outer') }),
      followForm(beside, { reset: () => ran.push('beside') }),
    ]
    ;(outer.parentElement as HTMLFormElement).reset()
    expect(ran).toEqual(['outer', 'beside'])
    for (const stop of stops) stop()
  })

  it('keeps what a member wrote in its native fields through the reset of the browser', () => {
    const field = page(
      '<form><div id="field"><input id="text" /><input id="box" type="checkbox" />' +
        '<textarea id="area"></textarea><input id="secret" type="password" /></div>' +
        '<input id="free" /></form>',
    )
    const form = field.parentElement as HTMLFormElement
    const input = (id: string) => document.getElementById(id) as HTMLInputElement
    input('free').value = 'typed'
    // The member writes its first value as the event is heard, as Solid does.
    const stop = followForm(field, {
      reset: () => {
        input('text').value = '42'
        input('box').checked = true
        input('area').value = 'first'
        input('secret').value = 'first'
      },
    })
    form.reset()
    expect(input('text').value).toBe('42')
    expect(input('box').checked).toBe(true)
    expect(input('area').value).toBe('first')
    // A field of no member is the browser's to reset.
    expect(input('free').value).toBe('')
    // The place may be the field itself.
    input('free').value = 'typed'
    const stopFree = followForm(input('free'), { reset: () => (input('free').value = 'first') })
    form.reset()
    expect(input('free').value).toBe('first')
    stopFree()
    // A password is never written to an attribute, so the browser empties it.
    expect(input('secret').getAttribute('value')).toBeNull()
    stop()
  })

  it('writes no secret to an attribute, and puts each back through the property', async () => {
    const field = page(
      '<form><div id="field"><input id="password" type="password" />' +
        '<input id="code" autocomplete="one-time-code" />' +
        '<input id="card" autocomplete="billing cc-number" /></div></form>',
    )
    const form = field.parentElement as HTMLFormElement
    const ids = ['password', 'code', 'card']
    const input = (id: string) => document.getElementById(id) as HTMLInputElement
    const firsts = ['first-secret', '428051', '4242424242424242']
    // The member writes its first values as the event is heard, as Solid does.
    const stop = followForm(field, {
      reset: () => ids.forEach((id, at) => (input(id).value = firsts[at] as string)),
    })
    for (const id of ids) input(id).value = 'typed'
    form.reset()
    await new Promise<void>((settle) => setTimeout(settle, 0))
    expect(ids.map((id) => input(id).value)).toEqual(firsts)
    expect(ids.map((id) => input(id).getAttribute('value'))).toEqual([null, null, null])
    expect(form.outerHTML).not.toMatch(/first-secret|428051|4242424242424242/)
    stop()
  })

  it('keeps what a member draws in a microtask, for a reset a person presses', async () => {
    const field = page(
      '<form><div id="field"><input id="text" /></div><button type="reset">Reset</button></form>',
    )
    const form = field.parentElement as HTMLFormElement
    const text = document.getElementById('text') as HTMLInputElement
    // The member writes its first value in a microtask, as Vue, Svelte and React do. For a
    // press, the browser runs that microtask before it resets the form's controls.
    const stop = followForm(field, {
      reset: () => queueMicrotask(() => (text.value = '42')),
    })
    await userEvent.type(text, 'typed')
    await userEvent.click(form.querySelector('button') as HTMLButtonElement)
    expect(text.value).toBe('42')
    // What the person typed was never the field's default.
    text.value = 'typed again'
    form.reset()
    await Promise.resolve()
    expect(text.value).toBe('42')
    expect(text.getAttribute('value')).toBe('42')
    stop()
  })

  it('follows a form and a fieldset inside a shadow root', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const shadow = host.attachShadow({ mode: 'open' })
    shadow.innerHTML = '<form><fieldset><span id="field"></span></fieldset></form>'
    const field = shadow.getElementById('field') as HTMLElement
    const fieldset = field.parentElement as HTMLFieldSetElement
    const disabled = vi.fn()
    const reset = vi.fn()
    const stop = followForm(field, { disabled, reset })
    const stopOld = followFormReset(field, reset)

    fieldset.disabled = true
    await heard()
    expect(disabled.mock.calls).toEqual([[false], [true]])
    ;(fieldset.parentElement as HTMLFormElement).reset()
    expect(reset).toHaveBeenCalledTimes(2)
    stop()
    stopOld()
  })
})
