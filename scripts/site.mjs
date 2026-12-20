#!/usr/bin/env node
/**
 * `pnpm site` builds the website as static files: `apps/docs/dist`, with every
 * page written out as HTML.
 *
 * The docs site is one React application, and its build alone is one HTML file
 * with an empty `<div id="root">`. A search engine, a link preview and a reader
 * on a slow connection would all get that empty file. This step opens the built
 * site in Chromium, follows every link from the landing page, and saves each
 * page it reaches as the HTML the application drew: `dist/components/button.html`
 * for `/components/button`. A static host serves that file for the address, and
 * the application then starts over the markup already on screen
 * (`apps/docs/src/pages.ts`).
 *
 * It finds the pages by following links, so the list of routes is not kept
 * twice, and a page nothing links to is not published. That also makes it the
 * site's link check: a link to an address the site has no page for fails the
 * run with the page that holds it. So does a page that throws or logs an error,
 * and so do two pages with one title, which a search result would list as the
 * same line twice.
 * A link inside a state that a component's page draws live is not followed: it
 * is the fixture's sample content, and the page marks the box it is drawn in.
 *
 * Every page it saved is then drawn a second time, at a phone's width on a
 * device set to dark (`PHONE_DARK`), the view in which a page's own layout for
 * a phone and the dark tokens are drawn. That pass fails on what the first
 * fails on, a page that throws or logs an error and a link to an address the
 * site has no page for, and on a region that draws nothing: a picture that did
 * not load, a frame that shows its page colour and nothing else, a member or a
 * named picture with nothing in it (`measureBlankRegions`, from the layout
 * measure in `packages/engine/src/testing/measure.ts`). The run prints the
 * time each pass took.
 *
 * Besides the pages it writes:
 *
 *  - `404.html`, the page for an unknown address, which static hosts serve for
 *    one;
 *  - `assets/themes-<hash>.css`, the pairings' token blocks, which the
 *    application computes at startup. Linked from every page so the saved
 *    markup is themed before any script runs;
 *  - `og.png`, the picture a link preview shows;
 *  - `robots.txt`, and `sitemap.xml` when the address is known.
 *
 * Before it draws a page it checks the build's routes that are tools with code of their own,
 * Studio among them (`scripts/site/route-budget.mjs`): the home page loads none of their code, and
 * what each loads stays under its ceilings in `scripts/size/routes.json`. Once the pages are
 * written it removes the build's manifest, which that check reads and no page does.
 *
 * It also builds every demo application into `dist/demos/<app>/`, so the
 * landing page can show each one running and link to it. A demo is an app
 * under `apps/` with a `theme.config.ts`, but for this site and the workbench.
 * Each is built to be served under `/demos/<app>/` (`DEMO_BASE`) and to start
 * past its sign-in (`VITE_DEMO_START`), and the site is built knowing the
 * demos are there (`VITE_DEMOS`). A link to a demo is checked against what was
 * built and is not saved as a page: the demo is an application of its own.
 *
 * The site's address is `VITE_SITE_URL`, read by the build
 * (`apps/docs/src/site.ts`) and here. Without it the canonical links, the
 * preview image's URL, the structured data and the sitemap are left out, and
 * the run says so.
 *
 *   pnpm site                # build apps/docs and the demos, then write the pages
 *   pnpm site --no-demos     # the same without the demos: the landing page shows their pictures
 *   pnpm site --no-build     # write the pages from the dist that is there
 *   pnpm site --dev-demos    # build only the demos, where `pnpm dev:docs` serves them from
 *   pnpm site --rebase [route…] --reason "<why>"
 *                            # write the routes' ceilings from what they measure, then go on
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import { availableParallelism } from 'node:os'
import { dirname, extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import { chromium } from 'playwright'
import ts from 'typescript'

import { BUDGETS, checkRoutes, MANIFEST } from './site/route-budget.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = resolve(ROOT, 'apps/docs/dist')
/** Where `--dev-demos` builds the demos for the development server. */
const DEV_DEMOS = resolve(ROOT, 'apps/docs/node_modules/.demos')
const SITE_URL = process.env.VITE_SITE_URL?.replace(/\/$/, '') ?? null

/** Pages drawn at once. Each is a tab of one browser. */
const WORKERS = Math.max(1, Math.min(4, availableParallelism() - 1))

/** The address the unknown-address page is saved from. Nothing links to it. */
const NOT_FOUND = '/404'

/** The mark a saved page carries, so a later run can tell it from the application's document. */
const SAVED = '<meta name="generator" content="pnpm site">'

/**
 * The second pass's view: the narrowest phone the system supports, on a device set to dark,
 * with reduced motion, so each page is read at rest.
 */
const PHONE_DARK = {
  viewport: { width: 375, height: 812 },
  colorScheme: 'dark',
  reducedMotion: 'reduce',
}

/**
 * The layout measure as a script. The module imports nothing, so its functions are the page's
 * globals once the `export` keywords are removed, as `scripts/layout.mjs` loads it.
 */
const MEASURE = ts
  .transpileModule(readFileSync(resolve(ROOT, 'packages/engine/src/testing/measure.ts'), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  })
  .outputText.replace(/^export /gm, '')

/**
 * The host the members' fixtures name for a sample picture (`pictures.example.org`, a name
 * reserved for examples). Nothing answers there, so the second pass answers with a picture of
 * one pixel, as the layout scan does, and a picture that fails to load is one the site names
 * wrong.
 */
const SAMPLE_PICTURES = 'https://pictures.example.org/**'
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
)

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
}

function fail(message) {
  console.error(`site: ${message}`)
  process.exit(1)
}

/** Where the demos are served, under the site's own address. */
const DEMOS_AT = '/demos/'
/** The apps that are not demos: this site, and the workbench that develops the members. */
const NOT_DEMOS = ['docs', 'workbench']
const DEMO_APPS = process.argv.includes('--no-demos')
  ? []
  : readdirSync(resolve(ROOT, 'apps'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !NOT_DEMOS.includes(entry.name))
      .filter((entry) => existsSync(resolve(ROOT, 'apps', entry.name, 'theme.config.ts')))
      .map((entry) => entry.name)

/**
 * Builds every demo into a folder under `to`, one folder per app.
 */
function buildDemos(to) {
  for (const app of DEMO_APPS) {
    execFileSync(
      'pnpm',
      [
        '--filter',
        `@polymorph/${app}`,
        'exec',
        'vite',
        'build',
        '--outDir',
        join(to, app),
        '--emptyOutDir',
      ],
      {
        cwd: ROOT,
        stdio: 'inherit',
        env: { ...process.env, DEMO_BASE: `${DEMOS_AT}${app}/`, VITE_DEMO_START: 'signed-in' },
      },
    )
  }
}

// The development server has no `dist`. It serves the demos from this folder when it is there
// (`apps/docs/vite.config.ts`), so the landing page runs them while the site is being worked on.
if (process.argv.includes('--dev-demos')) {
  buildDemos(DEV_DEMOS)
  process.stdout.write(`site: ${DEMO_APPS.length} demos built for the development server\n`)
  process.exit(0)
}

if (!process.argv.includes('--no-build')) {
  execFileSync('pnpm', ['--filter', '@polymorph/docs', 'build'], {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, VITE_DEMOS: DEMO_APPS.length > 0 ? 'built' : '' },
  })
  // After the site's own build, which empties `dist`.
  buildDemos(join(DIST, 'demos'))
}
if (!existsSync(join(DIST, 'index.html'))) {
  fail('apps/docs/dist is missing. Run `pnpm site` without --no-build.')
}

/**
 * The application's own document, as the build wrote it. Every route is drawn
 * from it, and it is read before any page is written, because the landing
 * page's saved HTML replaces the file. A `dist` this step has already written
 * no longer holds that document, so it is refused: drawing every route from
 * the saved landing page would give each page the landing page's links.
 */
const TEMPLATE = readFileSync(join(DIST, 'index.html'))
if (TEMPLATE.includes(SAVED)) {
  fail('apps/docs/dist already holds saved pages. Run `pnpm site` without --no-build.')
}

/**
 * The routes that are tools with code of their own: the home page loads none of it, and what each
 * loads stays under its ceilings (`scripts/site/route-budget.mjs`). `--rebase` writes the ceilings
 * from the measurement first, by the rule `pnpm size --rebase` follows: a rise needs `--reason`,
 * and a rise of more than a tenth the route's name.
 */
{
  const rebase = process.argv.includes('--rebase')
  const reasonAt = process.argv.indexOf('--reason')
  const reason = reasonAt === -1 ? '' : (process.argv[reasonAt + 1] ?? '')
  const named = process.argv
    .slice(2)
    .filter((arg, index) => !arg.startsWith('--') && index + 2 !== reasonAt + 1)
  const result = checkRoutes(DIST, ROOT, { rebase, reason, named })
  for (const line of result.lines) process.stdout.write(`site: ${line}\n`)
  if (result.faults.length > 0) {
    fail(`the routes' budget:\n  ${result.faults.join('\n  ')}`)
  }
  if (rebase) {
    writeFileSync(resolve(ROOT, BUDGETS), `${JSON.stringify(result.budgets, null, 2)}\n`)
    process.stdout.write(`site: wrote ${BUDGETS}\n`)
  }
}

/**
 * Serves `dist` as a single-page host does: a file when the path names one,
 * and the application's document for a path that names a page. A path with an
 * extension that names no file is answered 404, so a page that asks for a
 * script, picture or font the build lacks logs an error and fails the step.
 * A path under a demo that names no file is answered with that demo's own
 * document.
 */
/** The demo a path is under, when that demo was built. */
function demoOf(path) {
  if (!path.startsWith(DEMOS_AT)) return null
  const app = path.slice(DEMOS_AT.length).split('/')[0] ?? ''
  return app !== '' && existsSync(join(DIST, 'demos', app, 'index.html')) ? app : null
}

const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)
  const file = normalize(join(DIST, path))
  const asset =
    file.startsWith(DIST) &&
    extname(file) !== '' &&
    extname(file) !== '.html' &&
    existsSync(file) &&
    statSync(file).isFile()
  // `frame.html`, the fixture specimen document, and `screen.html`, the screen page, are the
  // site's two other real entries.
  const entry = path === '/frame.html' || path === '/screen.html'
  if (asset || entry) {
    const headers = { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }
    // Studio draws each screen in a frame sandboxed to scripts alone, whose document has an
    // opaque origin, so its scripts and fonts are requests from another origin. The host allows
    // them for the built files (`apps/docs/public/_headers`), and this server does the same.
    if (path.startsWith('/assets/')) headers['Access-Control-Allow-Origin'] = '*'
    response.writeHead(200, headers)
    response.end(readFileSync(file))
    return
  }
  if (extname(path) !== '' && extname(path) !== '.html') {
    response.writeHead(404, { 'Content-Type': TYPES['.txt'] })
    response.end('Not found')
    return
  }
  const demo = demoOf(path)
  response.writeHead(200, { 'Content-Type': TYPES['.html'] })
  response.end(demo === null ? TEMPLATE : readFileSync(join(DIST, 'demos', demo, 'index.html')))
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const ORIGIN = `http://127.0.0.1:${server.address().port}`

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  colorScheme: 'light',
})

/**
 * Draws one route and returns its HTML, the site links it holds and what went
 * wrong on it.
 */
async function draw(route) {
  const page = await context.newPage()
  const faults = []
  page.on('pageerror', (error) => faults.push(`threw: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') faults.push(`logged an error: ${message.text()}`)
  })
  try {
    await page.goto(`${ORIGIN}${route}`, { waitUntil: 'networkidle' })
    // The page has drawn once its heading is in the content region. Every page
    // has exactly one `h1`, or the unknown-address page's message.
    await page.waitForSelector('main h1, main [data-member="empty-state"]', { timeout: 30_000 })
    await page.evaluate(() => document.fonts.ready)

    const result = await page.evaluate(() => {
      // A component's page draws the member's states live, and a state may
      // hold a sample link (`/reset` under a password field). Such a link is
      // the fixture's content, not the site's, and the page marks the box it
      // is drawn in.
      const links = [...document.querySelectorAll('a[href^="/"]')]
        .filter((anchor) => anchor.closest('[data-specimen]') === null)
        .map((anchor) => anchor.getAttribute('href') ?? '')
        .filter((href) => !href.startsWith('//'))
      const themes = [...document.querySelectorAll('style')].filter(
        (style) => style.id === 'pm-themes' || style.hasAttribute('data-pm-pairing'),
      )
      const css = themes.map((style) => style.textContent ?? '').join('\n')
      for (const style of themes) style.remove()
      // A demo's frame is added once the page is on screen. The saved page is the markup the
      // application draws first, which has none.
      for (const frame of document.querySelectorAll('[data-demo]')) frame.remove()
      return {
        links,
        css,
        noindex: document.querySelector('meta[name="robots"][content="noindex"]') !== null,
        title: document.title,
        html: `<!doctype html>\n${document.documentElement.outerHTML}\n`,
      }
    })
    return { ...result, faults }
  } catch (error) {
    return {
      links: [],
      css: '',
      noindex: false,
      title: '',
      html: '',
      faults: [...faults, String(error)],
    }
  } finally {
    await page.close()
  }
}

/** A site link as a route: no fragment, no query, no trailing slash. A file's address is not one. */
function routeOf(href) {
  const path = href
    .split('#')[0]
    .split('?')[0]
    .replace(/(.)\/+$/, '$1')
  if (path === '' || extname(path) !== '') return null
  return path
}

const pages = new Map()
/** Each saved page's title, by route. */
const titles = new Map()
const linkedFrom = new Map([['/', 'the start']])
const queue = ['/']
const problems = []
let themeCss = ''

async function worker() {
  for (;;) {
    const route = queue.shift()
    if (route === undefined) {
      if (active === 0) return
      await new Promise((done) => setTimeout(done, 50))
      continue
    }
    active += 1
    const drawn = await draw(route)
    for (const fault of drawn.faults) problems.push(`${route} ${fault}`)
    if (drawn.noindex && route !== NOT_FOUND) {
      problems.push(`${linkedFrom.get(route)} links to ${route}, and the site has no page there`)
    } else if (drawn.html !== '') {
      pages.set(route, drawn.html)
      titles.set(route, drawn.title)
      themeCss ||= drawn.css
      for (const href of drawn.links) {
        const next = routeOf(href)
        if (next === null || linkedFrom.has(next)) continue
        linkedFrom.set(next, route)
        // A demo is an application of its own: its address is checked, and no page is saved.
        if (next.startsWith(DEMOS_AT)) {
          if (demoOf(`${next}/`) === null) {
            problems.push(`${route} links to ${next}, and no demo was built there`)
          }
          continue
        }
        queue.push(next)
      }
    }
    active -= 1
  }
}
let active = 0
const crawlStarted = Date.now()
await Promise.all(Array.from({ length: WORKERS }, worker))

const notFound = await draw(NOT_FOUND)
for (const fault of notFound.faults) problems.push(`${NOT_FOUND} ${fault}`)
const crawlSeconds = Math.round((Date.now() - crawlStarted) / 1000)

/**
 * Draws one saved route again in the phone's dark view and returns what is wrong with it: an
 * error it threw or logged, a mode other than dark, a link to an address the site has no page
 * for, and each region that draws nothing.
 */
async function drawDark(phone, route) {
  const page = await phone.newPage()
  const faults = []
  page.on('pageerror', (error) => faults.push(`threw: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') faults.push(`logged an error: ${message.text()}`)
  })
  try {
    // The page's own load, and not the network falling quiet: a state a component's page draws
    // in a frame boots after the page has loaded, and a frame still loading is not measured.
    await page.goto(`${ORIGIN}${route}`, { waitUntil: 'load' })
    await page.waitForSelector('main h1, main [data-member="empty-state"]', { timeout: 30_000 })
    // Layout is final once the fonts are in and a frame has been drawn with them.
    await page.evaluate(async () => {
      const frame = () => new Promise((drawn) => globalThis.requestAnimationFrame(() => drawn()))
      await document.fonts.ready
      await frame()
      await frame()
    })
    await page.addScriptTag({ content: MEASURE })
    const read = await page.evaluate(async () => {
      await globalThis.motionEnded()
      const links = [...document.querySelectorAll('a[href^="/"]')]
        .filter((anchor) => anchor.closest('[data-specimen]') === null)
        .map((anchor) => anchor.getAttribute('href') ?? '')
        .filter((href) => !href.startsWith('//'))
      return {
        mode: document.documentElement.getAttribute('data-mode'),
        links,
        blank: globalThis.measureBlankRegions(),
      }
    })
    if (read.mode !== 'dark') {
      faults.push(`drew in "${read.mode}" mode where the device asks for dark`)
    }
    for (const href of read.links) {
      const next = routeOf(href)
      if (next === null || pages.has(next) || next === NOT_FOUND) continue
      if (next.startsWith(DEMOS_AT) && demoOf(`${next}/`) !== null) continue
      faults.push(`links to ${next}, and the site has no page there`)
    }
    for (const fault of read.blank)
      faults.push(`[${fault.kind}] ${fault.element}: ${fault.message}`)
  } catch (error) {
    faults.push(String(error))
  } finally {
    await page.close()
  }
  return faults
}

// The second pass, over every saved page and the unknown-address page, only when the first
// found nothing: a fault the first pass reports is not reported twice.
const phoneStarted = Date.now()
if (problems.length === 0) {
  const phone = await browser.newContext(PHONE_DARK)
  await phone.route(SAMPLE_PICTURES, (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }),
  )
  const routes = [...pages.keys(), NOT_FOUND]
  await Promise.all(
    Array.from({ length: WORKERS }, async () => {
      for (let route = routes.shift(); route !== undefined; route = routes.shift()) {
        for (const fault of await drawDark(phone, route)) {
          problems.push(`${route} at 375px dark ${fault}`)
        }
      }
    }),
  )
  await phone.close()
}
const phoneSeconds = Math.round((Date.now() - phoneStarted) / 1000)

// The picture a link preview shows: the top of the landing page, at the size
// the preview formats ask for.
const card = await context.newPage()
await card.setViewportSize({ width: 1200, height: 630 })
await card.goto(`${ORIGIN}/`, { waitUntil: 'networkidle' })
await card.waitForSelector('main h1')
await card.evaluate(() => document.fonts.ready)
const preview = await card.screenshot({ type: 'png' })
await card.close()

await browser.close()
server.close()

const routesByTitle = new Map()
for (const [route, title] of titles) {
  routesByTitle.set(title, [...(routesByTitle.get(title) ?? []), route])
}
for (const [title, routes] of routesByTitle) {
  if (routes.length > 1) problems.push(`${routes.sort().join(' and ')} share the title "${title}"`)
}

if (problems.length > 0) {
  fail(`${problems.length} fault(s):\n${problems.map((problem) => `  ${problem}`).join('\n')}`)
}
if (themeCss === '') fail('no page held the theme stylesheet, so the saved pages would be unthemed')

/**
 * The pairings' token blocks as a file. The application computes them at
 * startup and installs them as a `<style>`, which the saved pages do not keep,
 * because it is the same text on every page. A linked file is fetched once.
 */
const themeFile = `assets/themes-${createHash('sha256').update(themeCss).digest('hex').slice(0, 8)}.css`
writeFileSync(join(DIST, themeFile), themeCss)
const themeLink = `<link rel="stylesheet" href="/${themeFile}">`
/**
 * The application adds a link for each chunk and stylesheet it loads, and the
 * browser serialises those with the address of the server that served the
 * crawl. A saved page names them from the root, so they resolve on the host that serves the site.
 */
const finish = (html) =>
  html.replaceAll(`${ORIGIN}/`, '/').replace('</head>', `${SAVED}${themeLink}</head>`)

for (const [route, html] of pages) {
  const file = join(DIST, route === '/' ? 'index.html' : `${route.slice(1)}.html`)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, finish(html))
}
writeFileSync(join(DIST, '404.html'), finish(notFound.html))
writeFileSync(join(DIST, 'og.png'), preview)
// The build's manifest is the routes' check's input and no page's, and a host would serve it with
// the site. It stays until the pages are written, so `--no-build` can run again after a fault.
rmSync(join(DIST, dirname(MANIFEST)), { recursive: true, force: true })

const robots = ['User-agent: *', 'Allow: /']
if (SITE_URL !== null) {
  const urls = [...pages.keys()].sort().map((route) => `${SITE_URL}${route === '/' ? '' : route}`)
  writeFileSync(
    join(DIST, 'sitemap.xml'),
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map((url) => `  <url><loc>${url}</loc></url>`),
      '</urlset>',
      '',
    ].join('\n'),
  )
  robots.push(`Sitemap: ${SITE_URL}/sitemap.xml`)
}
writeFileSync(join(DIST, 'robots.txt'), `${robots.join('\n')}\n`)

console.log(
  `site: ${pages.size} pages written to apps/docs/dist ` +
    `(${crawlSeconds}s to crawl, ${phoneSeconds}s at 375px dark)`,
)
if (SITE_URL === null) {
  console.log(
    'site: VITE_SITE_URL is not set, so the pages carry no canonical link, preview image URL or structured data and there is no sitemap',
  )
}
