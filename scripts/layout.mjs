#!/usr/bin/env node
/**
 * `pnpm layout` measures the members' galleries, the sample screens and Studio
 * for layout faults.
 *
 * It opens every member's gallery, the Relay screens, the sample pages and
 * Studio's first view in Chromium, in three views (`VIEWS`), and runs the
 * layout measure on each: the
 * one `render_screen` answers with (`packages/engine/src/testing/measure.ts`).
 * A fault on any page fails the run: a page that scrolls sideways, text its
 * box cuts, a control a box hides, a control under the touch-target floor
 * beside another, a member that touches another with nothing between them, a
 * control stretched far past its label, a region that draws nothing, a control
 * whose keyboard focus mark cannot be seen. So does a page that throws, and a
 * gallery that does not draw. The measure gives each control keyboard focus
 * itself, so this script presses no key.
 *
 * The galleries draw every state a member's fixture declares, so this is the
 * check that a member holds its layout in a narrow window and in a wide one,
 * which a component test only makes for the cases its author thought of. A
 * fault is fixed where it is decided: the member's recipe, the fixture that
 * draws the member in a way no screen does, or the measure when the report is
 * false (`packages/mcp/src/measure.test.ts` holds a page for each).
 *
 * A gallery is drawn whole by the docs site's specimen document
 * (`apps/docs/src/frame.tsx`, at `/frame.html?component=<member>`), every entry
 * in one page. The Relay screens and the sample pages are drawn by the samples
 * app (`SAMPLES`). The scan measures the built apps (`apps/docs/dist` and
 * `apps/samples/dist`, so run `pnpm build` first) and serves each itself,
 * on a port the system picks, so two runs on one machine do not meet.
 * `pnpm gate` runs it after the apps' builds.
 *
 * `node scripts/layout.mjs [pattern…]`: a pattern is a regular expression,
 * matched against a page's address without regard to case, and only the pages
 * one of them matches are measured, so `pnpm layout breadcrumbs '^/pages/'`
 * measures one gallery and the sample pages. Only the builds the chosen pages
 * are drawn in need to exist.
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { availableParallelism } from 'node:os'
import { dirname, extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import { createJiti } from 'jiti'
import { chromium } from 'playwright'
import ts from 'typescript'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * The builds the pages are drawn in. The docs site draws every member's
 * gallery. The samples app draws Relay and the sample pages, and its routes
 * are read from where it declares them.
 */
const DOCS = { app: 'apps/docs', dist: resolve(ROOT, 'apps/docs/dist') }
const SAMPLES = { app: 'apps/samples', dist: resolve(ROOT, 'apps/samples/dist') }

/**
 * The views each page is measured in: the narrowest phone the system supports
 * and a desktop, light, with reduced motion, so every state is drawn at rest;
 * and the phone again on a dark device with motion on, where a frame that
 * shows its page colour and nothing else, or a part that has not arrived,
 * would show. The measure waits for the motion that is running to end before
 * it reads the page, so the motion view is measured settled.
 */
const VIEWS = [
  { width: 375, height: 812, scheme: 'light', motion: 'reduce' },
  { width: 1440, height: 900, scheme: 'light', motion: 'reduce' },
  { width: 375, height: 812, scheme: 'dark', motion: 'no-preference' },
]

/** A view as a failure names it: `375px`, `375px dark, motion on`. */
const viewName = (view) =>
  `${view.width}px` +
  (view.scheme === 'dark' ? ' dark' : '') +
  (view.motion === 'reduce' ? '' : ', motion on')

/**
 * The host the members' fixtures name for a sample picture (`pictures.example.org`,
 * a name reserved for examples). Nothing answers there, so the scan answers with
 * a picture of one pixel, and a picture that fails to load is one the page
 * itself names wrong.
 */
const SAMPLE_PICTURES = 'https://pictures.example.org/**'
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
)

/** Pages measured at once. Each is a tab of one browser. */
const WORKERS = Math.max(1, Math.min(4, availableParallelism() - 1))

const jiti = createJiti(import.meta.url)
const source = (path) => jiti.import(resolve(ROOT, path))

/**
 * The pages. A member is in the catalogue once it has a spec and a component,
 * and its gallery's address names it. Relay's screens are addressed inside
 * `RelayApp`, which draws them, so their paths are restated here: the inbox,
 * the form, the settings and one ticket.
 */
const { loadRegistry } = await source('packages/registry/src/cache.ts')
const { memberSlug } = await source('packages/registry/src/exceptions.ts')
const { PAGES_ROOT, EXEMPLAR_SLUGS } = await source('apps/samples/src/pages/routes.ts')
const { RELAY_ROOT } = await source('apps/samples/src/relay/routes.ts')

const members = loadRegistry(ROOT).components.map((component) => component.name)
const names = Object.fromEntries(members.map((name) => [memberSlug(name), name]))

const routes = [
  ...members.map((name) => ({
    site: DOCS,
    path: `/frame.html?component=${encodeURIComponent(name)}`,
    gallery: name,
  })),
  ...['', '/new', '/settings', '/t/T-2041'].map((rest) => ({
    site: SAMPLES,
    path: `${RELAY_ROOT}${rest}`,
  })),
  ...EXEMPLAR_SLUGS.map((slug) => ({ site: SAMPLES, path: `${PAGES_ROOT}/${slug}` })),
  // Studio as a designer first meets it, before a project is open.
  { site: DOCS, path: '/studio' },
]

const patterns = process.argv.slice(2).map((pattern) => new RegExp(pattern, 'i'))
const chosen = routes.filter(
  (route) => patterns.length === 0 || patterns.some((pattern) => pattern.test(route.path)),
)
if (chosen.length === 0) {
  console.error('layout: no route matches.')
  process.exit(1)
}

/** The builds the chosen pages are drawn in. */
const sites = [...new Set(chosen.map((route) => route.site))]
for (const site of sites) {
  if (!existsSync(join(site.dist, 'index.html'))) {
    console.error(`layout: ${site.app}/dist is missing. Run \`pnpm build\` first.`)
    process.exit(1)
  }
}

/**
 * The measure as a script. The module imports nothing, so its functions are
 * the page's globals once the `export` keywords are removed, as the measure's
 * own test loads it.
 */
const MEASURE = ts
  .transpileModule(readFileSync(resolve(ROOT, 'packages/engine/src/testing/measure.ts'), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  })
  .outputText.replace(/^export /gm, '')

const TYPES = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

/**
 * A built app, served as its host serves it: a file where one exists, and the
 * application's one document for every route. Returns the address it listens
 * at and the server.
 */
async function serve(dist) {
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname))
    const file = join(dist, path)
    const found = file.startsWith(dist) && existsSync(file) && statSync(file).isFile()
    const served = found ? file : join(dist, 'index.html')
    response.writeHead(200, {
      'content-type': TYPES[extname(served)] ?? 'application/octet-stream',
    })
    response.end(readFileSync(served))
  })
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
  return { server, origin: `http://127.0.0.1:${server.address().port}` }
}

/** Each chosen build's server, by build. */
const servers = new Map()
for (const site of sites) servers.set(site, await serve(site.dist))

/** One page, drawn and settled, then measured. Returns what is wrong with it, as lines. */
async function measure(page, route) {
  const errors = []
  const onError = (error) => errors.push(`It threw: ${error.message}`)
  page.on('pageerror', onError)
  try {
    await page.goto(`${servers.get(route.site).origin}${route.path}`, { waitUntil: 'networkidle' })
    // Layout is final once the fonts are in and a frame has been drawn with them.
    await page.evaluate(async () => {
      const frame = () => new Promise((drawn) => globalThis.requestAnimationFrame(() => drawn()))
      await frame()
      await document.fonts.ready
      await frame()
      await document.fonts.ready
      await frame()
    })
    await page.waitForTimeout(300)

    if (route.gallery !== undefined) {
      // Read from the document, not by role: an open dialog in a gallery hides
      // the page behind it from the accessibility tree.
      const titled = await page.evaluate(
        (name) => [...document.querySelectorAll('h1')].some((h1) => h1.textContent === name),
        route.gallery,
      )
      if (!titled) errors.push(`The gallery did not draw: no heading "${route.gallery}".`)
    }

    await page.addScriptTag({ content: MEASURE })
    const measured = await page.evaluate((map) => globalThis.measureLayout(map), names)
    for (const fault of measured.faults) {
      errors.push(`[${fault.kind}] ${fault.element}: ${fault.message}`)
    }
  } catch (error) {
    errors.push(`It could not be measured: ${error.message}`)
  } finally {
    page.off('pageerror', onError)
  }
  return errors
}

const started = Date.now()
const failures = []
/** Seconds each view took, so a change to the scan's time can be read view by view. */
const timings = []
const browser = await chromium.launch()
try {
  for (const [index, view] of VIEWS.entries()) {
    const began = Date.now()
    const context = await browser.newContext({
      viewport: { width: view.width, height: view.height },
      colorScheme: view.scheme,
      reducedMotion: view.motion,
    })
    await context.route(SAMPLE_PICTURES, (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }),
    )
    const queue = [...chosen]
    await Promise.all(
      Array.from({ length: Math.min(WORKERS, queue.length) }, async () => {
        const page = await context.newPage()
        for (let route = queue.shift(); route !== undefined; route = queue.shift()) {
          const errors = await measure(page, route)
          if (errors.length > 0) failures.push({ route: route.path, view: index, errors })
        }
        await page.close()
      }),
    )
    await context.close()
    timings.push(`${viewName(view)} ${Math.round((Date.now() - began) / 1000)}s`)
  }
} finally {
  await browser.close()
  for (const { server } of servers.values()) server.close()
}

failures.sort((a, b) => a.route.localeCompare(b.route) || a.view - b.view)
for (const failure of failures) {
  console.error(`\n${failure.route} at ${viewName(VIEWS[failure.view])}`)
  for (const error of failure.errors) console.error(`  ${error}`)
}

const seconds = Math.round((Date.now() - started) / 1000)
const views = chosen.length * VIEWS.length
const took = `${seconds}s: ${timings.join(', ')}`
if (failures.length > 0) {
  console.error(`\nlayout: ${failures.length} of ${views} views have a fault (${took}).`)
  process.exit(1)
}
console.log(`layout: ${views} views, no fault (${took}).`)
