import { timelineLaw } from '@polymorph/conformance/timeline'

import { angularAdapter } from '../conformance/angular'

/**
 * Timeline in the Angular shell: an event that opens its detail or is picked
 * (`design/components/timeline.md`, The interactive event), as
 * `@polymorph/conformance/timeline` states it for every web shell.
 */
timelineLaw({ shell: 'Angular', adapter: angularAdapter })
