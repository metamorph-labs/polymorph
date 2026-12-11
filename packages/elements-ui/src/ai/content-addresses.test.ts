import { contentAddressLaw } from '@polymorph/conformance/content-addresses'

import { elementsAdapter } from '../conformance/elements'

/**
 * The addresses content writes, in the Elements shell: a cited source's link, a reply's links and
 * pictures, and a stored document's links, each drawn with addresses the engine's rule refuses,
 * as `@polymorph/conformance/content-addresses` states it for every web shell.
 */
contentAddressLaw({ shell: 'Elements', adapter: elementsAdapter })
