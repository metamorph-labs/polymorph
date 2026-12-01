import { pageControlsLaw } from '@polymorph/conformance/page-controls'

import { angularAdapter } from '../conformance/angular'

/**
 * The way back and the Refresh control on PageHeader and the page archetypes
 * (`design/components/page-header.md`, The way back;
 * `design/archetypes/list-page.md`, Refreshing), as
 * `@polymorph/conformance/page-controls` states it for every web shell.
 */
pageControlsLaw({ shell: 'Angular', adapter: angularAdapter })
