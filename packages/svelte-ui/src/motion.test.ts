import { indicatorExitLaw } from '@polymorph/conformance/indicator-exit'
import { monthTravelLaw } from '@polymorph/conformance/month-travel'
import { noticeMotionLaw } from '@polymorph/conformance/notice-motion'
import { railFoldLaw } from '@polymorph/conformance/rail-fold'
import { springMarksLaw } from '@polymorph/conformance/spring-marks'

import { svelteAdapter } from './conformance/svelte'

/**
 * Motion the Svelte shell's members play that the contract grammar cannot state, as
 * `@polymorph/conformance` states it for every web shell: a selection's indicator fades out
 * before it leaves, a dismissed Alert or Banner fades before it closes its row, an
 * ErrorSummary enters as the field errors it lists do, a Switch's thumb and the Tabs rule
 * spring to each new place, a calendar's new month enters while the old one leaves at once,
 * and AppShell's rail folds and opens with its words fading before and after the column moves.
 */
indicatorExitLaw({ shell: 'Svelte', adapter: svelteAdapter })
noticeMotionLaw({ shell: 'Svelte', adapter: svelteAdapter })
springMarksLaw({ shell: 'Svelte', adapter: svelteAdapter })
monthTravelLaw({ shell: 'Svelte', adapter: svelteAdapter })
railFoldLaw({ shell: 'Svelte', adapter: svelteAdapter })
