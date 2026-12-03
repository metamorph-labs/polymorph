import { citationRouteLaw } from '@polymorph/conformance/citation-route'

import { mount } from '../mount'
import Citation from './Citation'

/**
 * Citation's routing seam in the Solid shell (`design/components/citation.md` §Routing), as
 * `@polymorph/conformance/citation-route` states it for every web shell. A caller routes the mark
 * by passing `onNavigate`.
 */
citationRouteLaw({
  shell: 'Solid',
  async mount(props) {
    await mount(() => (
      <Citation index={props.index} source={props.source} onNavigate={props.onNavigate} />
    ))
  },
})
