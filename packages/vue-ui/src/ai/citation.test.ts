import { h } from 'vue'

import { citationRouteLaw } from '@polymorph/conformance/citation-route'

import { mount } from '../mount'
import Citation from './Citation.vue'

/**
 * Citation's routing seam in the Vue shell (`design/components/citation.md` §Routing), as
 * `@polymorph/conformance/citation-route` states it for every web shell. A caller routes the mark
 * by listening for `navigate`.
 */
citationRouteLaw({
  shell: 'Vue',
  async mount(props) {
    await mount(() => h(Citation, { ...props }))
  },
})
