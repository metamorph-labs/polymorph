import { reactionsLaw } from '@polymorph/conformance/reactions'

import { mountElement } from '../mount'
import './Reactions'

/**
 * What a Reactions row is, what a press and a choice report, and how it
 * draws, as `@polymorph/conformance/reactions` states it for every shell
 * (`design/components/reactions.md`). A row the law gives no `onToggle` has
 * no listener for its toggle event, so it is shown.
 */
reactionsLaw({
  shell: 'Elements',
  mount: (props) => mountElement('poly-reactions', props),
})
