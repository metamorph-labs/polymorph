/** The declarations of `route-budget.mjs`, for the test that imports it. */

export interface ManifestChunk {
  file: string
  src?: string
  isEntry?: boolean
  isDynamicEntry?: boolean
  imports?: string[]
  dynamicImports?: string[]
  css?: string[]
}

export type Manifest = Record<string, ManifestChunk>

export interface Route {
  path: string
  entry: string
  folders: string[]
}

/** A route's JavaScript and CSS gzipped, in bytes, and the number of its files. */
export interface RouteSize {
  js: number
  css: number
  requests: number
}

/** A route's ceilings: kilobytes of JavaScript and CSS, and files. */
export interface RouteBudget {
  js: number
  css: number
  requests: number
  reason?: string
}

export const MANIFEST: string
export const BUDGETS: string
export const DOCUMENT: string
export const HOME: string[]
export const ROUTES: Record<string, Route>

export function loads(manifest: Manifest, entries: string[]): Set<string>
export function gzipped(bytes: Uint8Array | string): number
export function measureRoute(
  manifest: Manifest,
  route: Route,
  read: (file: string) => Uint8Array | string,
): RouteSize & { files: string[] }
export function homeFaults(manifest: Manifest, name: string, route: Route): string[]
export function budgetFaults(
  name: string,
  size: RouteSize,
  budget: RouteBudget | undefined,
): string[]
export function describeRoute(
  name: string,
  size: RouteSize,
  budget: RouteBudget | undefined,
): string
export function checkRoutes(
  dist: string,
  root: string,
  options?: { rebase?: boolean; reason?: string; named?: string[] },
): {
  faults: string[]
  lines: string[]
  measured: Record<string, RouteSize>
  budgets: Record<string, RouteBudget> | undefined
}
