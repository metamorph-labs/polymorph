#!/usr/bin/env node
/**
 * Walks the running app in a real browser and writes what it saw.
 *
 *   node apps/trips/scripts/walk.mjs <base-url> <out-dir>
 *
 * For every screen it loads the address, at 375 and 1280 pixels wide, in light and dark, in two
 * themes. It saves a screenshot of each, runs axe on each, measures its layout with
 * `measureLayout` from `@polymorph/engine/testing`, and records every console message and page
 * error. It then walks the flows a person does: the sign-in, a search, a booking from start to
 * finish, cancelling a booking, a scripted assistant turn with its approval, a stopped reply and
 * a change of currency, and measures every screen again in the longest currency. `report.json` in
 * the out directory holds the result, and the exit code is 1 when a flow failed, the console was
 * not clean, the measure found a layout fault, or axe found a violation the app can answer for. A
 * colour-contrast violation is a pairing's colours, which the app does not choose, so the report
 * holds those apart and they do not fail the walk.
 *
 * The base URL is the app's Vite dev server, which serves the measure's source to the page.
 */
/* global window, document -- the functions handed to the page run there. */
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { chromium } from 'playwright'

const require = createRequire(import.meta.url)
const [base = 'http://localhost:5274', out = 'walk'] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
/** The layout measure's source, as the dev server serves a file of the workspace. */
const MEASURE = `/@fs${resolve(dirname(fileURLToPath(import.meta.url)), '../../../packages/engine/src/testing/measure.ts')}`

const SCREENS = [
  ['sign-in', '/sign-in', false],
  ['explore', '/explore', true],
  ['stay', '/stays/lisbon-tile-house', true],
  ['book-dates', '/stays/lisbon-tile-house/book/dates', true],
  ['book-room', '/stays/lisbon-tile-house/book/room', true],
  ['book-details', '/stays/lisbon-tile-house/book/details', true],
  ['trips', '/trips', true],
  ['itinerary', '/trips/trip-lisbon', true],
  ['itinerary-booking', '/trips/trip-lisbon/bookings/li-1', true],
  ['budget', '/trips/trip-lisbon/budget', true],
  ['assistant', '/assistant', true],
  ['settings', '/settings', true],
  ['not-found', '/nowhere', true],
]
const WIDTHS = [
  [375, 812],
  [1280, 800],
]
const THEMES = [
  ['pebble', 'azure'],
  ['journal', 'umber'],
]
const MODES = ['light', 'dark']
const COMPARE = [
  ['plain', 'neutral', 'light'],
  ['pop', 'orchid', 'light'],
  ['terminal', 'petrol', 'dark'],
]

const report = { base, screens: [], flows: [], console: [], axe: [], contrast: [], layout: [] }
const file = (violation, label) =>
  (violation.id === 'color-contrast' ? report.contrast : report.axe).push({ label, ...violation })
const browser = await chromium.launch()

/** A page whose console and errors are recorded under `label`. */
async function newPage({ width, height, signedIn, system, palette, mode }) {
  const context = await browser.newContext({ viewport: { width, height }, locale: 'en-GB' })
  await context.addInitScript(
    ([signed, sys, pal, mod]) => {
      if (signed) window.localStorage.setItem('outbound:signed-in', 'yes')
      else window.localStorage.removeItem('outbound:signed-in')
      if (sys) window.localStorage.setItem('trips:pm-system', sys)
      if (pal) window.localStorage.setItem('trips:pm-palette', pal)
      if (mod) window.localStorage.setItem('trips:pm-mode', mod)
    },
    [signedIn, system ?? null, palette ?? null, mode ?? null],
  )
  const page = await context.newPage()
  const messages = []
  page.on('console', (message) => {
    const type = message.type()
    if (type === 'error' || type === 'warning') messages.push(`${type}: ${message.text()}`)
  })
  page.on('pageerror', (error) => messages.push(`pageerror: ${error.message}`))
  return { page, context, messages }
}

async function axe(page) {
  await page.evaluate(axeSource)
  const result = await page.evaluate(() =>
    window.axe.run(document, { resultTypes: ['violations'] }),
  )
  return result.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.slice(0, 5).map((node) => ({
      target: node.target.join(' '),
      summary: node.any[0]?.message ?? '',
    })),
  }))
}

/** The page's layout faults, as `measureLayout` names them. */
async function measure(page) {
  const { faults } = await page.evaluate(
    async (path) => (await import(/* @vite-ignore */ path)).measureLayout(),
    MEASURE,
  )
  return faults
}

/**
 * Each wearing of the app a screen is opened in. The review set is two pairings in both modes.
 * The comparison set is the three pairings every Outbound app is pictured in, each file named
 * `compare-<theme>-<width>-<screen>.png` so the three apps' pictures sit side by side.
 */
const WEARINGS = [
  ...THEMES.flatMap(([system, palette]) =>
    MODES.map((mode) => ({
      system,
      palette,
      mode,
      label: (name, width) => `${name}-${width}-${system}-${mode}`,
    })),
  ),
  ...COMPARE.map(([system, palette, mode]) => ({
    system,
    palette,
    mode,
    label: (name, width) => `compare-${system}-${width}-${name}`,
  })),
]

for (const { system, palette, mode, label: labelOf } of WEARINGS) {
  {
    for (const [width, height] of WIDTHS) {
      for (const [name, path, signedIn] of SCREENS) {
        const label = labelOf(name, width)
        const { page, context, messages } = await newPage({
          width,
          height,
          signedIn,
          system,
          palette,
          mode,
        })
        await page.goto(base + path, { waitUntil: 'networkidle' })
        await page.waitForTimeout(name === 'trips' ? 1200 : 500)
        const worn = await page.evaluate(() => [
          document.documentElement.getAttribute('data-system'),
          document.documentElement.getAttribute('data-mode'),
        ])
        await page.screenshot({ path: join(out, `${label}.png`), fullPage: false })
        const violations = await axe(page)
        const faults = await measure(page)
        report.screens.push({
          label,
          path,
          worn,
          faults: faults.length,
          violations: violations.length,
          console: messages.length,
        })
        for (const fault of faults) report.layout.push({ label, ...fault })
        for (const violation of violations) file(violation, label)
        for (const message of messages) report.console.push({ label, message })
        await context.close()
      }
    }
  }
}

/** Runs one flow at one width and records whether it passed. */
async function flow(name, width, signedIn, run, theme = {}) {
  const { page, context, messages } = await newPage({ width, height: 800, signedIn, ...theme })
  // A picture is taken once what just opened has finished moving.
  const shot = async (step) => {
    await page.waitForTimeout(600)
    await page.screenshot({ path: join(out, `flow-${name}-${width}-${step}.png`) })
  }
  let failure = null
  try {
    await run(page, shot)
  } catch (error) {
    failure = String(error?.message ?? error).split('\n')[0]
    await shot('failed').catch(() => undefined)
  }
  const violations = failure === null ? await axe(page) : []
  report.flows.push({
    name,
    width,
    passed: failure === null,
    failure,
    console: messages.length,
    violations: violations.length,
  })
  for (const violation of violations) file(violation, `flow-${name}-${width}`)
  for (const message of messages) report.console.push({ label: `flow-${name}-${width}`, message })
  await context.close()
}

/** Picks an option of a Select, which is a button that opens a list. */
async function choose(page, field, option) {
  await page.getByRole('combobox', { name: field }).click()
  await page.getByRole('option', { name: option }).click()
}

const heading = (page, name) => page.getByRole('heading', { name, exact: true }).waitFor()

for (const [width] of WIDTHS) {
  await flow('sign-in-keyboard', width, false, async (page, shot) => {
    await page.goto(`${base}/trips/trip-kyoto`)
    await heading(page, 'Sign in to Outbound')
    await page.getByRole('textbox').focus()
    await page.keyboard.type('2079460958')
    // Enter in the field sends the code. The new step's title takes focus, and the code is next.
    await page.keyboard.press('Enter')
    await page.getByText('Any six digits work', { exact: false }).waitFor()
    await shot('code')
    await page.keyboard.press('Tab')
    await page.keyboard.type('246810')
    // The address that was asked for loads once the person is in.
    await heading(page, 'Kyoto with the family')
  })

  await flow('search', width, true, async (page, shot) => {
    await page.goto(`${base}/explore`)
    // On a phone the filters fold behind one control; on a wide page they are in the row.
    if (width < 600) {
      await page.getByRole('button', { name: 'Filters' }).click()
      await page.getByText('Price per night').waitFor()
      await shot('filters')
      await page.keyboard.press('Escape')
    } else {
      await page.getByText('Price per night').waitFor()
      await shot('filters')
    }
    await page.getByRole('searchbox').fill('zzz')
    await page.getByText('No stays match').waitFor()
    await shot('empty')
    await page.getByRole('button', { name: 'Clear filters' }).last().click()
    await page.getByText('6 of 6 results').waitFor()
    await page.getByRole('searchbox').fill('marrakech')
    await page.getByText('1 of 6 results').waitFor()
    await page.getByRole('link', { name: 'Riad Zitoun' }).click()
    await heading(page, 'Riad Zitoun')
    // The picture on show opens the lightbox.
    await page.locator('[data-detail-page-part="media"] [data-pressable]').first().click()
    await page.getByRole('dialog', { name: 'Photos of Riad Zitoun' }).waitFor()
    await shot('lightbox')
    await page.keyboard.press('Escape')
  })

  await flow('book-keyboard', width, true, async (page, shot) => {
    await page.goto(`${base}/stays/lisbon-tile-house`)
    await page.getByRole('link', { name: 'Book', exact: true }).click()
    await heading(page, 'Book The Tile House')
    // A refused step first: no dates.
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('link', { name: 'Choose your dates' }).click()
    await shot('refused')
    // The summary's link put focus in the first date segment. Type both dates, a month ahead.
    const start = new Date(Date.now() + 30 * 86_400_000)
    const end = new Date(Date.now() + 33 * 86_400_000)
    const digits = (date) =>
      `${String(date.getDate()).padStart(2, '0')}${String(date.getMonth() + 1).padStart(2, '0')}${date.getFullYear()}`
    await page.keyboard.type(digits(start) + digits(end))
    await page.getByText(', 3 nights', { exact: false }).waitFor()
    await page.getByRole('button', { name: 'Continue' }).click()
    const rooms = page.getByRole('radiogroup', { name: 'Room' })
    await rooms.waitFor()
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('link', { name: 'Choose a room' }).waitFor()
    await rooms.getByRole('radio').first().focus()
    await page.keyboard.press('Space')
    await shot('room')
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: 'Confirm booking' }).click()
    await page.getByRole('dialog', { name: 'Confirm this booking?' }).waitFor()
    await shot('confirm')
    await page.getByRole('button', { name: 'Confirm', exact: true }).click()
    await heading(page, 'Trips')
    await page.getByText('Booked. It is in your trips.').first().waitFor()
    await page.getByText('The Tile House, Lisbon').first().waitFor()
    await shot('booked')
  })

  await flow('cancel-booking', width, true, async (page, shot) => {
    await page.goto(`${base}/trips/trip-lisbon`)
    await page.getByRole('link', { name: /LHR to LIS/ }).click()
    await page.getByRole('heading', { name: 'LHR to LIS' }).waitFor()
    await shot('booking')
    await page.getByRole('button', { name: 'Show ticket' }).click()
    await page.getByRole('dialog', { name: 'Ticket for LHR to LIS' }).waitFor()
    await shot('ticket')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Cancel booking' }).click()
    const dialog = page.getByRole('alertdialog', { name: 'Cancel this booking?' })
    await dialog.getByRole('button', { name: 'Cancel booking' }).click()
    await page.getByText('Booking cancelled').first().waitFor()
    await page.getByRole('link', { name: /LHR to LIS/ }).waitFor({ state: 'detached' })
    await shot('cancelled')
  })

  await flow('assistant', width, true, async (page, shot) => {
    await page.goto(`${base}/assistant`)
    await page.getByRole('button', { name: 'Plan a day trip to Sintra' }).click()
    await page.getByText('Hold two tickets').waitFor()
    await shot('streaming')
    await page.getByRole('button', { name: 'Book it' }).click({ timeout: 30_000 })
    await page.getByText('Booked. Pena Palace is on day 3', { exact: false }).waitFor()
    await shot('approved')
    // A second prompt, stopped while it streams. A press on the row of suggestions above the
    // composer writes it into the field, and Enter sends it.
    await page.getByRole('button', { name: 'Find dinner near the stay in Kyoto' }).click()
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: 'Stop' }).click()
    await page.getByText('Stopped before it finished.').waitFor()
    await shot('stopped')
    // The approval added the booking to the trip.
    await page.goto(`${base}/assistant`)
  })

  await flow('settings', width, true, async (page, shot) => {
    await page.goto(`${base}/settings`)
    await choose(page, 'Currency', /JPY/)
    await choose(page, 'Theme', 'Terminal')
    await page.waitForFunction(
      () => document.documentElement.getAttribute('data-system') === 'terminal',
    )
    await page.getByRole('radio', { name: 'Dark' }).click()
    await shot('terminal-dark')
    await choose(page, 'Theme', 'Pastel')
    await page.waitForFunction(
      () => document.documentElement.getAttribute('data-system') === 'pastel',
    )
    await page.getByRole('radio', { name: 'Light' }).click()
    await shot('pastel-light')
    await page.getByRole('button', { name: 'Sign out' }).click()
    const dialog = page.getByRole('alertdialog', { name: 'Sign out of Outbound?' })
    await dialog.getByRole('button', { name: 'Sign out' }).click()
    await heading(page, 'Sign in to Outbound')
  })

  // Every screen in the longest currency, measured: no figure breaks across lines or is cut off.
  for (const system of ['plain', 'pop', 'terminal']) {
    await flow(
      `yen-${system}`,
      width,
      true,
      async (page, shot) => {
        await page.goto(`${base}/settings`)
        await choose(page, 'Currency', /JPY/)
        const broken = []
        for (const [name, path, signedIn] of SCREENS) {
          if (!signedIn) continue
          // The store is in memory, so the next screen opens by the History API, not by a load.
          await page.evaluate((to) => {
            window.history.pushState(null, '', to)
            window.dispatchEvent(new window.PopStateEvent('popstate'))
          }, path)
          await page.waitForTimeout(name === 'trips' ? 1500 : 700)
          await page.screenshot({
            path: join(out, `yen-${system}-${width}-${name}.png`),
            fullPage: true,
          })
          for (const fault of await measure(page)) {
            report.layout.push({ label: `yen-${system}-${width}-${name}`, ...fault })
            broken.push(`${name}: ${fault.kind} ${fault.element}`)
          }
        }
        if (broken.length > 0) throw new Error(`layout faults in yen: ${broken.join('; ')}`)
        await shot('last')
      },
      { system },
    )
  }
}

await browser.close()
writeFileSync(join(out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`)

const failed = report.flows.filter((entry) => !entry.passed)
const kinds = Object.entries(Object.groupBy(report.layout, (fault) => fault.kind)).map(
  ([kind, faults]) => `  ${kind}: ${faults.length}`,
)
const lines = [
  `${report.screens.length} screens, ${report.flows.length} flows`,
  `flows failed: ${failed.length}`,
  ...failed.map((entry) => `  ${entry.name} at ${entry.width}: ${entry.failure}`),
  `console messages: ${report.console.length}`,
  `axe violations: ${report.axe.length}`,
  `colour contrast, by pairing: ${report.contrast.length}`,
  `layout faults: ${report.layout.length}`,
  ...kinds,
]
process.stdout.write(`${lines.join('\n')}\n`)
process.exitCode =
  failed.length + report.console.length + report.axe.length + report.layout.length > 0 ? 1 : 0
