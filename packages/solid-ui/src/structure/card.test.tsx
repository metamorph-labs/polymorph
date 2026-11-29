import { cardMediaLaw } from '@polymorph/conformance/card-media'

import { solidAdapter } from '../conformance/solid'

/**
 * Card in the Solid shell: its media (`design/components/card.md`, The media), as
 * `@polymorph/conformance/card-media` states it for every web shell.
 */
cardMediaLaw({ shell: 'Solid', adapter: solidAdapter })
