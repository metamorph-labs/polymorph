import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path'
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
  | {
      /** The stylesheets a fragment's members need, which the page that holds it links after `polymorph-base.css`. */
      readonly kind: 'sheets'
      readonly sheets: readonly string[]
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
  if (entry.kind === 'sheets') {
    return `${page} is a fragment: the page that holds it links, after polymorph-base.css, ${entry.sheets.join(', ')}`
  }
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
  /** Prerender and report each page, and write no file and print no page. */
  readonly dryRun?: boolean
}

/** One page of a run: its path as the report names it, the file it is read from, and the file it is written to. */
export interface PlannedPage {
  readonly name: string
  readonly from: string
  /** `null` when the page is printed. */
  readonly to: string | null
}

/** Two pages of a run would be written to one file, or one page over another before it is read. */
export class PrerenderCollisionError extends Error {
  constructor(message: string) {
    super(`polymorph prerender: ${message}`)
    this.name = 'PrerenderCollisionError'
  }
}

/** Whether a path from the root leaves it. */
const outside = (name: string): boolean =>
  name === '..' || name.startsWith(`..${sep}`) || isAbsolute(name)

/**
 * Where each page of a run is read from and written to. A page named twice is
 * one page. With `--out`, a page keeps its path from the root, and a page
 * outside the root is written by its file name alone. Two pages written to
 * one file, and a page written over another page of the run, are refused
 * before anything is read or written.
 */
export function planPages(
  root: string,
  pages: readonly string[],
  target: PrerenderTarget,
): PlannedPage[] {
  const planned: PlannedPage[] = []
  const by = new Map<string, PlannedPage>()
  for (const page of pages) {
    const from = resolve(root, page)
    if (planned.some((earlier) => earlier.from === from)) continue
    const name = relative(root, from)
    const to =
      target.kind === 'stdout'
        ? null
        : target.kind === 'write'
          ? from
          : resolve(root, target.dir, outside(name) ? basename(from) : name)
    const one = { name, from, to }
    if (to !== null) {
      const earlier = by.get(to)
      if (earlier !== undefined) {
        throw new PrerenderCollisionError(
          `${earlier.name} and ${name} would both be written to ${relative(root, to)}; ` +
            'prerender them in two runs, or move one under the directory you run in',
        )
      }
      by.set(to, one)
    }
    planned.push(one)
  }
  for (const one of planned) {
    const over = planned.find((other) => other !== one && other.from === one.to)
    if (over !== undefined) {
      throw new PrerenderCollisionError(
        `${one.name} would be written over ${over.name}, another page of this run; ` +
          'name an --out directory that holds none of the pages',
      )
    }
  }
  return planned
}

/**
 * Prerenders each page and writes it where `target` says, reporting each
 * element and each warning. Returns the number of faults: an element the page
 * wrote that no element reads, which stays as the page wrote it. A run whose
 * pages collide (`planPages`) throws before it reads a page.
 */
export async function prerenderPages(run: PrerenderRun): Promise<number> {
  const planned = planPages(run.root, run.pages, run.target)
  let faults = 0
  for (const { name, from, to } of planned) {
    const counts = { prerendered: 0, left: 0, fault: 0, warning: 0, sheets: 0 }
    const html = await run.prerender(readFileSync(from, 'utf8'), {
      report: (entry) => {
        counts[entry.kind] += 1
        if (entry.kind !== 'prerendered') run.report(reportLine(name, entry))
      },
    })
    faults += counts.fault
    if (run.dryRun !== true) {
      if (to === null) run.out(html)
      else {
        mkdirSync(dirname(to), { recursive: true })
        writeFileSync(to, html)
      }
    }
    const summary =
      `${name}: ${counts.prerendered} prerendered, ${counts.left} render as written, ` +
      `${counts.fault} ${counts.fault === 1 ? 'fault' : 'faults'}`
    run.report(
      run.dryRun === true && to !== null
        ? `${summary}; a dry run, so ${relative(run.root, to)} is not written`
        : summary,
    )
  }
  return faults
}
