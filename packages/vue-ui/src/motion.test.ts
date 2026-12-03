import { indicatorExitLaw } from '@polymorph/conformance/indicator-exit'
import { noticeMotionLaw } from '@polymorph/conformance/notice-motion'
import { springMarksLaw } from '@polymorph/conformance/spring-marks'

import { vueAdapter } from './conformance/vue'

/**
 * Motion the Vue shell's members play that the contract grammar cannot state, as
 * `@polymorph/conformance` states it for every web shell: a selection's indicator fades out
 * before it leaves, a dismissed Alert or Banner fades before it closes its row, an
 * ErrorSummary enters as the field errors it lists do, and a Switch's thumb and the Tabs rule
 * spring to each new place.
 */
indicatorExitLaw({ shell: 'Vue', adapter: vueAdapter })
noticeMotionLaw({ shell: 'Vue', adapter: vueAdapter })
springMarksLaw({ shell: 'Vue', adapter: vueAdapter })
