import { h } from 'vue'

import { testingHelpersLaw } from '@polymorph/conformance/testing-helpers'
import { toast } from '@polymorph/vue'

import { vueAdapter } from './conformance/vue'
import { Toast } from './index'
import { mount } from './mount'

/**
 * The testing entry's helpers against this vocabulary's members: the law is
 * `packages/conformance/src/testing-helpers.ts`.
 */

testingHelpersLaw({
  shell: 'Vue',
  adapter: vueAdapter,
  mountToasts: () => mount(() => h(Toast.Viewport)),
  raise: (title) => void toast({ title, durationMs: Number.POSITIVE_INFINITY }),
})
