import { createSignal, Index } from 'solid-js'

import { autoHeightLaw } from '@polymorph/conformance/auto-height'

import { mount } from '../mount'
import AutoHeight from './AutoHeight'

/**
 * AutoHeight's motion in the Solid shell (`design/components/auto-height.md`), as
 * `@polymorph/conformance/auto-height` states it for every web shell.
 */
autoHeightLaw({
  shell: 'Solid',
  async mount(props) {
    const [held, setHeld] = createSignal(props)
    await mount(() => (
      <AutoHeight when={held().when}>
        <button type="button">Press</button>
        <Index each={held().rows}>
          {(height) => <div data-row="" style={{ height: `${height()}px` }} />}
        </Index>
      </AutoHeight>
    ))
    return {
      set(next) {
        setHeld((was) => ({ ...was, ...next }))
      },
    }
  },
})
