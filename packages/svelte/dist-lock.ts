import { distLock } from '../conformance/dist-lock'

/**
 * The lock over `packages/svelte/dist` (`packages/conformance/dist-lock.ts`
 * says why it exists and how it works). `packaging.test.ts` builds the package
 * and reads the build, and `packages/cli/starters.test.ts` installs an app from
 * it.
 *
 * It imports the lock by path, because this package does not depend on
 * `@polymorph/conformance`.
 */
export const { lock: lockSvelteDist, build: buildSvelte } = distLock('svelte')
