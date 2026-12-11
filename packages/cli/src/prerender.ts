import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import type { Registry } from '@polymorph/registry'

/**
 * `polymorph prerender`: each `poly-*` element of a page with no build
 * rendered into the page, so the page reads at its final layout before
 * `polymorph.js` runs, and each element renders its member in place once it
 * has. The rendering is the prerenderer's, a module the elements' build
 * writes and the registry names (`vendor.frameworks.elements.noBuild.prerender`):
 * a checkout loads it from its build, the published tools from the copy they
 * ship. This module reads the pages, runs it and reports.
 */

/** One entry of the prerenderer's report, as `@polymorph/elements-ui`'s prerenderer writes it. */
export type PrerenderEntry =
  | { readonly kind: 'prerendered'; readonly tag: string; readonly line: number }
  | { readonly kind: 'left'; readonly tag: string; readonly line: number; readonly reason: string }
  | {
      readonly kind: 'fault'
      readonly tag: string
      readonly line: number
      readonly message: string
    }
  | {
      readonly kind: 'warning'
      readonly tag?: string
      readonly line?: number
      readonly message: string
    }

export interface PrerenderOptions {
  /** Called with each entry of the report, in the page's order. */
  readonly report?: (entry: PrerenderEntry) => void
  /** The start of every id the page's members generate; without it, `poly-` and a hash of the page. */
  readonly idPrefix?: string
}

/** The prerenderer's one export: a page in, the page with its elements rendered out. */
export type Prerender = (html: string, options?: PrerenderOptions) => Promise<string>

/** The prerenderer is not built in the tree this CLI reads. */
export class PrerendererMissingError extends Error {
  constructor(path: string, build: string, source: string) {
    super(
      `polymorph prerender: ${path} is not built in ${source} — it is the elements' build ` +
        `output. Run \`${build}\` in ${source} (or \`pnpm --filter @polymorph/elements-ui build\`), ` +
        'then run this again.',
    )
    this.name = 'PrerendererMissingError'
  }
}

/** Where the prerenderer is in the tree at `source`, as the registry names it. */
export function prerendererPath(registry: Registry, source: string): string {
  const noBuild = registry.vendor.frameworks.elements.noBuild
  if (noBuild === undefined) {
    throw new PrerendererMissingError('the prerenderer', 'pnpm registry', source)
  }
  const path = resolve(source, noBuild.prerender)
  if (!existsSync(path)) throw new PrerendererMissingError(noBuild.prerender, noBuild.build, source)
  return path
}

/** The prerenderer of the tree at `source`. */
export async function loadPrerenderer(registry: Registry, source: string): Promise<Prerender> {
  const module = (await import(pathToFileURL(prerendererPath(registry, source)).href)) as {
    prerender: Prerender
  }
  return module.prerender
}

/** One report entry as a line: where it is, the element, and what became of it. */
export function reportLine(page: string, entry: PrerenderEntry): string {
  const at = entry.line === undefined ? page : `${page}:${entry.line}`
  const tag = entry.tag === undefined ? '' : ` <${entry.tag}>`
  switch (entry.kind) {
    case 'prerendered':
      return `${at}${tag} prerendered`
    case 'left':
      return `${at}${tag} renders as written: ${entry.reason}`
    case 'fault':
      return `${at}${tag} fault: ${entry.message}`
    case 'warning':
      return `${at}${tag} warning: ${entry.message}`
  }
}

/** What `prerender` writes, by page: in place, in a directory, or to stdout for one page. */
export type PrerenderTarget =
  | { readonly kind: 'write' }
  | { readonly kind: 'out'; readonly dir: string }
  | { readonly kind: 'stdout' }

export interface PrerenderRun {
  /** Where the pages are read from, and where `--out` keeps their paths from. */
  readonly root: string
  readonly pages: readonly string[]
  readonly target: PrerenderTarget
  readonly prerender: Prerender
  /** The page as text, when `target` is stdout. */
  readonly out: (line: string) => void
  /** The report. */
  readonly report: (line: string) => void
}

/**
 * Prerenders each page and writes it where `target` says, reporting each
 * element and each warning. Returns the number of faults: an element the page
 * wrote that no element reads, which stays as the page wrote it.
 */
export async function prerenderPages(run: PrerenderRun): Promise<number> {
  let faults = 0
  for (const page of run.pages) {
    const from = resolve(run.root, page)
    const name = relative(run.root, from)
    const counts = { prerendered: 0, left: 0, fault: 0, warning: 0 }
    const html = await run.prerender(readFileSync(from, 'utf8'), {
      report: (entry) => {
        counts[entry.kind] += 1
        if (entry.kind !== 'prerendered') run.report(reportLine(name, entry))
      },
    })
    faults += counts.fault
    if (run.target.kind === 'stdout') run.out(html)
    else {
      const to =
        run.target.kind === 'write'
          ? from
          : resolve(
              run.root,
              run.target.dir,
              name.startsWith('..') || isAbsolute(name) ? relative(dirname(from), from) : name,
            )
      mkdirSync(dirname(to), { recursive: true })
      writeFileSync(to, html)
    }
    run.report(
      `${name}: ${counts.prerendered} prerendered, ${counts.left} render as written, ` +
        `${counts.fault} ${counts.fault === 1 ? 'fault' : 'faults'}`,
    )
  }
  return faults
}
