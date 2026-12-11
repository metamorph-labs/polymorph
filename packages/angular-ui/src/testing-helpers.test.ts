import { testingHelpersLaw } from '@polymorph/conformance/testing-helpers'
import { toast } from '@polymorph/angular'

import { angularAdapter } from './conformance/angular'
import { mountComponent } from './mount'
import { ToastViewport } from './overlays/ToastViewport'

/**
 * The testing entry's helpers against this vocabulary's members: the law is
 * `packages/conformance/src/testing-helpers.ts`.
 */

testingHelpersLaw({
  shell: 'Angular',
  adapter: angularAdapter,
  mountToasts: () => mountComponent(ToastViewport),
  raise: (title) => void toast({ title, durationMs: Number.POSITIVE_INFINITY }),
})
