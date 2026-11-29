import { cardMediaLaw } from '@polymorph/conformance/card-media'

import { svelteAdapter } from '../conformance/svelte'

/**
 * Card in the Svelte shell: its media (`design/components/card.md`, The media), as
 * `@polymorph/conformance/card-media` states it for every web shell.
 */
cardMediaLaw({ shell: 'Svelte', adapter: svelteAdapter })
