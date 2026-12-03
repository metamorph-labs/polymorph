import { indicatorExitLaw } from '@polymorph/conformance/indicator-exit'

import { reactAdapter } from './conformance/react'

/**
 * Motion the React shell's members play that the contract grammar cannot state, as
 * `@polymorph/conformance` states it for every web shell: a selection's indicator fades out
 * before it leaves.
 */
indicatorExitLaw({ shell: 'React', adapter: reactAdapter })
