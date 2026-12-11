#!/usr/bin/env node
/**
 * `pnpm gate:astro` is the Astro check. It builds an Astro site
 * (`scripts/astro-app/`) with the React integration, from the published builds
 * of the engine, the rules, the React foundation and the React vocabulary,
 * and checks what a host that renders on the server decides:
 *
 *  - with scripting off, the members' markup is in the page the build wrote,
 *    drawn with a box and the theme's colours and type; every class it names
 *    is styled by a stylesheet the page links, a member only the server
 *    renders included (`scripts/astro-app/astro.config.mjs` says what that
 *    takes); the theme's sheet is linked in `<head>`, after the pre-paint
 *    script, which comes first; an Accordion with `keepMounted` carries its
 *    closed answers;
 *  - the pre-paint script applies a stored mode before the first paint;
 *  - with scripting on, the members with no client directive load no script,
 *    the island (`client:load`) hydrates with no error or warning in the
 *    console and works, and no member moves: every member's box is the same
 *    before the island's script runs and after it has hydrated, Chromium
 *    reports no layout shift once the island's script runs, and the page's
 *    cumulative layout shift, which the web fonts' swap may give before any
 *    script runs, stays under `SHIFT_BOUND`.
 *
 * Astro and its React integration are not dependencies of this repository.
 * They are pinned in the fixture's own `package.json`. What the site installs
 * from the npm registry (those two and the theme's font packages) is listed
 * with every version it resolves to in `scripts/astro-app/npm/`, a manifest
 * and its `package-lock.json`, and installed from them into
 * `scripts/astro-app/dist/deps/` with `npm ci --ignore-scripts`, once for each
 * lockfile: no version floats and no package's install script runs, since
 * `pnpm publish:packages` runs this check on a machine signed in to npm. The
 * lockfile names only packages from the registry, each by version and
 * integrity, so it holds until a pin changes; a site that wants other
 * packages than the manifest lists fails the check and names the command
 * that writes the lockfile again. A registry that cannot be reached fails
 * the check, and says so. React is this repository's, linked in place of the
 * copy npm installs as the integration's peer, so the integration, the
 * members and the libraries the members are built on import one React. Everything else is
 * assembled as `packages/cli/consumer-app.ts` assembles an app: each of our
 * packages as npm would publish it, from its `dist`, and every other
 * dependency linked. The theme is the one `polymorph add theme:plain`
 * compiles, which an Astro layout imports and whose pre-paint script it
 * inlines (`docs/consuming.md`, "A site a server renders"). The CLI refuses
 * to write into a checkout of polymorph, so it runs on a copy of the fixture
 * in a temporary directory. The assembled site is left in
 * `scripts/astro-app/dist/app` after a run, for reading a failure.
 *
 * `node scripts/gate-astro.mjs [--no-build]`: `--no-build` skips building the
 * four packages, for a tree whose `pnpm build:packages` has just run, which is
 * how `pnpm gate` runs this as its last step. `docs/verification.md` has the
 * check's place among the gates.
 */

import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import { chromium } from 'playwright'

import { installNodeModules } from '../packages/cli/consumer-app.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURE = join(ROOT, 'scripts/astro-app')
const APP = join(FIXTURE, 'dist/app')
const DEPS = join(FIXTURE, 'dist/deps')
/** The site's dependencies from the npm registry, with the lockfile `npm ci` installs them from. */
const LOCKED = join(FIXTURE, 'npm')
const CLI = join(ROOT, 'packages/cli/bin/polymorph.js')
const ENV = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', POLYMORPH_REPOSITORY: ROOT }

/** The packages the site installs, in the order their builds depend on each other. */
const PACKAGES = ['engine', 'rules', 'react', 'react-ui']

/**
 * The cumulative layout shift a page may report, all of it from the web fonts swapping in before
 * any script runs. Chromium counts a layout shift above 0.1 as poor.
 */
const SHIFT_BOUND = 0.001

/** The packages the site takes from this repository's install, as one copy for every importer. */
const SHARED = ['react', 'react-dom']

const args = process.argv.slice(2)
const unknown = args.filter((arg) => arg !== '--no-build')
if (unknown.length > 0) {
  process.stderr.write(`gate:astro: unknown argument ${unknown.join(', ')}. Expected --no-build.\n`)
  process.exit(1)
}

if (!existsSync(chromium.executablePath())) {
  process.stderr.write(
    'gate:astro: chromium not installed for Playwright. Run:\n  pnpm exec playwright install chromium\n',
  )
  process.exit(1)
}

const started = Date.now()
const say = (line) => process.stderr.write(`gate:astro: ${line}\n`)

function fail(message) {
  process.stderr.write(`gate:astro: ${message}\n`)
  process.exit(1)
}

/** Every check that failed, as `what, and what was found instead`. */
const failures = []
let checks = 0

/** Records one check. `found` is what a failure prints beside the check's name. */
function check(name, passed, found) {
  checks += 1
  if (passed === true) return
  const detail = found === undefined ? '' : `\n      ${String(found).split('\n').join('\n      ')}`
  failures.push(`${name}${detail}`)
}

/** A command run to its end, with its exit code and everything it printed. */
function run(command, commandArgs, cwd = APP) {
  const result = spawnSync(command, commandArgs, { cwd, env: ENV, encoding: 'utf8' })
  return { code: result.status ?? 1, output: `${result.stdout ?? ''}${result.stderr ?? ''}` }
}

const lastLines = (text, count = 30) => text.trim().split('\n').slice(-count).join('\n')

/* -------------------------------------------------------------------------- */
/* The site                                                                   */
/* -------------------------------------------------------------------------- */

function buildPackages() {
  for (const name of PACKAGES) {
    say(`building @polymorph/${name}`)
    const built = run('pnpm', ['--filter', `@polymorph/${name}`, 'build'], ROOT)
    if (built.code !== 0) fail(`the build of @polymorph/${name} failed\n${lastLines(built.output)}`)
  }
}

/**
 * The fixture with its theme installed by the CLI, copied to `dist/app`. The
 * CLI runs first, because it adds the theme's font packages to the manifest
 * the install reads.
 */
function assemble() {
  const staged = mkdtempSync(join(tmpdir(), 'polymorph-astro-'))
  try {
    for (const entry of readdirSync(FIXTURE)) {
      if (['dist', 'npm', 'README.md', 'node_modules'].includes(entry)) continue
      cpSync(join(FIXTURE, entry), join(staged, entry), { recursive: true })
    }
    const added = run(process.execPath, [CLI, 'add', 'theme:plain'], staged)
    if (added.code !== 0) fail(`polymorph add theme:plain failed\n${lastLines(added.output)}`)
    rmSync(APP, { recursive: true, force: true })
    mkdirSync(dirname(APP), { recursive: true })
    cpSync(staged, APP, { recursive: true })
  } finally {
    rmSync(staged, { recursive: true, force: true })
  }
}

/**
 * The site's dependencies that are neither ours nor shared, installed from the
 * npm registry into `dist/deps` by `npm ci` from the manifest and lockfile in
 * `scripts/astro-app/npm/`, with no install script run. The install is kept
 * while the lockfile is the same. The shared packages npm installed as peers
 * are then links to this repository's copies.
 */
function installDependencies() {
  const manifest = JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8'))
  const wanted = Object.fromEntries(
    Object.entries({ ...manifest.dependencies, ...manifest.devDependencies })
      .filter(([name]) => !name.startsWith('@polymorph/') && !SHARED.includes(name))
      .sort(([one], [other]) => one.localeCompare(other)),
  )
  const lockedManifest = JSON.parse(readFileSync(join(LOCKED, 'package.json'), 'utf8'))
  const locked = Object.fromEntries(
    Object.entries(lockedManifest.dependencies ?? {}).sort(([one], [other]) =>
      one.localeCompare(other),
    ),
  )
  if (JSON.stringify(wanted) !== JSON.stringify(locked)) {
    fail(
      'the site installs other packages from the npm registry than scripts/astro-app/npm/package.json ' +
        `lists.\n  the site:     ${JSON.stringify(wanted)}\n  the manifest: ${JSON.stringify(locked)}\n` +
        'Write the site’s list into that manifest, then write its lockfile again with:\n' +
        '  cd scripts/astro-app/npm && npm install --package-lock-only --ignore-scripts',
    )
  }
  const lockfile = readFileSync(join(LOCKED, 'package-lock.json'), 'utf8')
  const installed = join(DEPS, 'node_modules/.polymorph-installed')
  if (!existsSync(installed) || readFileSync(installed, 'utf8') !== lockfile) {
    say(
      `installing ${Object.keys(wanted).join(', ')} from the npm registry, as the lockfile pins them`,
    )
    rmSync(DEPS, { recursive: true, force: true })
    mkdirSync(DEPS, { recursive: true })
    cpSync(join(LOCKED, 'package.json'), join(DEPS, 'package.json'))
    cpSync(join(LOCKED, 'package-lock.json'), join(DEPS, 'package-lock.json'))
    const npm = run(
      'npm',
      ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--loglevel=error'],
      DEPS,
    )
    if (npm.code !== 0) {
      fail(
        'npm could not install the site’s dependencies from the registry. The check needs ' +
          `registry.npmjs.org (or the registry npm is configured with) to install ${Object.keys(wanted).join(', ')}, ` +
          'and a lockfile in scripts/astro-app/npm that matches its manifest.\n' +
          lastLines(npm.output),
      )
    }
    writeFileSync(installed, lockfile)
  }
  for (const name of SHARED) {
    const own = realpathSync(join(ROOT, 'packages/react-ui/node_modules', name))
    const target = join(DEPS, 'node_modules', name)
    rmSync(target, { recursive: true, force: true })
    symlinkSync(own, target, 'dir')
  }
}

/* -------------------------------------------------------------------------- */
/* The checks                                                                 */
/* -------------------------------------------------------------------------- */

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
}

/** The built site, served as plain files. */
async function serve(root) {
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname
    const file = normalize(
      join(root, decodeURIComponent(path.endsWith('/') ? `${path}index.html` : path)),
    )
    if (!file.startsWith(root) || !existsSync(file)) {
      response.writeHead(404, { 'content-type': 'text/plain' })
      response.end('not found')
      return
    }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    response.end(readFileSync(file))
  })
  await new Promise((listening) => server.listen(0, '127.0.0.1', listening))
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }
}

/** What each member draws, in document order: its box, rounded to the pixel, and the theme's styles. Run in the page. */
function drawn() {
  return [...document.querySelectorAll('[data-member]')].map((element) => {
    const box = element.getBoundingClientRect()
    const style = getComputedStyle(element)
    return {
      at: element.getAttribute('data-member'),
      box: [box.x, box.y, box.width, box.height].map(Math.round).join(' '),
      style: [style.color, style.backgroundColor, style.fontFamily, style.fontSize].join(' / '),
    }
  })
}

/** Where two lists of what members draw differ, at most four of them, as text. */
function differences(before, after) {
  if (before.length !== after.length)
    return `${before.length} members before, ${after.length} after`
  return before
    .flatMap((one, index) => {
      const other = after[index]
      if (one.at !== other.at) return [`${one.at} became ${other.at}`]
      if (one.box !== other.box) return [`${one.at}: box ${one.box} became ${other.box}`]
      if (one.style !== other.style) return [`${one.at}: ${one.style} became ${other.style}`]
      return []
    })
    .slice(0, 4)
    .join('; ')
}

/** A page whose console errors and warnings, and uncaught errors, are collected. */
async function watched(context, messages) {
  const page = await context.newPage()
  page.on('pageerror', (error) => messages.push(`uncaught: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') {
      messages.push(`${message.type()}: ${message.text()}`)
    }
  })
  return page
}

/** Resolves once the stylesheets and fonts have loaded and the page has had time to paint. */
async function painted(page) {
  await page.waitForFunction(
    () =>
      document.querySelector('[data-member="accordion"]') !== null &&
      [...document.styleSheets].length > 0 &&
      document.fonts.status === 'loaded',
    null,
    { polling: 50 },
  )
  await page.waitForTimeout(200)
}

async function scriptingOff(browser, origin) {
  const context = await browser.newContext({ javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.goto(`${origin}/`, { waitUntil: 'load' })
    await painted(page)
    const members = await page.evaluate(drawn)
    const named = new Set(members.map(({ at }) => at))
    for (const member of ['hero', 'card', 'button', 'badge', 'accordion', 'heading', 'text']) {
      check(`scripting off: the page holds a ${member}`, named.has(member), [...named].join(', '))
    }
    const empty = members.filter(({ box }) => {
      const [, , width, height] = box.split(' ').map(Number)
      return width === 0 || height === 0
    })
    check(
      'scripting off: every member is drawn with a box',
      empty.length === 0,
      empty.map(({ at, box }) => `${at} ${box}`).join('; '),
    )
    const undefinedClasses = await page.evaluate(() => {
      const selectors = []
      const read = (rules) => {
        for (const rule of rules) {
          if (rule.selectorText !== undefined) selectors.push(rule.selectorText)
          if (rule.cssRules !== undefined) read(rule.cssRules)
        }
      }
      for (const sheet of document.styleSheets) read(sheet.cssRules)
      const text = selectors.join('\n')
      const named = new Set(
        [...document.body.querySelectorAll('[class]')].flatMap((element) => [...element.classList]),
      )
      return [...named].filter((name) => !text.includes(`.${name}`))
    })
    check(
      'scripting off: every class the server’s markup names is styled by a stylesheet the page loads',
      undefinedClasses.length === 0,
      undefinedClasses.join(', '),
    )
    check(
      'scripting off: a closed Accordion answer is in the markup (keepMounted)',
      await page.evaluate(() => document.body.innerHTML.includes('Thirty days, no reason needed.')),
    )
    const head = await page.evaluate(() => {
      const elements = [...document.head.children]
      const prepaint = elements.findIndex(
        (element) => element.localName === 'script' && element.textContent.includes('pm-mode'),
      )
      const sheets = elements
        .map((element, index) => [element, index])
        .filter(
          ([element]) =>
            (element.localName === 'link' && element.rel === 'stylesheet') ||
            element.localName === 'style',
        )
        .map(([, index]) => index)
      return { prepaint, sheets }
    })
    check(
      'scripting off: the pre-paint script comes first in <head>, before the stylesheets',
      head.prepaint === 0 && head.sheets.length > 0 && head.sheets.every((index) => index > 0),
      JSON.stringify(head),
    )
    const themed = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement)
      // The Hero's Button is static, so its stylesheet reaches the page only through the server build.
      const solid = document.querySelector(
        '[data-member="hero"] [data-member="button"][data-variant="solid"]',
      )
      const title = document.querySelector('[data-member="hero"] h1')
      const body = getComputedStyle(document.body)
      return {
        token: root.getPropertyValue('--pm-accent-bg').trim(),
        solid: solid === null ? null : getComputedStyle(solid).backgroundColor,
        font: body.fontFamily,
        title: title === null ? 0 : parseFloat(getComputedStyle(title).fontSize),
        body: parseFloat(body.fontSize),
      }
    })
    check(
      'scripting off: the theme styles the members, the static ones included',
      themed.token !== '' &&
        themed.solid !== null &&
        !['rgba(0, 0, 0, 0)', 'rgb(239, 239, 239)'].includes(themed.solid) &&
        themed.font.includes('Geist') &&
        themed.title > 2 * themed.body,
      JSON.stringify(themed),
    )
    return members
  } finally {
    await context.close()
  }
}

async function storedMode(browser, origin) {
  const context = await browser.newContext({ colorScheme: 'light' })
  try {
    const messages = []
    const page = await watched(context, messages)
    await page.addInitScript(() => localStorage.setItem('pm-mode', 'dark'))
    // The mode is read as soon as the document's first element exists, before any stylesheet applies.
    await page.goto(`${origin}/`, { waitUntil: 'commit' })
    await page.waitForFunction(() => document.body !== null)
    const mode = await page.evaluate(() => document.documentElement.dataset.mode)
    check(
      'the pre-paint script applies a stored mode before the body is parsed',
      mode === 'dark',
      mode,
    )
  } finally {
    await context.close()
  }
}

async function scriptingOn(browser, origin, still) {
  const context = await browser.newContext()
  try {
    const messages = []
    const page = await watched(context, messages)
    await page.addInitScript(() => {
      globalThis.layoutShifts = []
      new window.PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          globalThis.layoutShifts.push({ value: entry.value, at: entry.startTime })
        }
      }).observe({ type: 'layout-shift', buffered: true })
    })
    let release = () => {}
    const held = new Promise((done) => {
      release = done
    })
    const scripts = []
    await page.route(/\/_astro\/.*\.js$/, async (route) => {
      scripts.push(new URL(route.request().url()).pathname)
      await held
      await route.continue()
    })
    await page.goto(`${origin}/`, { waitUntil: 'commit' })
    await painted(page)
    const before = await page.evaluate(drawn)
    check(
      'before the island hydrates, the page draws as it does with scripting off',
      differences(still, before) === '',
      differences(still, before),
    )
    const released = await page.evaluate(() => window.performance.now())
    release()
    await page.waitForFunction(
      () =>
        document.querySelectorAll('astro-island').length > 0 &&
        document.querySelectorAll('astro-island[ssr]').length === 0,
      null,
      { timeout: 15_000 },
    )
    await page.waitForTimeout(300)
    const after = await page.evaluate(drawn)
    check(
      'once the island hydrates, every member keeps its box and its styles',
      differences(before, after) === '',
      differences(before, after),
    )
    const shifts = await page.evaluate(() => globalThis.layoutShifts)
    const score = shifts.reduce((sum, { value }) => sum + value, 0)
    const hydrating = shifts.filter(({ at }) => at >= released)
    check(
      'Chromium reports no layout shift once the island’s script runs',
      hydrating.length === 0,
      hydrating.map(({ value }) => value).join(', '),
    )
    // The web fonts swap in for the fallback (`font-display: swap`) before any script runs, which
    // may move text by a few pixels: a score far below any a reader sees, and no member's box at
    // rest, which the comparisons above hold exactly.
    check(
      `Chromium's cumulative layout shift is under ${SHIFT_BOUND}`,
      score < SHIFT_BOUND,
      `cumulative score ${score}`,
    )
    check(
      'the members with no client directive load no script: one island on the page',
      (await page.evaluate(() => document.querySelectorAll('astro-island').length)) === 1,
    )
    await page.getByRole('button', { name: 'Add one' }).click()
    const counted = await page
      .getByText('1 added')
      .waitFor({ state: 'visible', timeout: 5_000 })
      .then(
        () => true,
        () => false,
      )
    check('the island works: its Button adds one', counted)
    check(
      'the console stays empty: no hydration error and no warning',
      messages.length === 0,
      messages.join('\n'),
    )
    check('the island loaded its scripts', scripts.length > 0)
  } finally {
    await context.close()
  }
}

/* -------------------------------------------------------------------------- */
/* The run                                                                    */
/* -------------------------------------------------------------------------- */

if (!args.includes('--no-build')) buildPackages()
say('assembling the site in scripts/astro-app/dist/app')
assemble()
installDependencies()
installNodeModules(APP, 'declared', [join(DEPS, 'node_modules')])

say('astro build')
const built = run(process.execPath, [join(APP, 'node_modules/astro/bin/astro.mjs'), 'build'])
check('astro build succeeds', built.code === 0, lastLines(built.output))

if (built.code === 0) {
  const server = await serve(join(APP, 'dist'))
  const browser = await chromium.launch()
  try {
    const still = await scriptingOff(browser, server.origin)
    await storedMode(browser, server.origin)
    await scriptingOn(browser, server.origin, still)
  } finally {
    await browser.close()
    server.close()
  }
}

const seconds = Math.round((Date.now() - started) / 1000)
if (failures.length > 0) {
  process.stderr.write(
    `\ngate:astro: ${failures.length} of ${checks} checks failed (${seconds} s)\n\n`,
  )
  for (const failure of failures) process.stderr.write(`  ✗ ${failure}\n`)
  process.exit(1)
}
say(`${checks} checks passed (${seconds} s)`)
