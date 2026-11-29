import { timelineLaw } from '@polymorph/conformance/timeline'

import { vueAdapter } from '../conformance/vue'

/**
 * Timeline in the Vue shell: an event that opens its detail or is picked
 * (`design/components/timeline.md`, The interactive event), as
 * `@polymorph/conformance/timeline` states it for every web shell.
 */
timelineLaw({ shell: 'Vue', adapter: vueAdapter })
