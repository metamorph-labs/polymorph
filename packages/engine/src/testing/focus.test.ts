import { afterEach, describe, expect, it } from 'vitest'

import { focusAfter } from '../testing'

/**
 * `focusAfter` as a screen test calls it: an action, then where focus settled, or a failure when
 * it settled on the document's body.
 */

afterEach(() => {
  document.body.replaceChildren()
})

/** A button with a label, in the page. */
function button(label: string): HTMLButtonElement {
  const element = document.createElement('button')
  element.textContent = label
  document.body.append(element)
  return element
}

describe('focusAfter', () => {
  it('returns the element focus moved to', async () => {
    const remove = button('Remove member')
    const list = document.createElement('ul')
    list.tabIndex = -1
    list.setAttribute('aria-label', 'Team')
    document.body.append(list)
    remove.focus()

    const focused = await focusAfter(() => {
      remove.remove()
      list.focus()
    })

    expect(focused).toBe(list)
  })

  it('waits for focus that a member gives back after its exit', async () => {
    const trigger = button('Open filters')
    const close = button('Close')
    close.focus()

    const focused = await focusAfter(() => {
      close.remove()
      setTimeout(() => trigger.focus(), 120)
    })

    expect(focused).toBe(trigger)
  })

  it('fails when the element that had focus leaves the page and nothing takes its place', async () => {
    const remove = button('Delete draft')
    remove.focus()

    await expect(focusAfter(() => remove.remove(), { timeout: 100 })).rejects.toThrow(
      "Focus was lost: 100ms after the action, focus is on the document's <body>, where a " +
        'keyboard user starts again from the top of the page. Before the action it was on ' +
        'button "Delete draft".',
    )
  })

  it('fails when a step replaces the field that had focus and moves focus nowhere', async () => {
    const step = document.createElement('section')
    const phone = document.createElement('input')
    phone.setAttribute('aria-label', 'Phone number')
    step.append(phone)
    document.body.append(step)
    phone.focus()

    await expect(
      focusAfter(
        () => {
          const code = document.createElement('input')
          code.setAttribute('aria-label', 'Code')
          step.replaceChildren(code)
        },
        { timeout: 100 },
      ),
    ).rejects.toThrow('Before the action it was on input "Phone number".')
  })
})
