import { departureLaw } from '@polymorph/conformance/departure'
import { indicatorExitLaw } from '@polymorph/conformance/indicator-exit'

import { elementsAdapter } from './conformance/elements'

/**
 * Motion the Elements shell's members play that the contract grammar cannot state, as
 * `@polymorph/conformance` states it for every web shell: a selection's indicator fades out
 * before it leaves, and a dismissed Alert or Banner fades before it closes its row.
 */
indicatorExitLaw({ shell: 'Elements', adapter: elementsAdapter })
departureLaw({ shell: 'Elements', adapter: elementsAdapter })
