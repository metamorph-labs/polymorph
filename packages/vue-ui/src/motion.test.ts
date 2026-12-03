import { indicatorExitLaw } from '@polymorph/conformance/indicator-exit'
import { monthTravelLaw } from '@polymorph/conformance/month-travel'
import { noticeMotionLaw } from '@polymorph/conformance/notice-motion'
import { springMarksLaw } from '@polymorph/conformance/spring-marks'

import { vueAdapter } from './conformance/vue'

/**
 * Motion the Vue shell's members play that the contract grammar cannot state, as
 * `@polymorph/conformance` states it for every web shell: a selection's indicator fades out
 * before it leaves, a dismissed Alert or Banner fades before it closes its row, an
 * ErrorSummary enters as the field errors it lists do, a Switch's thumb and the Tabs rule
 * spring to each new place, and a calendar's new month enters while the old one leaves at once.
 */
indicatorExitLaw({ shell: 'Vue', adapter: vueAdapter })
noticeMotionLaw({ shell: 'Vue', adapter: vueAdapter })
springMarksLaw({ shell: 'Vue', adapter: vueAdapter })
monthTravelLaw({ shell: 'Vue', adapter: vueAdapter })
