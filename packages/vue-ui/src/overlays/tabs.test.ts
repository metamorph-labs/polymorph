import { tabsIdsLaw } from '@polymorph/conformance/tabs-ids'
import { tabsOverflowLaw } from '@polymorph/conformance/tabs-overflow'

import { vueAdapter } from '../conformance/vue'

/*
 * A strip wider than its container (`design/components/tabs.md`, Overflow), as
 * `@polymorph/conformance/tabs-overflow` states it for every generated shell.
 */
tabsOverflowLaw({ shell: 'Vue', adapter: vueAdapter })

/**
 * The ids its tabs and panels name each other by, made from values that hold spaces, as
 * `@polymorph/conformance/tabs-ids` states it for every web shell.
 */
tabsIdsLaw({ shell: 'Vue', adapter: vueAdapter })
