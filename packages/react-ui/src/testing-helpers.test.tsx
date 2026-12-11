import { render } from '@testing-library/react'

import { testingHelpersLaw } from '@polymorph/conformance/testing-helpers'

import { reactAdapter } from './conformance/react'
import { Toaster } from './overlays/Toaster'
import { toast } from './overlays/toast-store'

/**
 * The testing entry's helpers against this vocabulary's members: the law is
 * `packages/conformance/src/testing-helpers.ts`.
 */

testingHelpersLaw({
  shell: 'React',
  adapter: reactAdapter,
  mountToasts: async () => render(<Toaster />),
  raise: (title) => void toast({ title, durationMs: Number.POSITIVE_INFINITY }),
})
