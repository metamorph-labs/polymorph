import { afterEach, describe, expect, it, vi } from 'vitest'

import { watchArchetypeInPage } from './dev'
import { followSheetField, holdSheetKeyboard } from './sheet-field'

/**
 * The phone sheet's field and keyboard, against the window the test runs in. A
 * virtual keyboard is a stub of `visualViewport` that is shorter than the
 * window, because no engine here has a keyboard to open.
 */

const realViewport = Object.getOwnPropertyDescriptor(window, 'visualViewport')

afterEach(() => {
  vi.restoreAllMocks()
  if (realViewport === undefined) delete (window as { visualViewport?: unknown }).visualViewport
  else Object.defineProperty(window, 'visualViewport', realViewport)
  document.body.replaceChildren()
})

/** The part of the window a person sees is `seen` tall, as with a virtual keyboard open. */
function keyboardOpen(seen: number): EventTarget {
  const fake = Object.assign(new EventTarget(), {
    offsetLeft: 0,
    offsetTop: 0,
    width: document.documentElement.clientWidth,
    height: seen,
    pageLeft: 0,
    pageTop: 0,
    scale: 1,
  })
  Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => fake })
  return fake
}

/** A field at the top of the page holding an input and a button, and a sheet's positioner. */
function sheet(): {
  field: HTMLElement
  input: HTMLInputElement
  button: HTMLButtonElement
  positioner: HTMLElement
} {
  const field = document.createElement('div')
  field.style.cssText = 'position: absolute; top: 0; left: 0; width: 300px; height: 40px'
  const input = document.createElement('input')
  const button = document.createElement('button')
  field.append(input, button)
  const positioner = document.createElement('div')
  positioner.style.cssText = 'position: fixed; --pm-sheet-gap: 8px'
  const row = document.createElement('div')
  row.id = 'row'
  row.tabIndex = -1
  positioner.append(row)
  document.body.append(field, positioner)
  return { field, input, button, positioner }
}

const press = (target: Element) => {
  target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  target.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
}

const nextTask = () => new Promise((done) => setTimeout(done))

describe('holdSheetKeyboard', () => {
  it('holds the keyboard until a second press on the focused field, and restores the input after', () => {
    const { field, input } = sheet()
    input.setAttribute('inputmode', 'numeric')
    const stop = holdSheetKeyboard(field, input)
    expect(input.getAttribute('inputmode')).toBe('none')

    input.focus()
    press(input)
    expect(input.getAttribute('inputmode')).toBe('numeric')

    stop()
    expect(input.getAttribute('inputmode')).toBe('numeric')
  })

  it('reads the first press, which focuses the input, as opening and not typing', () => {
    const { field, input } = sheet()
    holdSheetKeyboard(field, input)
    input.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    input.focus()
    input.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    expect(input.getAttribute('inputmode')).toBe('none')
  })

  it("leaves the field's own buttons to their presses", () => {
    const { field, input, button } = sheet()
    holdSheetKeyboard(field, input)
    input.focus()
    press(button)
    expect(input.getAttribute('inputmode')).toBe('none')
  })

  it('holds the keyboard again once focus has left, and not while focus comes back', async () => {
    const { field, input, button } = sheet()
    holdSheetKeyboard(field, input)
    input.focus()
    press(input)
    expect(input.hasAttribute('inputmode')).toBe(false)

    button.focus()
    input.focus()
    await nextTask()
    expect(input.hasAttribute('inputmode')).toBe(false)

    button.focus()
    await nextTask()
    expect(input.getAttribute('inputmode')).toBe('none')
  })

  it('counts an input that already has focus as typing', () => {
    const { field, input } = sheet()
    input.focus()
    holdSheetKeyboard(field, input)
    expect(input.hasAttribute('inputmode')).toBe(false)
  })
})

describe('followSheetField', () => {
  it('starts the sheet under the field and ends it at the bottom of the window', () => {
    const { field, positioner } = sheet()
    followSheetField(field, positioner)
    expect(positioner.style.getPropertyValue('--pm-sheet-top')).toBe('48px')
    expect(positioner.style.getPropertyValue('--pm-sheet-bottom')).toBe('0px')
  })

  it('ends the sheet at the top of a keyboard, and follows it as it rises', () => {
    const { field, positioner } = sheet()
    const visual = keyboardOpen(document.documentElement.clientHeight)
    followSheetField(field, positioner)
    expect(positioner.style.getPropertyValue('--pm-sheet-bottom')).toBe('0px')
    Object.assign(visual, { height: 300 })
    visual.dispatchEvent(new Event('resize'))
    const below = document.documentElement.clientHeight - 300
    expect(positioner.style.getPropertyValue('--pm-sheet-bottom')).toBe(`${below}px`)
  })

  it('gives focus that a row takes back to the input', () => {
    const { field, input, positioner } = sheet()
    followSheetField(field, positioner)
    input.focus()
    positioner.querySelector<HTMLElement>('#row')?.focus()
    expect(document.activeElement).toBe(input)
  })

  it('stops following and removes its lengths', () => {
    const { field, input, positioner } = sheet()
    const stop = followSheetField(field, positioner)
    stop()
    expect(positioner.style.getPropertyValue('--pm-sheet-top')).toBe('')
    positioner.querySelector<HTMLElement>('#row')?.focus()
    expect(document.activeElement).not.toBe(input)
  })
})

describe('watchArchetypeInPage', () => {
  const archetype = (member: string) => {
    const element = document.createElement('div')
    element.setAttribute('data-member', member)
    return element
  }

  it('warns once for each page archetype in the page surface, one drawn later too', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const page = document.createElement('div')
    page.append(archetype('form-page'))
    document.body.append(page)
    const stop = watchArchetypeInPage(page)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]?.[0]).toContain('holds a FormPage')

    page.append(document.createElement('span'))
    const list = archetype('list-page')
    page.append(list)
    await nextTask()
    expect(warn).toHaveBeenCalledTimes(2)
    expect(warn.mock.calls[1]?.[0]).toContain('holds a ListPage')

    stop()
    list.remove()
    page.append(archetype('list-page'))
    await nextTask()
    expect(warn).toHaveBeenCalledTimes(2)
  })

  it('says nothing for a shell with no page surface, or a surface of controls', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    watchArchetypeInPage(null)
    const page = document.createElement('div')
    page.append(archetype('button'))
    watchArchetypeInPage(page)
    expect(warn).not.toHaveBeenCalled()
  })
})
