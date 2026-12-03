'use client'

import { composingKey } from '../conventions/composition'

/**
 * Where a toast viewport is drawn (`design/components/toast.md`, A11y), for every framework's
 * viewport.
 *
 * A modal surface, such as a Dialog, a Drawer or a native `<dialog>` opened with `showModal()`,
 * hides everything outside itself from assistive technology and keeps focus inside itself. A
 * viewport beside it is hidden with the page and out of reach of the keyboard, so a toast raised
 * while the surface is open could be neither read nor acted on. So each viewport draws its region
 * in a layer of its own, which this module keeps at the end of the topmost open modal surface
 * while one is open, and at the end of the document's body while none is. Inside the surface a
 * toast is in the accessibility tree, F8 and Tab reach it, and a press on it is a press inside the
 * surface. The page behind the surface stays hidden.
 *
 * The layer is a manual popover, so it is drawn in the top layer: above the surface and outside
 * its box, whatever the surface's transform, filter or overflow. The viewport passes its recipe's
 * class, which takes the browser's own popover box away. The layer carries `aria-live="off"`,
 * which announces nothing (the viewport's own live regions do), because the modal layers of Radix
 * and Zag leave an element with `aria-live` visible: a surface that opens hides no layer in the
 * moment before the layer moves into it.
 *
 * Inside a surface, an Escape pressed on a card or on one of the card's own controls is the
 * card's. The surface's layer hears Escape on the document in the capture phase, before the card,
 * and closes unless the key's default is prevented. So the key is taken on the window, which it
 * reaches first, and the card acts on it (`toastEscape`): the card is dismissed and the surface
 * stays open. An Escape from a toast's content is the content's, as it is outside a surface.
 *
 * Nothing runs on a server, and no layer exists until a viewport mounts.
 */

/** An open modal surface a member draws. A closing one is `data-state="closed"` while it leaves. */
const SURFACE = '[aria-modal="true"]:not([data-state="closed"]):not([hidden])'

/** The same, with a native dialog opened with `showModal()`, where the browser knows `:modal`. */
const SURFACES = `${SURFACE}, dialog:modal`

/** The layers of the mounted viewports. */
const layers = new Set<HTMLElement>()

/** The Escapes a layer has taken for a card, which the card acts on although their default is prevented. */
const claimed = new WeakSet<Event>()

let observer: MutationObserver | undefined

/** The topmost open modal surface: the last in the document, because one opened over another follows it. */
function topSurface(top: Document): Element | undefined {
  let found: NodeListOf<Element>
  try {
    found = top.querySelectorAll(SURFACES)
  } catch {
    found = top.querySelectorAll(SURFACE)
  }
  for (let at = found.length - 1; at >= 0; at -= 1) {
    const surface = found[at] as Element
    // A surface inside a layer is a toast's content, and a surface with no box is not shown.
    if (surface.closest('[data-toast-layer]') === null && surface.getClientRects().length > 0)
      return surface
  }
  return undefined
}

/** Moves a layer to where it belongs now, and shows it in the top layer. */
function place(layer: HTMLElement): void {
  const top = layer.ownerDocument
  const host = topSurface(top) ?? top.body
  if (layer.parentNode !== host) host.append(layer)
  // Leaving the document hides a popover, so a layer that moved is shown again.
  if (typeof layer.showPopover === 'function' && !layer.matches(':popover-open')) {
    try {
      layer.showPopover()
    } catch {
      // A layer that is not in the document yet is shown when it is placed again.
    }
  }
}

function claim(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented || composingKey(event)) return
  const target = event.target
  if (!(target instanceof Element)) return
  const layer = target.closest<HTMLElement>('[data-toast-layer]')
  if (layer === null || !layers.has(layer) || layer.parentNode === layer.ownerDocument.body) return
  if (target.closest('[data-member="toast"]') === null) return
  if (target.closest('[data-toast-content]') !== null) return
  event.preventDefault()
  claimed.add(event)
}

function follow(top: Document): void {
  if (observer !== undefined) return
  // A surface opens and closes by being added or removed, or by one of these attributes.
  observer = new MutationObserver(() => {
    for (const layer of layers) place(layer)
  })
  observer.observe(top.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-modal', 'data-state', 'hidden', 'open'],
  })
  top.defaultView?.addEventListener('keydown', claim, true)
}

function unfollow(top: Document): void {
  observer?.disconnect()
  observer = undefined
  top.defaultView?.removeEventListener('keydown', claim, true)
}

/**
 * Makes a layer for a viewport, wearing `className`, places it, and passes it to `open`, which
 * draws the viewport's region into it. Returns the function that takes the layer away, which the
 * viewport calls as it unmounts.
 */
export function openToastLayer(
  className: string | undefined,
  open: (layer: HTMLElement) => void,
): () => void {
  if (typeof document === 'undefined') return () => undefined
  const top = document
  const layer = top.createElement('div')
  layer.setAttribute('data-toast-layer', '')
  layer.setAttribute('aria-live', 'off')
  if (className) layer.className = className
  if (typeof layer.showPopover === 'function') layer.popover = 'manual'
  layers.add(layer)
  follow(top)
  place(layer)
  open(layer)
  return () => {
    layers.delete(layer)
    layer.remove()
    if (layers.size === 0) unfollow(top)
  }
}

/**
 * Whether a key is an Escape a card acts on: one no input method is handling, and whose default
 * nothing has prevented, unless a layer inside a modal surface prevented it for the card. A React
 * card passes the native event (`event.nativeEvent`).
 */
export function toastEscape(event: KeyboardEvent): boolean {
  return (
    event.key === 'Escape' &&
    !composingKey(event) &&
    (!event.defaultPrevented || claimed.has(event))
  )
}
