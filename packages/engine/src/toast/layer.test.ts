import { afterEach, describe, expect, it, vi } from 'vitest'

import { openToastLayer, toastEscape } from './layer'

/**
 * Where a toast viewport's layer sits. The viewports' own tests, through
 * `@polymorph/conformance/toast-modal`, check a toast under each framework's
 * Dialog and Drawer; these check the layer itself, with surfaces made by hand.
 */

const made: Element[] = []
const releases: (() => void)[] = []

afterEach(() => {
  for (const release of releases.splice(0)) release()
  for (const element of made.splice(0)) element.remove()
})

function open(): HTMLElement {
  let layer: HTMLElement | undefined
  releases.push(
    openToastLayer(undefined, (element) => {
      layer = element
    }),
  )
  if (layer === undefined) throw new Error('openToastLayer passed no layer')
  return layer
}

function surface(attributes: Record<string, string>): HTMLElement {
  const element = document.createElement('div')
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value)
  element.textContent = 'Edit ticket'
  document.body.append(element)
  made.push(element)
  return element
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('openToastLayer', () => {
  it('sits at the end of the body, shown in the top layer, while no surface is open', () => {
    const layer = open()
    expect(layer.parentElement).toBe(document.body)
    expect(layer.matches(':popover-open')).toBe(true)
    expect(layer.getAttribute('aria-live')).toBe('off')
  })

  it('moves into the topmost open surface, and back to the body when it closes', async () => {
    const layer = open()
    const below = surface({ 'aria-modal': 'true', 'data-state': 'open' })
    const above = surface({ 'aria-modal': 'true', 'data-state': 'open' })
    await settle()
    expect(layer.parentElement).toBe(above)
    expect(layer.matches(':popover-open')).toBe(true)
    above.setAttribute('data-state', 'closed')
    await settle()
    expect(layer.parentElement).toBe(below)
    below.remove()
    await settle()
    expect(layer.parentElement).toBe(document.body)
    expect(layer.matches(':popover-open')).toBe(true)
  })

  it('moves into a native dialog opened with showModal', async () => {
    const layer = open()
    const dialog = document.createElement('dialog')
    document.body.append(dialog)
    made.push(dialog)
    dialog.showModal()
    await settle()
    expect(layer.parentElement).toBe(dialog)
    dialog.close()
    await settle()
    expect(layer.parentElement).toBe(document.body)
  })

  it('leaves the document when its viewport lets it go', () => {
    const layer = open()
    releases.pop()?.()
    expect(layer.isConnected).toBe(false)
  })
})

describe('toastEscape', () => {
  /** A card in a layer, with a control of its own and content of the application's. */
  function card(layer: HTMLElement) {
    const item = document.createElement('li')
    item.setAttribute('data-member', 'toast')
    item.tabIndex = 0
    item.innerHTML =
      '<div><div data-toast-content=""><button>Retry</button></div></div><div><button>Dismiss</button></div>'
    layer.append(item)
    const [content, own] = [...item.querySelectorAll('button')] as HTMLButtonElement[]
    return { item, content: content as HTMLButtonElement, own: own as HTMLButtonElement }
  }

  function press(target: HTMLElement): { event: KeyboardEvent; surfaceHeard: boolean } {
    let surfaceHeard = false
    // A surface's layer hears Escape on the document, in the capture phase, and closes unless
    // the key's default is prevented.
    const layerOfSurface = (event: KeyboardEvent) => {
      surfaceHeard = !event.defaultPrevented
    }
    document.addEventListener('keydown', layerOfSurface, true)
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    document.removeEventListener('keydown', layerOfSurface, true)
    return { event, surfaceHeard }
  }

  it('takes an Escape on a card or its own control inside a surface, for the card', async () => {
    const layer = open()
    surface({ 'aria-modal': 'true' })
    await settle()
    const { item, own } = card(layer)
    for (const target of [item, own]) {
      const { event, surfaceHeard } = press(target)
      expect(surfaceHeard, 'the surface heard an Escape on the toast').toBe(false)
      expect(toastEscape(event)).toBe(true)
    }
  })

  it('leaves an Escape from a toast’s content, and every Escape outside a surface, as it was', async () => {
    const layer = open()
    const { item, content } = card(layer)
    const outside = press(item)
    expect(outside.surfaceHeard).toBe(true)
    expect(toastEscape(outside.event)).toBe(true)
    surface({ 'aria-modal': 'true' })
    await vi.waitFor(() => expect(layer.parentElement).not.toBe(document.body))
    const fromContent = press(content)
    expect(fromContent.surfaceHeard).toBe(true)
    const handled = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    handled.preventDefault()
    expect(toastEscape(handled)).toBe(false)
  })
})
