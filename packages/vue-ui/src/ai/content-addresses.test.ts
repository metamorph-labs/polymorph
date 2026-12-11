import { contentAddressLaw } from '@polymorph/conformance/content-addresses'

import { vueAdapter } from '../conformance/vue'

/**
 * The addresses content writes, in the Vue shell: a cited source's link, a reply's links and
 * pictures, and a stored document's links, each drawn with addresses the engine's rule refuses,
 * as `@polymorph/conformance/content-addresses` states it for every web shell.
 */
contentAddressLaw({ shell: 'Vue', adapter: vueAdapter })
