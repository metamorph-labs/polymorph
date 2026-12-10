import { tick } from 'svelte'

import { autoHeightLaw } from '@polymorph/conformance/auto-height'

import { render } from '../mount'
import AutoHeightHarness from '../testing/AutoHeightHarness.svelte'
import { liveRaw } from '../testing/live.svelte'

/**
 * AutoHeight's motion in the Svelte shell (`design/components/auto-height.md`), as
 * `@polymorph/conformance/auto-height` states it for every web shell. The props are raw state,
 * as an application replaces its rows whole.
 */
autoHeightLaw({
  shell: 'Svelte',
  async mount(props) {
    const held = liveRaw({ ...props })
    await render(AutoHeightHarness, held)
    return {
      set(next) {
        Object.assign(held, next)
        return tick()
      },
    }
  },
})
