import { createApp, nextTick, type VNode } from 'vue'

import { expectWarnings } from '@polymorph/conformance/warnings'
import type { StateEntry } from '@polymorph/vue'

/**
 * Mounts a node for a test, the way an application mounts its root, and
 * remembers it so the test setup unmounts every one after each test.
 */
const mounted = new Set<() => void>()

let hosts = 0

export async function mount(
  render: () => VNode | null,
  within: HTMLElement = document.body,
): Promise<{ host: HTMLElement; unmount(): void }> {
  const host = document.createElement('div')
  // An id, so a pointer harness that addresses an element by a selector built
  // from its ancestors finds the host however portals come and go beside it.
  host.id = `vue-mount-${++hosts}`
  within.append(host)
  const app = createApp({ render })
  // Each app numbers `useId` from zero, so two apps on one page would give two
  // members one id, and a machine finds its parts by id. A prefix per mount
  // keeps them apart, as a page with several Vue apps must.
  app.config.idPrefix = `m${hosts}`
  app.mount(host)
  await nextTick()
  const unmount = () => {
    if (!mounted.delete(unmount)) return
    app.unmount()
    host.remove()
  }
  mounted.add(unmount)
  return { host, unmount }
}

/**
 * Mounts a states fixture entry, with the props a runner sets over the
 * fixture's own, as `mount` mounts a node. The test expects the development
 * warnings the entry declares (`@polymorph/conformance/warnings`).
 */
export function mountEntry(
  entry: StateEntry,
  overrides: Readonly<Record<string, unknown>> = {},
  within?: HTMLElement,
): Promise<{ host: HTMLElement; unmount(): void }> {
  expectWarnings(entry.warns)
  return mount(() => entry.render(overrides), within)
}

export function unmountAll(): void {
  for (const unmount of [...mounted]) unmount()
}
