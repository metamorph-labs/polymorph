import { citationRouteLaw } from '@polymorph/conformance/citation-route'

import { mountElement } from '../mount'
import './Citation'

/**
 * Citation's routing seam as an element (`design/components/citation.md` §Routing), as
 * `@polymorph/conformance/citation-route` states it for every web shell. A page routes the mark
 * by listening for `poly-navigate`.
 */
citationRouteLaw({
  shell: 'Elements',
  async mount(props) {
    await mountElement('poly-citation', { ...props })
  },
})
