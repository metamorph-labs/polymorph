import { randomBytes } from 'node:crypto'
import {
  copyFileSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createServer, type Server } from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'

import type * as Playwright from 'playwright'
import { build } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { admitTheme } from '@polymorph/theme'

import { polymorphTheme, prepaintHash, type PolymorphThemeOptions } from './src/vite'

/**
 * A page built with the theme plugin, served with the strict Content Security Policies
 * `docs/content-security-policy.md` gives, in a real browser. The theme's stylesheet, a pairing
 * loaded later and the pre-paint script must apply, and the page must report no violation.
 *
 * The page is built twice, as the two routes are built. With Vite's `html.cspNonce`, the server
 * puts a fresh nonce into the page and the policy for each request. Without it, the policy is one
 * header for every request, and it lists the pre-paint script by `prepaintHash`. A third page
 * installs a sheet with the runtime's `installThemeCSS`, which needs the nonce: under the policy
 * without one, its `<style>` is refused, which shows the page reports what a policy blocks.
 *
 * Chromium runs in every gate. `PM_BROWSER_MATRIX=1` adds Firefox and WebKit, as it adds them
 * to the browser projects. The test lives at the package root, beside `vite.test.ts`, because it
 * is a node test that drives the browsers itself.
 */

const ROOT = process.cwd()
const playwright = createRequire(resolve(ROOT, 'package.json'))('playwright') as typeof Playwright

const ENGINES = (
  process.env.PM_BROWSER_MATRIX === '1' ? ['chromium', 'firefox', 'webkit'] : ['chromium']
) as readonly ('chromium' | 'firefox' | 'webkit')[]

/** The placeholder Vite writes for the nonce, which the server replaces for each request. */
const NONCE_SLOT = 'PM_CSP_NONCE'

// The real path, because the build names its pages relative to the root, and macOS's temporary
// directory is reached through a link.
const fixture = realpathSync(mkdtempSync(join(tmpdir(), 'polymorph-csp-')))

/**
 * Two house systems: `journal` follows the device and draws a grain texture, a `data:` image in
 * the sheet; `terminal` opens dark. `journal` × `ochre` is a pairing loaded when it is chosen.
 */
const THEME: PolymorphThemeOptions = {
  systems: ['journal.json', 'terminal.json'],
  palettes: ['umber.json', 'petrol.json', 'ochre.json'],
  pairings: [{ system: 'journal', palette: 'ochre' }],
  // The font packages are not installed where the fixture is built. A font file is an asset the
  // build emits under the page's own origin, which `font-src 'self'` allows.
  fonts: false,
}

/** Each route's policy, as the document gives it. `{nonce}` is the request's nonce. */
const POLICY = {
  nonce: [
    "default-src 'self'",
    "script-src 'self' 'nonce-{nonce}'",
    "style-src 'self' 'nonce-{nonce}'",
    "style-src-attr 'none'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
  ],
  hash: [
    "default-src 'self'",
    "script-src 'self' {hash}",
    "style-src 'self'",
    "style-src-attr 'none'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
  ],
} as const

type Route = keyof typeof POLICY

const page = (script: string) =>
  `<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>csp</title>\n  </head>\n  <body>\n    <p>Theme</p>\n    <script type="module" src="./${script}"></script>\n  </body>\n</html>\n`

/** Writes the fixture's documents and pages. */
function writeFixture(): void {
  for (const name of ['journal', 'terminal']) {
    copyFileSync(resolve(ROOT, `design/systems/${name}.json`), join(fixture, `${name}.json`))
  }
  for (const name of ['umber', 'petrol', 'ochre']) {
    copyFileSync(resolve(ROOT, `design/palettes/${name}.json`), join(fixture, `${name}.json`))
  }
  writeFileSync(join(fixture, 'index.html'), page('main.js'))
  writeFileSync(join(fixture, 'runtime.html'), page('runtime.js'))
  // The texture is drawn, so the browser loads its `data:` image under the policy.
  writeFileSync(join(fixture, 'page.css'), 'body { background-image: var(--pm-texture-page); }\n')
  writeFileSync(
    join(fixture, 'main.js'),
    [
      "import { ensurePairing } from 'virtual:polymorph/theme'",
      "import { setPalette } from '@polymorph/engine/runtime'",
      "import './page.css'",
      "ensurePairing('journal', 'ochre').then(() => {",
      "  setPalette('ochre')",
      '  window.__pairing = true',
      '})',
      '',
    ].join('\n'),
  )
  const read = (name: string): unknown =>
    JSON.parse(readFileSync(join(fixture, `${name}.json`), 'utf8'))
  const admitted = admitTheme({ system: read('journal'), palette: read('umber') })
  if (!admitted.lawful) throw new Error('csp fixture: journal × umber does not admit')
  writeFileSync(
    join(fixture, 'runtime.js'),
    [
      "import { installThemeCSS } from '@polymorph/engine/runtime'",
      "document.documentElement.setAttribute('data-system', 'journal')",
      "document.documentElement.setAttribute('data-palette', 'umber')",
      `installThemeCSS(${JSON.stringify(admitted.css)})`,
      'window.__installed = true',
      '',
    ].join('\n'),
  )
}

/** Builds the fixture for one route, into its own directory. */
async function buildRoute(route: Route): Promise<string> {
  const outDir = join(fixture, `dist-${route}`)
  await build({
    root: fixture,
    configFile: false,
    logLevel: 'silent',
    plugins: [polymorphTheme(THEME)],
    resolve: {
      alias: {
        '@polymorph/engine/runtime': resolve(ROOT, 'packages/engine/src/runtime.ts'),
      },
    },
    ...(route === 'nonce' ? { html: { cspNonce: NONCE_SLOT } } : {}),
    build: {
      outDir,
      emptyOutDir: true,
      rolldownOptions: {
        input: { index: join(fixture, 'index.html'), runtime: join(fixture, 'runtime.html') },
      },
    },
  })
  return outDir
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
}

/** Serves `dir` with the route's policy on every response, a fresh nonce for each page. */
function serve(dir: string, route: Route, hash: string): Promise<{ server: Server; url: string }> {
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname
    const file = join(dir, path === '/' ? 'index.html' : path)
    let body: Buffer
    try {
      body = readFileSync(file)
    } catch {
      response.writeHead(404).end()
      return
    }
    const nonce = randomBytes(16).toString('base64')
    const policy = POLICY[route].join('; ').replaceAll('{nonce}', nonce).replace('{hash}', hash)
    const type = TYPES[extname(file)] ?? 'application/octet-stream'
    const text = type.startsWith('text/html')
      ? Buffer.from(body.toString('utf8').replaceAll(NONCE_SLOT, nonce))
      : body
    response.writeHead(200, { 'content-type': type, 'content-security-policy': policy })
    response.end(text)
  })
  return new Promise((done) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address !== null ? address.port : 0
      done({ server, url: `http://127.0.0.1:${port}` })
    })
  })
}

interface Visit {
  violations: { directive: string; blocked: string; sample: string }[]
  /** `data-mode` as the inline script set it, before any module ran. */
  prepaintMode: string | null
  mode: string | null
  palette: string | null
  background: string
  texture: string
  done: boolean
}

/**
 * Opens `path` with `pm-mode` stored as `dark`, and reads what applied. An init script, which
 * the policy does not govern, records each violation the page reports and the mode the inline
 * script sets: the inline script is `document.currentScript` while it runs, and a module is not.
 */
async function visit(
  browser: Playwright.Browser,
  url: string,
  flag: '__pairing' | '__installed',
): Promise<Visit> {
  const context = await browser.newContext()
  const tab = await context.newPage()
  await tab.addInitScript(() => {
    const record = window as unknown as {
      __violations: { directive: string; blocked: string; sample: string }[]
      __prepaintMode: string | null
    }
    record.__violations = []
    record.__prepaintMode = null
    document.addEventListener('securitypolicyviolation', (event) => {
      record.__violations.push({
        directive: event.effectiveDirective,
        blocked: event.blockedURI,
        sample: event.sample,
      })
    })
    const setAttribute = Element.prototype.setAttribute
    Element.prototype.setAttribute = function (name: string, value: string) {
      const running = document.currentScript
      if (name === 'data-mode' && running !== null && !running.hasAttribute('src')) {
        record.__prepaintMode = value
      }
      setAttribute.call(this, name, value)
    }
    try {
      localStorage.setItem('pm-mode', 'dark')
    } catch {
      /* about:blank has no storage; the page's own origin does */
    }
  })
  await tab.goto(url)
  await tab.waitForFunction(
    (name) => (window as unknown as Record<string, unknown>)[name] === true,
    flag,
    { timeout: 10_000 },
  )
  // A violation event is queued as a task, so the reading waits for one more frame.
  await tab.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 50))))
  const result = await tab.evaluate((name) => {
    const record = window as unknown as {
      __violations: Visit['violations']
      __prepaintMode: string | null
    }
    const html = document.documentElement
    const style = getComputedStyle(html)
    return {
      violations: record.__violations,
      prepaintMode: record.__prepaintMode,
      mode: html.getAttribute('data-mode'),
      palette: html.getAttribute('data-palette'),
      background: style.getPropertyValue('--pm-bg-app').trim(),
      texture: getComputedStyle(document.body).backgroundImage,
      done: (window as unknown as Record<string, unknown>)[name] === true,
    }
  }, flag)
  await context.close()
  return result
}

writeFixture()
afterAll(() => rmSync(fixture, { recursive: true, force: true }))

for (const route of ['nonce', 'hash'] as const) {
  describe(`a page under the ${route === 'nonce' ? 'nonce' : 'hash'} policy`, () => {
    let served: { server: Server; url: string }
    const hash = prepaintHash(THEME, fixture)

    beforeAll(async () => {
      served = await serve(await buildRoute(route), route, hash)
    }, 60_000)
    afterAll(() => new Promise<void>((done) => served.server.close(() => done())))

    for (const engine of ENGINES) {
      it(`applies the theme, a later pairing and the pre-paint script with no violation, in ${engine}`, async () => {
        const browser = await playwright[engine].launch()
        try {
          const seen = await visit(browser, `${served.url}/index.html`, '__pairing')
          expect(seen.violations).toEqual([])
          // The inline script applied the stored mode before any module ran.
          expect(seen.prepaintMode).toBe('dark')
          expect(seen.mode).toBe('dark')
          // The pairing loaded when it was chosen applied: only its own stylesheet has a block
          // for `ochre`, and the eager sheet's link was the one that brought the base.
          expect(seen.palette).toBe('ochre')
          expect(seen.background).not.toBe('')
          // The grain texture is a `data:` image, which `img-src data:` allows.
          expect(seen.texture).toMatch(/^url\("data:image\/svg\+xml/)

          const installed = await visit(browser, `${served.url}/runtime.html`, '__installed')
          if (route === 'nonce') {
            // `installThemeCSS` took the nonce from Vite's `<meta property="csp-nonce">`.
            expect(installed.violations).toEqual([])
            expect(installed.background).not.toBe('')
          } else {
            // With no nonce on the page, the runtime's `<style>` is refused and reported.
            expect(installed.violations.map(({ directive }) => directive)).toContain(
              'style-src-elem',
            )
            expect(installed.background).toBe('')
          }
        } finally {
          await browser.close()
        }
      }, 60_000)
    }
  })
}
