import { h } from 'vue'

import { reactionsLaw } from '@polymorph/conformance/reactions'

import { mount } from '../mount'
import Reactions from './Reactions.vue'

/**
 * What a Reactions row is, what a press and a choice report, and how it
 * draws, in the Vue shell (`design/components/reactions.md`), as
 * `@polymorph/conformance/reactions` states it for every web shell.
 */
reactionsLaw({
  shell: 'Vue',
  mount: (props) => mount(() => h(Reactions, props)),
})
