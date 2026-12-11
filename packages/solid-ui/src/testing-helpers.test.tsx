import { testingHelpersLaw } from '@polymorph/conformance/testing-helpers'
import { toast } from '@polymorph/solid'

import { solidAdapter } from './conformance/solid'
import { Toast } from './index'
import { mount } from './mount'

/**
 * The testing entry's helpers against this vocabulary's members: the law is
 * `packages/conformance/src/testing-helpers.ts`.
 */

testingHelpersLaw({
  shell: 'Solid',
  adapter: solidAdapter,
  mountToasts: () => mount(() => <Toast.Viewport />),
  raise: (title) => void toast({ title, durationMs: Number.POSITIVE_INFINITY }),
})
