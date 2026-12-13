/**
 * `@polymorph/engine/runtime`: what an application does with a theme at run time,
 * without the code that derives one.
 *
 * A system, palette, mode, density or motion temperament is an attribute on
 * `<html>`. These functions set those attributes and remember the choice.
 * None of them imports the theme engine, so an application that compiles its
 * themes at build time (`@polymorph/engine/vite`) ships no `zod`, no `culori` and
 * no derivation code.
 *
 * `watchFonts` and `checkFonts` warn in development when the page has not loaded a font the
 * active system names (`fonts.ts`).
 */
export * from '@polymorph/theme/runtime'
export { checkFonts, watchFonts } from './fonts'
