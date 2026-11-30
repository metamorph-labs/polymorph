import { timelineLaw } from '@polymorph/conformance/timeline'

import { svelteAdapter } from '../conformance/svelte'

/**
 * Timeline in the Svelte shell: an event that opens its detail or is picked
 * (`design/components/timeline.md`, The interactive event), as
 * `@polymorph/conformance/timeline` states it for every web shell.
 */
timelineLaw({ shell: 'Svelte', adapter: svelteAdapter })
