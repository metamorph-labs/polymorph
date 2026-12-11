/**
 * The types of the prerenderer's one function (`index.ts`): its options and
 * the entries of its report. A module with no import, so a node test reads
 * them without reading the members, the DOM types or Solid's JSX.
 */

/** What the prerenderer reports about a page, one entry at a time. */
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
  /** Called with each entry of the report, in the page's order. */
  readonly report?: (entry: PrerenderEntry) => void
  /**
   * The start of every id the page's members generate (a field's, the label
   * that names it): a letter, then letters, digits, `-` and `_`. Without it
   * the ids start with `poly-` and a hash of what the page wrote, so two
   * different fragments prerendered apart and placed in one page give
   * different ids. A server that places the same fragment more than once in
   * a page gives each a prefix of its own.
   */
  readonly idPrefix?: string
}
