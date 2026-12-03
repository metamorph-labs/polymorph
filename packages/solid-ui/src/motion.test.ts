import { departureLaw } from '@polymorph/conformance/departure'
import { indicatorExitLaw } from '@polymorph/conformance/indicator-exit'

import { solidAdapter } from './conformance/solid'

/**
 * Motion the Solid shell's members play that the contract grammar cannot state, as
 * `@polymorph/conformance` states it for every web shell: a selection's indicator fades out
 * before it leaves, and a dismissed Alert or Banner fades before it closes its row.
 */
indicatorExitLaw({ shell: 'Solid', adapter: solidAdapter })
departureLaw({ shell: 'Solid', adapter: solidAdapter })
