import { loadPrerenderer } from '@polymorph/cli'

import type { prerender as Declared } from '../prerender'
import { shippedRegistry, SOURCE } from './shipped'

/**
 * `@metamorph-labs/polymorph/prerender`: what `polymorph prerender` does to
 * one page, for a server or a build step that writes pages itself. It renders
 * each `poly-*` element of a page with no build into the page, so the page
 * reads at its final layout before `polymorph.js` runs, and returns the page.
 * Everything but the elements it renders is returned as it was. `report` is
 * called with each element and each warning, as the CLI prints them.
 *
 * The prerenderer is the one this release ships, at the path its registry
 * names (`vendor.frameworks.elements.noBuild.prerender`), loaded on each call
 * from the module cache. Its types are `prerender.d.ts` at the package root,
 * which the package exports; typing this function as that declaration holds
 * the two to each other.
 */
export const prerender: typeof Declared = async (html, options = {}) => {
  const render = await loadPrerenderer(shippedRegistry(), SOURCE)
  return render(html, options)
}
