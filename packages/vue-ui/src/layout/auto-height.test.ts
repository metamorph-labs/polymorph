import { h, nextTick, shallowReactive } from 'vue'

import { autoHeightLaw, type AutoHeightLawProps } from '@polymorph/conformance/auto-height'

import { mount } from '../mount'
import AutoHeight from './AutoHeight.vue'

/**
 * AutoHeight's motion in the Vue shell (`design/components/auto-height.md`), as
 * `@polymorph/conformance/auto-height` states it for every web shell. The props are shallow
 * state, as an application replaces its rows whole.
 */
autoHeightLaw({
  shell: 'Vue',
  async mount(props) {
    const held = shallowReactive<AutoHeightLawProps>({ ...props })
    await mount(() =>
      h(AutoHeight, { when: held.when }, () => [
        h('button', { type: 'button' }, 'Press'),
        ...held.rows.map((height, index) =>
          h('div', { key: index, 'data-row': '', style: { height: `${height}px` } }),
        ),
      ]),
    )
    return {
      set(next) {
        Object.assign(held, next)
        return nextTick()
      },
    }
  },
})
