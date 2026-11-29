import { cardMediaLaw } from '@polymorph/conformance/card-media'

import { angularAdapter } from '../conformance/angular'

/**
 * Card in the Angular shell: its media (`design/components/card.md`, The media), as
 * `@polymorph/conformance/card-media` states it for every web shell.
 */
cardMediaLaw({ shell: 'Angular', adapter: angularAdapter })
