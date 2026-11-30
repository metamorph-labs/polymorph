import { timelineLaw } from '@polymorph/conformance/timeline'

import { elementsAdapter } from '../conformance/elements'

/**
 * Timeline as an element: an event that opens its detail or is picked
 * (`design/components/timeline.md`, The interactive event), as
 * `@polymorph/conformance/timeline` states it for every web shell. Each entry is mounted as
 * the page's markup, through the elements' adapter.
 */
timelineLaw({ shell: 'Elements', adapter: elementsAdapter })
