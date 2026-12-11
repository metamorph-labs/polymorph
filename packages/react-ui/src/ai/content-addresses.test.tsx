import { contentAddressLaw } from '@polymorph/conformance/content-addresses'

import { reactAdapter } from '../conformance/react'

/**
 * The addresses content writes, in the React shell: a cited source's link, a reply's links and
 * pictures, and a stored document's links, each drawn with addresses the engine's rule refuses,
 * as `@polymorph/conformance/content-addresses` states it for every web shell.
 */
contentAddressLaw({ shell: 'React', adapter: reactAdapter })
