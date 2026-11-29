import { cardMediaLaw } from '@polymorph/conformance/card-media'

import { vueAdapter } from '../conformance/vue'

/**
 * Card in the Vue shell: its media (`design/components/card.md`, The media), as
 * `@polymorph/conformance/card-media` states it for every web shell.
 */
cardMediaLaw({ shell: 'Vue', adapter: vueAdapter })
