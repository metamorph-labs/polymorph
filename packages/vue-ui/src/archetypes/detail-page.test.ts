import { detailPageAsideLaw } from '@polymorph/conformance/detail-page-aside'
import { detailPageMediaLaw } from '@polymorph/conformance/detail-page-media'

import { vueAdapter } from '../conformance/vue'

/**
 * DetailPage in the Vue shell: the aside that stays in view
 * (`design/archetypes/detail-page.md`, The aside that stays in view), as
 * `@polymorph/conformance/detail-page-aside` states it for every web shell.
 */
detailPageAsideLaw({ shell: 'Vue', adapter: vueAdapter })

/** The page's picture (`design/archetypes/detail-page.md`), as `@polymorph/conformance/detail-page-media` states it. */
detailPageMediaLaw({ shell: 'Vue', adapter: vueAdapter })
