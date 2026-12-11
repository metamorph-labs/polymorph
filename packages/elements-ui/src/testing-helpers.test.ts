import { testingHelpersLaw } from '@polymorph/conformance/testing-helpers'
import { toast } from '@polymorph/elements'

import { elementsAdapter } from './conformance/elements'
import { mountElement } from './mount'
import './overlays/ToastViewport'

/**
 * The testing entry's helpers against this vocabulary's members: the law is
 * `packages/conformance/src/testing-helpers.ts`.
 */

testingHelpersLaw({
  shell: 'Elements',
  adapter: elementsAdapter,
  mountToasts: () => mountElement('poly-toast-viewport'),
  raise: (title) => void toast({ title, durationMs: Number.POSITIVE_INFINITY }),
})
