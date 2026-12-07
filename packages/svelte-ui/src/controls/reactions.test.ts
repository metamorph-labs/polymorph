import { reactionsLaw } from '@polymorph/conformance/reactions'

import { render } from '../mount'
import Reactions from './Reactions.svelte'

/**
 * What a Reactions row is, what a press and a choice report, and how it
 * draws, in the Svelte shell (`design/components/reactions.md`), as
 * `@polymorph/conformance/reactions` states it for every web shell.
 */
reactionsLaw({
  shell: 'Svelte',
  mount: (props) => render(Reactions, props),
})
