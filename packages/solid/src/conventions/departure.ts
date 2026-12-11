import { createSignal, getOwner, onCleanup, type Accessor } from 'solid-js'

import { readMotionEnvironment, resolveBinding, type BindingName } from '@polymorph/engine/motion'

/*
 * This module is the only convention that reads the motion engine. It is a
 * module of its own so a build that splits the foundation by module (the
 * elements' no-build files) keeps the motion engine out of the chunk every
 * page loads: a page fetches it with the first member that departs or moves.
 */

/**
 * A departure that runs before a member hands control back to the caller:
 * Alert's ✕ plays the `collapse` exit, and the caller hears `dismiss` once it
 * has run, so the application owns the unmount. `start` sets `active`, waits
 * for the binding's runtime as the motion engine resolves it for the element,
 * and then calls `then`; it never calls it after the member has unmounted.
 */
export function useDeparture(
  element: Accessor<HTMLElement | null>,
  binding: BindingName,
): { readonly active: boolean; start(then: () => void): void } {
  let timer: ReturnType<typeof setTimeout> | undefined
  if (getOwner() !== null) onCleanup(() => clearTimeout(timer))
  const [active, setActive] = createSignal(false)
  return {
    get active() {
      return active()
    },
    start(then: () => void) {
      setActive(true)
      const resolved = resolveBinding(
        binding,
        readMotionEnvironment(element() ?? document.documentElement),
      )
      const runtime =
        resolved.kind === 'collapse' ? Math.max(resolved.sizeDurationMs, resolved.contentFadeMs) : 0
      clearTimeout(timer)
      if (runtime === 0) then()
      else timer = setTimeout(then, runtime)
    },
  }
}
