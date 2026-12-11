import { testingHelpersLaw } from '@polymorph/conformance/testing-helpers'
import { toast } from '@polymorph/svelte'

import { svelteAdapter } from './conformance/svelte'
import { render } from './mount'
import ToastViewport from './overlays/ToastViewport.svelte'

/**
 * The testing entry's helpers against this vocabulary's members: the law is
 * `packages/conformance/src/testing-helpers.ts`.
 */

testingHelpersLaw({
  shell: 'Svelte',
  adapter: svelteAdapter,
  mountToasts: () => render(ToastViewport, {}),
  raise: (title) => void toast({ title, durationMs: Number.POSITIVE_INFINITY }),
})
