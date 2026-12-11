/**
 * `@polymorph/engine/vite` as Node loads it inside this repository.
 *
 * In the workspace each of the engine's entries is its TypeScript source. Vite bundles an app's
 * `vite.config.ts` and leaves every package the file imports to Node, and Node cannot run the
 * plugin's source: it strips the types, then fails on the source's imports, which name no file
 * extension. So the `node` condition of the entry is this file, which loads the plugin with jiti,
 * as the repository's scripts load their TypeScript. An app in `apps/` then builds with Vite's
 * default config loader, as an app that installs the package does.
 *
 * A consumer never loads this file. The published package's `exports` (`publishConfig`) name the
 * built `dist/vite.js`, and `files` leaves this file out.
 */
import { createJiti } from 'jiti'

const plugin = await createJiti(import.meta.url).import('./src/vite.ts')

export const { polymorphTheme, prepaintHash } = plugin
