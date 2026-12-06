/**
 * The facts the landing page states, counted from the registry by the
 * `registryCounts` plugin in `vite.config.ts`.
 */
declare module 'virtual:polymorph-docs/counts' {
  export const COUNTS: Readonly<{
    /** How many members the vocabulary has. */
    components: number
    /** The page archetypes: whole pages, and the frame around them. */
    pages: number
  }>
  /** The designed systems' names, in the registry's order. */
  export const DESIGNED_SYSTEMS: readonly string[]
}
