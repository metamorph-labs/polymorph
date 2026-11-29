import { timelineLaw } from '@polymorph/conformance/timeline'

import { solidAdapter } from '../conformance/solid'

/**
 * Timeline in the Solid shell: an event that opens its detail or is picked
 * (`design/components/timeline.md`, The interactive event), as
 * `@polymorph/conformance/timeline` states it for every web shell.
 */
timelineLaw({ shell: 'Solid', adapter: solidAdapter })
