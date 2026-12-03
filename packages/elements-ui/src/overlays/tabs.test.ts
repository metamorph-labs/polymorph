import { tabsIdsLaw } from '@polymorph/conformance/tabs-ids'
import { tabsOverflowLaw } from '@polymorph/conformance/tabs-overflow'

import { elementsAdapter } from '../conformance/elements'

/**
 * A Tabs strip wider than its container (`design/components/tabs.md`,
 * Overflow), as `@polymorph/conformance/tabs-overflow` states it for every
 * generated shell, through the elements' adapter.
 */
tabsOverflowLaw({ shell: 'Elements', adapter: elementsAdapter })

/**
 * The ids its tabs and panels name each other by, made from values that hold spaces, as
 * `@polymorph/conformance/tabs-ids` states it for every web shell.
 */
tabsIdsLaw({ shell: 'Elements', adapter: elementsAdapter })
