import { indicatorExitLaw } from '@polymorph/conformance/indicator-exit'

import { angularAdapter } from './conformance/angular'

/**
 * Motion the Angular shell's members play that the contract grammar cannot state, as
 * `@polymorph/conformance` states it for every web shell: a selection's indicator fades out
 * before it leaves.
 */
indicatorExitLaw({ shell: 'Angular', adapter: angularAdapter })
