import { cardMediaLaw } from '@polymorph/conformance/card-media'

import { elementsAdapter } from '../conformance/elements'

/**
 * Card as an element: its media (`design/components/card.md`, The media), as
 * `@polymorph/conformance/card-media` states it for every web shell. Each entry is mounted as
 * the page's markup, through the elements' adapter.
 */
cardMediaLaw({ shell: 'Elements', adapter: elementsAdapter })
