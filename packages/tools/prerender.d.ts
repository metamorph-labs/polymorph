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
  | {
      /**
       * The stylesheets a fragment's prerendered members need, which the page
       * that holds it links after `polymorph-base.css`, in this order: paths
       * in the directory of the no-build files (`chunks/Button-<hash>.css`).
       * A whole document that links `polymorph-base.css` has them linked by
       * the prerenderer, and one that links `polymorph.css` needs none.
       */
      readonly kind: 'sheets'
      readonly sheets: readonly string[]
    }

export interface PrerenderOptions {
  /** Called with each entry of the report. */
  readonly report?: (entry: PrerenderEntry) => void
  /**
   * The start of every id the page's members generate: a letter, then
   * letters, digits, `-` and `_`. Without it the ids start with `poly-` and a
   * hash of what the page wrote, so two different fragments prerendered apart
   * give different ids. A server that places the same fragment more than once
   * in a page gives each a prefix of its own.
   */
  readonly idPrefix?: string
}

/**
 * A page with no build, with each `poly-*` element's member rendered into it,
 * so the page reads at its final layout before `polymorph.js` runs. The page
 * is a whole document or a fragment; everything but the elements it renders
 * is returned as it was. A document whose `<head>` links `polymorph-base.css`
 * gets a link after it for each stylesheet its prerendered members need; a
 * fragment's report names them (`kind: 'sheets'`). Prerendering a prerendered
 * page gives the same page.
 */
export declare function prerender(html: string, options?: PrerenderOptions): Promise<string>
