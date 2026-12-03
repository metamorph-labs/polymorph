import { citationRouteLaw } from '@polymorph/conformance/citation-route'

import { render } from '../mount'
import Citation from './Citation.svelte'

/**
 * Citation's routing seam in the Svelte shell (`design/components/citation.md` §Routing), as
 * `@polymorph/conformance/citation-route` states it for every web shell. A caller routes the mark
 * by passing `onNavigate`.
 */
citationRouteLaw({
  shell: 'Svelte',
  async mount(props) {
    await render(Citation, { ...props })
  },
})
