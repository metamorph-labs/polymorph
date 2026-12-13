/**
 * `polymorph.js`, the elements for a page with no build (`dist/cdn/`).
 *
 * It defines every `poly-*` tag at once and loads each member's definition and
 * implementation the first time one of its elements renders, so a page loads
 * the members it uses. A page loads it as a module script, after it has linked
 * `polymorph-base.css` or `polymorph.css`, and a theme, and its own module script imports
 * `restore`, `toast`, `defineIcons`, `loadAgentBridge` and `loadScreen` from it.
 *
 * `loadAgentBridge` resolves to `@polymorph/engine/agent`, the agent bridge,
 * which is a chunk of its own, so a page that never calls it does not fetch
 * the bridge. The bridge reads the registry the members on this page write
 * to, because it is built with them: a copy a page loaded from anywhere else
 * would read a registry of its own, which holds nothing.
 *
 * A page states when the bridge loads with `<html data-agent>`, which this
 * script reads once, as it runs, and hands to the engine's
 * `applyAgentSetting`. Without it nothing more is fetched. With `on-call` the
 * registration and the tools' definitions are fetched then, two small chunks,
 * and the bridge's chunk on the first call; with `eager` all three at once.
 *
 * It defines `<poly-screen>`, which draws a run-time screen, and holds only
 * the element: the renderer, the vocabulary table and `parsePartial` are a
 * chunk the first `<poly-screen>` to connect fetches, and the validator a
 * chunk its `check()` fetches. `loadScreen` resolves to what a page's own
 * script draws and checks a screen with, and builds a model's prompt with:
 * `drawScreen`, `parsePartial`, `checkScreen`, `checkAnswer`, `runtimeCard`
 * and `outputContract`. A page that does neither fetches none of it.
 *
 * It hands the theme runtime the house systems' default modes before it
 * defines a tag (`house-modes.ts`), so a `<poly-mode-switch>` shows the
 * preference the pre-paint script applied, and a page whose preference is
 * `system` follows the device.
 *
 * Once the page has loaded, it warns in the console of each font the system the
 * page wears names and the page did not link (`watchFonts`).
 */
// `polymorph-base.css`, and first in `polymorph.css`: the base layer, the host rule and the rules for an element that has
// not rendered, before any member's recipe.
import '@polymorph/recipes/base.css'
import '@polymorph/elements/host.css'
import '@polymorph/elements/pending.css'

import { defineAll } from '@polymorph/elements/loader'
import { hydrateMode, watchFonts } from '@polymorph/engine/runtime'
import { AGENT_ATTRIBUTE, applyAgentSetting } from '@polymorph/engine/webmcp'

import { DEFINITIONS } from '../definitions'
import { LOADERS } from '../loaders'
import { definePolyScreen } from '../screen/element'
import { HOUSE_MODES } from './house-modes'

hydrateMode(HOUSE_MODES)
// The no-build files are a development build, so a page is warned of each font the system it
// wears names and the page did not link.
watchFonts()
defineAll(DEFINITIONS, LOADERS)
definePolyScreen()

export { restore, toast } from '@polymorph/elements/loader'

/**
 * Registers the page's brand icons: drawings for icon roles and names of the brand's own, which
 * every element's icon draws in place of the house glyph (`polymorph icons --format js` writes
 * the call). An element already drawn draws again with them.
 */
export { defineIcons } from '@polymorph/engine'

/** Loads the agent bridge: `createAgentBridge`, `agentTools` and `registerWebMCP`. */
export const loadAgentBridge = () => import('@polymorph/engine/agent')

/** Loads the run-time screens: `drawScreen`, `parsePartial`, `checkScreen`, `checkAnswer`, `runtimeCard` and `outputContract`. */
export const loadScreen = () => import('../screen/api')

applyAgentSetting(document.documentElement.getAttribute(AGENT_ATTRIBUTE))
