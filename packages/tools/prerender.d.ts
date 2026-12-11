/**
 * The types of `@metamorph-labs/polymorph/prerender` (`src/prerender.ts`):
 * what `polymorph prerender` does to one page, as a function.
 */

/** One entry of the report, in the page's order. */
export type PrerenderEntry =
  | {
      /** The element holds its member's rendering. */
      readonly kind: 'prerendered'
      readonly tag: string
      readonly line: number
    }
  | {
      /** The element stays as the page wrote it and renders as it does on any page. */
      readonly kind: 'left'
      readonly tag: string
      readonly line: number
      readonly reason: string
    }
  | {
      /** The page wrote something no element reads: the element stays as the page wrote it. */
      readonly kind: 'fault'
      readonly tag: string
      readonly line: number
      readonly message: string
    }
  | {
      /** A member's own warning as it rendered, or what the page lacks to paint the rendering themed. */
      readonly kind: 'warning'
      readonly tag?: string
      readonly line?: number
      readonly message: string
    }

export interface PrerenderOptions {
  /** Called with each entry of the report. */
  readonly report?: (entry: PrerenderEntry) => void
}

/**
 * A page with no build, with each `poly-*` element's member rendered into it,
 * so the page reads at its final layout before `polymorph.js` runs. The page
 * is a whole document or a fragment; everything but the elements it renders
 * is returned as it was. Prerendering a prerendered page gives the same page.
 */
export declare function prerender(html: string, options?: PrerenderOptions): Promise<string>
