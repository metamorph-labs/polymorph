import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { buildRegistry, type Registry } from '@polymorph/registry'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { isLocalAddress } from './render'
import {
  browserAdvice,
  checkoutBrowserSetup,
  renderScreen,
  ScreenUnavailableError,
  type RenderScreenAnswer,
  type RenderScreenArgs,
  type ToolContext,
} from './tools'

/**
 * `render_screen`, as a function.
 *
 * The tool draws in a real browser, so these tests run one: Playwright's Chromium, started by the
 * tool itself, over the page the workbench's builder builds in memory. Nothing is mocked. A
 * picture is checked as a PNG of the size its window says, and a fault by a screen written to
 * have it.
 *
 * The requests that are wrong are checked first, and none of them starts a browser. The measure
 * itself has its own file (`measure.test.ts`), with a page for each fault kind. This file checks
 * that a fault in a drawn spec reaches the answer.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = buildRegistry(ROOT)

/** What the entry point passes: the builder the workbench owns. */
const BUILDER = resolve(ROOT, 'apps/workbench/screen.build.mjs')
const context: ToolContext = { registry, root: ROOT, screenBuilder: BUILDER }

const SCRATCH = mkdtempSync(resolve(tmpdir(), 'polymorph-render-'))
afterAll(() => rmSync(SCRATCH, { recursive: true, force: true }))

/** A first call builds the page and starts a browser. */
const SLOW = 120_000

const button = (label: string) => ({ component: 'Button', props: { label } })

/** A screen with one input of each kind: data, a flag and a callback. */
const TICKETS = {
  spec: 'polymorph-screen/1',
  name: 'Tickets',
  purpose: 'A list of tickets under a title.',
  inputs: [
    { name: 'title', type: 'string' },
    { name: 'tickets', type: 'Ticket[]' },
    { name: 'columns', type: 'DataTableColumn<Ticket>[]' },
    { name: 'getRowId', type: '(ticket: Ticket) => string' },
    { name: 'onNewTicket', type: '() => void' },
  ],
  root: {
    component: 'Stack',
    props: { gap: 4, p: 4 },
    children: [
      { component: 'Text', children: [{ $: 'title' }] },
      // In a row, so the page-wide column does not stretch it (`stretched-control`).
      {
        component: 'Inline',
        children: [
          { component: 'Button', props: { label: 'New ticket', onClick: { $: 'onNewTicket' } } },
        ],
      },
      {
        component: 'DataTable',
        props: {
          label: 'Tickets',
          data: { $: 'tickets' },
          columns: { $: 'columns' },
          getRowId: { $: 'getRowId' },
          emptyState: { $object: { title: 'No tickets yet' } },
        },
      },
    ],
  },
}

const DATA = {
  title: 'Open tickets',
  tickets: [
    { id: 'T-1042', subject: 'Webhook retries stop after the first 5xx' },
    { id: 'T-1041', subject: 'Invoice PDF shows the wrong billing period' },
  ],
  columns: [
    { key: 'id', header: 'Ticket' },
    { key: 'subject', header: 'Subject' },
  ],
}

/** A row of actions told not to wrap: wider than a phone, and well inside a desktop. */
const WIDE = {
  spec: 'polymorph-screen/1',
  name: 'WideRow',
  purpose: 'A row of actions that does not wrap.',
  inputs: [],
  root: {
    component: 'Inline',
    props: { gap: 2, p: 4, wrap: false },
    children: [
      'Export as spreadsheet',
      'Duplicate workspace',
      'Archive every ticket',
      'Invite a teammate',
    ].map(button),
  },
}

/** A document of the catalogue's, as the project would hold its own copy. */
const designDocument = (path: string): Record<string, unknown> =>
  JSON.parse(readFileSync(resolve(ROOT, path), 'utf8')) as Record<string, unknown>

/**
 * A system and palette of the project's own: `plain` and `amethyst` under names the catalogue
 * does not ship, so drawn in them they are the same pictures as the shipped pairing.
 */
const OWN_SYSTEM: Record<string, unknown> = {
  ...designDocument('design/systems/plain.json'),
  name: 'ledgerly',
  defaultPalette: 'ledgerly-violet',
}
const OWN_PALETTE = { ...designDocument('design/palettes/amethyst.json'), name: 'ledgerly-violet' }

const render = (spec: unknown, args: Partial<RenderScreenArgs> = {}, tools = context) =>
  renderScreen(tools, { spec: JSON.stringify(spec), system: 'plain', ...args })

/** The width and height a PNG declares, read from its header. */
function sizeOf(png: Buffer): { width: number; height: number } {
  expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) }
}

const viewsOf = (answer: RenderScreenAnswer) => answer.states?.flatMap((state) => state.views) ?? []

describe('a request that cannot be drawn', () => {
  it('refuses text that is not JSON', async () => {
    const { answer, images } = await renderScreen(context, { spec: '{ not json', system: 'plain' })

    expect(answer.ok).toBe(false)
    expect(answer.fatal).toContain('the spec is not JSON')
    expect(images).toEqual([])
  })

  it('answers an unlawful spec with its faults, as `validate` does, and draws nothing', async () => {
    const { answer, images } = await render({
      ...WIDE,
      root: { component: 'Buton', props: { label: 'Save' } },
    })

    expect(answer.ok).toBe(false)
    expect(answer.fatal).toContain('not lawful')
    expect(answer.specFaults?.length).toBeGreaterThan(0)
    expect(JSON.stringify(answer.specFaults)).toContain('Buton')
    expect(answer.states).toBeUndefined()
    expect(images).toEqual([])
  })

  it('refuses a native spec, whose members a browser does not draw', async () => {
    const { answer } = await render({ ...WIDE, platform: 'ios' })

    expect(answer.ok).toBe(false)
    expect(answer.fatal).toContain('`ios`')
    expect(answer.fatal).toContain('web screens')
  })

  it('names the systems when the system is not one', async () => {
    const { answer } = await render(WIDE, { system: 'brutalist' })

    expect(answer.fatal).toContain('no shipped system is called `brutalist`')
    for (const system of registry.theme.systems)
      expect(answer.fatal).toContain(`\`${system.name}\``)
  })

  it('names the palettes when the palette is not one', async () => {
    const { answer } = await render(WIDE, { palette: 'mauve' })

    expect(answer.fatal).toContain('no shipped palette is called `mauve`')
    expect(answer.fatal).toContain('`neutral`')
  })

  it('asks for the palette of the project’s own system when it is not a shipped one', async () => {
    const { answer, images } = await render(WIDE, { system: OWN_SYSTEM })

    expect(answer.fatal).toContain(
      'the system’s palette `ledgerly-violet` is not a shipped one, so pass it as `palette`',
    )
    expect(images).toEqual([])
  })

  it('refuses a theme of the project’s own that the theme’s laws refuse, and names the law', async () => {
    const { answer, images } = await render(WIDE, {
      system: OWN_SYSTEM,
      palette: { ...OWN_PALETTE, neutralTint: 9 },
    })

    expect(answer.fatal).toContain('the theme is not lawful, so nothing was drawn: schema: ')
    expect(answer.fatal).toContain('neutralTint')
    expect(images).toEqual([])
  })

  it('refuses data for an input the spec does not declare, so no key is dropped unseen', async () => {
    const { answer, images } = await render(TICKETS, { data: { ...DATA, ticket: [] } })

    expect(answer.ok).toBe(false)
    expect(answer.fatal).toContain('`data.ticket` names no input the spec declares')
    expect(answer.fatal).toContain('`title`, `tickets`, `columns`')
    expect(images).toEqual([])
  })

  it('refuses a value for a callback, in `data` or in `empty`', async () => {
    const { answer } = await render(TICKETS, { data: DATA, empty: { onNewTicket: 'noop' } })

    expect(answer.fatal).toContain('`empty.onNewTicket` is a callback')
    expect(answer.fatal).toContain('stubs every callback')
  })

  it('says a spec with no data inputs takes none', async () => {
    const { answer } = await render(WIDE, { data: { title: 'x' } })

    expect(answer.fatal).toContain('The inputs that take data are none.')
  })
})

describe('a server that cannot draw', () => {
  it('says so when it was started without the page’s builder', async () => {
    const drawing = render(WIDE, {}, { registry, root: ROOT })

    await expect(drawing).rejects.toBeInstanceOf(ScreenUnavailableError)
    await expect(drawing).rejects.toThrow('bin/polymorph-mcp.js')
  })

  it('reports why the build failed, in the builder’s own words', async () => {
    const failing = resolve(SCRATCH, 'failing.mjs')
    writeFileSync(
      failing,
      "process.send({ error: 'screen.html is missing' }, () => process.exit(1))\n",
    )
    const drawing = render(WIDE, {}, { ...context, screenBuilder: failing })

    await expect(drawing).rejects.toBeInstanceOf(ScreenUnavailableError)
    await expect(drawing).rejects.toThrow('screen.html is missing')
  })

  it('reports a builder that stops without an answer, with what it printed', async () => {
    const silent = resolve(SCRATCH, 'silent.mjs')
    writeFileSync(silent, "process.stderr.write('no bundler here\\n')\nprocess.exit(3)\n")
    const drawing = render(WIDE, {}, { ...context, screenBuilder: silent })

    await expect(drawing).rejects.toThrow('no bundler here')
  })

  it('reports a builder that is not there, and tries again on the next call', async () => {
    const absent = resolve(SCRATCH, 'absent.mjs')
    const tools = { ...context, screenBuilder: absent }

    await expect(render(WIDE, {}, tools)).rejects.toBeInstanceOf(ScreenUnavailableError)

    // The failed build was not kept: the same path, once it holds a builder, is run again.
    writeFileSync(absent, "process.send({ error: 'second attempt' }, () => process.exit(1))\n")
    await expect(render(WIDE, {}, tools)).rejects.toThrow('second attempt')
  })

  it(
    'reports a page that throws while it loads, with the page’s own error',
    async () => {
      const broken = resolve(SCRATCH, 'broken.mjs')
      const page = '<!doctype html><script>throw new Error("the page is broken")</script>'
      writeFileSync(
        broken,
        `process.send({ files: [{ name: 'screen.html', body: ${JSON.stringify(page)} }] }, ` +
          '() => process.exit(0))\n',
      )
      const drawing = render(WIDE, {}, { ...context, screenBuilder: broken })

      await expect(drawing).rejects.toBeInstanceOf(ScreenUnavailableError)
      await expect(drawing).rejects.toThrow('the page is broken')
    },
    SLOW,
  )

  it('reads a page built ahead of time, and builds nothing', async () => {
    // The published tools ship the page and name its directory. One with no `screen.html` is
    // refused before a browser starts.
    const empty = resolve(SCRATCH, 'no-page')
    mkdirSync(empty, { recursive: true })
    const missing = render(WIDE, {}, { registry, root: ROOT, screenPage: empty })
    await expect(missing).rejects.toBeInstanceOf(ScreenUnavailableError)
    await expect(missing).rejects.toThrow('holds no screen.html')

    const absent = render(WIDE, {}, { registry, root: ROOT, screenPage: resolve(SCRATCH, 'none') })
    await expect(absent).rejects.toBeInstanceOf(ScreenUnavailableError)
  })

  it(
    'serves the files of a page built ahead of time to the browser',
    async () => {
      const shipped = resolve(SCRATCH, 'shipped')
      mkdirSync(shipped, { recursive: true })
      writeFileSync(
        resolve(shipped, 'screen.html'),
        '<!doctype html><script>throw new Error("the shipped page loaded")</script>',
      )
      const drawing = render(WIDE, {}, { registry, root: ROOT, screenPage: shipped })

      await expect(drawing).rejects.toThrow('the shipped page loaded')
    },
    SLOW,
  )

  it('gives the advice its entry point names', () => {
    const setup = { playwright: 'Install the tools again.', chromium: 'Run the download.' }
    const browser = new Error("browserType.launch: Executable doesn't exist at /cache/chromium")
    const module = Object.assign(new Error("Cannot find package 'playwright'"), {
      code: 'ERR_MODULE_NOT_FOUND',
    })

    expect(browserAdvice(browser, setup)).toBe(
      'render_screen needs a Chromium that Playwright has not downloaded. Run the download. ' +
        'Every other tool works without it.',
    )
    expect(browserAdvice(module, setup)).toBe(
      'render_screen needs Playwright, an optional dependency that is not installed. Install ' +
        'the tools again. Every other tool works without it.',
    )
  })

  it('turns a missing browser into the command that installs it', () => {
    const missing = new Error(
      "browserType.launch: Executable doesn't exist at /cache/chromium/headless_shell\n" +
        'Please run the following command to download new browsers: npx playwright install',
    )

    const advice = browserAdvice(missing, checkoutBrowserSetup('/checkout'))
    expect(advice).toContain('pnpm exec playwright install chromium')
    expect(advice).toContain('/checkout')
    expect(advice).toContain('Every other tool works without it')
  })

  it('turns a missing Playwright into the install that brings it', () => {
    const missing = Object.assign(new Error("Cannot find package 'playwright' imported from x"), {
      code: 'ERR_MODULE_NOT_FOUND',
    })

    const advice = browserAdvice(missing, checkoutBrowserSetup('/checkout'))
    expect(advice).toContain('optional dependency')
    expect(advice).toContain('`pnpm install`')
    expect(advice).toContain('pnpm exec playwright install chromium')
  })

  it('leaves any other failure to be reported as it is', () => {
    expect(
      browserAdvice(new Error('Target page crashed'), checkoutBrowserSetup('/checkout')),
    ).toBeNull()
    expect(browserAdvice('a string', checkoutBrowserSetup('/checkout'))).toBeNull()
  })
})

describe('a lawful spec, drawn', () => {
  it(
    'returns one picture for each width, of the window’s size, with nothing to report',
    async () => {
      const { answer, images } = await render(TICKETS, { data: DATA })

      expect(answer.fatal).toBeNull()
      expect(answer.ok, JSON.stringify(answer, null, 2)).toBe(true)
      expect(answer.pairing).toEqual({ system: 'plain', palette: 'neutral', mode: 'light' })
      expect(answer.states?.map((state) => state.state)).toEqual(['populated'])
      expect(answer.blocked).toBeUndefined()
      expect(answer.errors).toBeUndefined()

      const [phone, desktop] = viewsOf(answer)
      expect(phone).toMatchObject({
        viewport: 'phone',
        window: { width: 375, height: 812 },
        image: 1,
        faults: [],
        failed: [],
      })
      expect(desktop).toMatchObject({
        viewport: 'desktop',
        window: { width: 1440, height: 900 },
        image: 2,
        faults: [],
        failed: [],
      })

      // The phone is drawn at two device pixels a point, and the desktop at one.
      expect(images).toHaveLength(2)
      expect(sizeOf(images[0] as Buffer)).toEqual({ width: 750, height: 1624 })
      expect(sizeOf(images[1] as Buffer)).toEqual({ width: 1440, height: 900 })
    },
    SLOW,
  )

  it(
    'says how every input was filled: data, a sample from the type, or a stub',
    async () => {
      const { answer } = await render(TICKETS, {
        data: { tickets: DATA.tickets, columns: DATA.columns },
        viewports: ['desktop'],
      })

      expect(answer.states?.[0]?.inputs).toEqual([
        { name: 'title', type: 'string', from: 'sample', value: '"⟨title⟩"' },
        { name: 'tickets', type: 'Ticket[]', from: 'data' },
        { name: 'columns', type: 'DataTableColumn<Ticket>[]', from: 'data' },
        {
          name: 'getRowId',
          type: '(ticket: Ticket) => string',
          from: 'stub',
          value: 'answers the key of its first argument',
        },
        {
          name: 'onNewTicket',
          type: '() => void',
          from: 'stub',
          value: 'an action; answers nothing',
        },
      ])
      // One width was asked for, so one view and one picture come back.
      expect(viewsOf(answer).map((view) => view.viewport)).toEqual(['desktop'])
    },
    SLOW,
  )

  it(
    'draws the empty screen beside the populated one, and they are different pictures',
    async () => {
      const { answer, images } = await render(TICKETS, { data: DATA, empty: { tickets: [] } })

      expect(answer.states?.map((state) => state.state)).toEqual(['populated', 'empty'])
      expect(viewsOf(answer).map((view) => view.image)).toEqual([1, 2, 3, 4])
      expect(images).toHaveLength(4)

      const emptied = answer.states?.[1]?.inputs ?? []
      expect(emptied.find((fill) => fill.name === 'tickets')?.from).toBe('empty')
      expect(emptied.find((fill) => fill.name === 'title')?.from).toBe('data')

      // Same width and state order, so the populated and the empty phone are images 1 and 3.
      expect((images[0] as Buffer).equals(images[2] as Buffer)).toBe(false)
      expect((images[1] as Buffer).equals(images[3] as Buffer)).toBe(false)
    },
    SLOW,
  )

  it(
    'draws `empty` alone when there is no `data`, and one sampled screen when there is neither',
    async () => {
      const emptied = await render(TICKETS, { empty: { tickets: [] }, viewports: ['phone'] })
      expect(emptied.answer.states?.map((state) => state.state)).toEqual(['empty'])

      const sampled = await render(TICKETS, { viewports: ['phone'] })
      expect(sampled.answer.states?.map((state) => state.state)).toEqual(['sampled'])
      expect(sampled.answer.states?.[0]?.inputs.map((fill) => fill.from)).toEqual([
        'sample',
        'sample',
        'sample',
        'stub',
        'stub',
      ])
      expect(sampled.images).toHaveLength(1)
    },
    SLOW,
  )

  it(
    'draws under the pairing asked for, and under the system’s own palette and mode when not',
    async () => {
      const asked = await render(WIDE, {
        system: 'journal',
        palette: 'azure',
        mode: 'dark',
        viewports: ['desktop'],
      })
      expect(asked.answer.pairing).toEqual({ system: 'journal', palette: 'azure', mode: 'dark' })

      const terminal = registry.theme.systems.find((system) => system.name === 'terminal')
      const own = await render(WIDE, { system: 'terminal', viewports: ['desktop'] })
      expect(own.answer.pairing).toEqual({
        system: 'terminal',
        palette: terminal?.defaultPalette,
        mode: terminal?.defaultMode,
      })

      // A dark page and a light one are not the same bytes.
      const light = await render(WIDE, { system: 'journal', mode: 'light', viewports: ['desktop'] })
      expect((asked.images[0] as Buffer).equals(light.images[0] as Buffer)).toBe(false)
    },
    SLOW,
  )

  it(
    'draws in the project’s own system and palette, compiled from their documents',
    async () => {
      const own = await render(TICKETS, {
        system: OWN_SYSTEM,
        palette: OWN_PALETTE,
        data: DATA,
        viewports: ['desktop'],
      })
      expect(own.answer.ok, JSON.stringify(own.answer, null, 2)).toBe(true)
      expect(own.answer.pairing).toEqual({
        system: 'ledgerly',
        palette: 'ledgerly-violet',
        mode: 'light',
      })
      // `plain`'s families are the page's own, so nothing is drawn in a fallback face.
      expect(own.answer.notes).toBeUndefined()

      // The documents are the shipped pairing's under other names, so the picture is its picture.
      const shipped = await render(TICKETS, {
        system: 'plain',
        palette: 'amethyst',
        data: DATA,
        viewports: ['desktop'],
      })
      expect((own.images[0] as Buffer).equals(shipped.images[0] as Buffer)).toBe(true)

      // A family the page does not carry is named, as the fallback stack the text is drawn in.
      const unfamiliar = await render(TICKETS, {
        system: {
          ...OWN_SYSTEM,
          fonts: { ...(OWN_SYSTEM.fonts as object), body: { family: 'Atkinson Hyperlegible' } },
        },
        palette: OWN_PALETTE,
        mode: 'dark',
        data: DATA,
        viewports: ['desktop'],
      })
      expect(unfamiliar.answer.pairing?.mode).toBe('dark')
      expect(unfamiliar.answer.notes).toEqual([
        'Atkinson Hyperlegible is not a family the page carries, so its text is drawn in the ' +
          'fallback stack, and its widths can differ from the app’s.',
      ])
      // A shipped system wears an own palette.
      const worn = await render(TICKETS, {
        palette: OWN_PALETTE,
        data: DATA,
        viewports: ['desktop'],
      })
      expect(worn.answer.pairing).toEqual({
        system: 'plain',
        palette: 'ledgerly-violet',
        mode: 'light',
      })
      expect((worn.images[0] as Buffer).equals(shipped.images[0] as Buffer)).toBe(true)
    },
    SLOW,
  )
})

describe('the page’s network', () => {
  it(
    'refuses every request that is not part of the page, and lists it',
    async () => {
      // A page that asks for something outside itself, and otherwise answers as the real one does.
      const reaching = resolve(SCRATCH, 'reaching.mjs')
      const page =
        '<!doctype html><script>' +
        'fetch("https://example.com/tracking.json").catch(() => {});' +
        'window.polymorphScreen = {' +
        ' draw: async () => ({ fills: [], failures: [] }),' +
        ' measure: () => ({ faults: [], truncated: [],' +
        ' page: { width: innerWidth, height: innerHeight, scrollHeight: innerHeight } }) }' +
        '</script>'
      writeFileSync(
        reaching,
        `process.send({ files: [{ name: 'screen.html', body: ${JSON.stringify(page)} }] }, ` +
          '() => process.exit(0))\n',
      )
      const { answer, images } = await render(
        WIDE,
        { viewports: ['desktop'] },
        { ...context, screenBuilder: reaching },
      )

      expect(answer.blocked).toEqual(['https://example.com/tracking.json'])
      expect(images).toHaveLength(1)
    },
    SLOW,
  )
})

describe('a lawful spec that is a bad screen', () => {
  it(
    'reports a row that does not fit a phone, at the phone’s width and not the desktop’s',
    async () => {
      const { answer, images } = await render(WIDE)

      expect(answer.fatal).toBeNull()
      expect(answer.ok).toBe(false)

      const [phone, desktop] = viewsOf(answer)
      expect(phone?.faults.map((fault) => fault.kind)).toContain('sideways-scroll')
      expect(phone?.faults[0]?.message).toMatch(/scrolls sideways: [\d.]+px of content in a 375px/)
      expect(desktop?.faults).toEqual([])
      // The picture is still returned: the fault is shown as well as named.
      expect(images).toHaveLength(2)
    },
    SLOW,
  )

  it(
    'pictures the whole of a page taller than its window, and says how tall',
    async () => {
      const tall = {
        ...WIDE,
        root: {
          component: 'Stack',
          props: { gap: 8, p: 4 },
          children: Array.from({ length: 30 }, (_, index) => button(`Action ${index + 1}`)),
        },
      }
      const { answer, images } = await render(tall, { viewports: ['phone'] })

      const [phone] = viewsOf(answer)
      expect(phone?.pageHeight).toBeGreaterThan(812)
      expect(phone?.imageHeight).toBe(Math.min(phone?.pageHeight ?? 0, 3 * 812))
      expect(sizeOf(images[0] as Buffer).height).toBe((phone?.imageHeight ?? 0) * 2)
    },
    SLOW,
  )

  it(
    'lists an element that threw while it rendered, and still returns the picture',
    async () => {
      // A list where a line of text goes. The spec is lawful, and the data is not what it binds.
      const { answer, images } = await render(TICKETS, {
        data: { ...DATA, title: { not: 'text' } },
        viewports: ['desktop'],
      })

      const [desktop] = viewsOf(answer)
      expect(answer.ok).toBe(false)
      expect(desktop?.failed).toHaveLength(1)
      expect(desktop?.failed[0]).toMatchObject({ component: 'Text', path: '$.children[0]' })
      expect(images).toHaveLength(1)
    },
    SLOW,
  )
})

describe('a page the project’s server serves', () => {
  /** The page a project's dev server would serve: a column that stretches its one button. */
  const PAGE =
    '<!doctype html><html data-mode="light"><head><title>Keys</title><style>' +
    'body { margin: 0; font: 16px/24px sans-serif; background: rgb(255, 255, 255) }' +
    'html[data-mode="dark"] body { background: rgb(18, 18, 18); color: rgb(240, 240, 240) }' +
    'main { display: flex; flex-direction: column; gap: 16px; padding: 16px }' +
    'button { min-height: 40px }' +
    '</style></head><body><main><h1>API keys</h1>' +
    '<button data-member="button">Create key</button></main></body></html>'

  let server: Server
  let origin: string
  beforeAll(async () => {
    server = createServer((request, response) => {
      if (request.url === '/away') {
        response.writeHead(302, { location: 'https://pages.polymorph.invalid/' })
        response.end()
        return
      }
      const page = request.url === '/no-mode' ? PAGE.replace(' data-mode="light"', '') : PAGE
      response.writeHead(request.url === '/missing' ? 404 : 200, {
        'content-type': 'text/html; charset=utf-8',
      })
      response.end(page)
    })
    await new Promise<void>((listening) => server.listen(0, '127.0.0.1', listening))
    origin = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`
  })
  afterAll(() => new Promise<void>((closed) => server.close(() => closed())))

  it('takes the four local hosts and the names under .localhost, and no other', () => {
    const local = (address: string) => isLocalAddress(new URL(address))
    expect(local('http://localhost:5173/')).toBe(true)
    expect(local('http://127.0.0.1:4321/settings')).toBe(true)
    expect(local('http://[::1]:3000/')).toBe(true)
    expect(local('https://shop.localhost/')).toBe(true)
    expect(local('http://localhost.example.com/')).toBe(false)
    expect(local('http://192.168.1.20:5173/')).toBe(false)
    expect(local('https://example.com/')).toBe(false)
  })

  it('refuses another host before it starts a browser, unless the context allows any', async () => {
    const { answer } = await renderScreen(context, { url: 'https://example.com/pricing' })
    expect(answer.fatal).toBe(
      'https://example.com is not on this machine, so it was not drawn. A page is drawn from ' +
        "the project's own server: localhost, 127.0.0.1, [::1] or a name under .localhost.",
    )
  })

  it(
    'stops a page that sends the window off this machine, and draws nothing',
    async () => {
      const { answer, images } = await renderScreen(context, {
        url: `${origin}/away`,
        viewports: ['phone'],
        mode: 'light',
      })
      expect(answer.fatal).toBe(
        `${origin} sent the window to https://pages.polymorph.invalid, which is not on this ` +
          'machine, so the page was not drawn.',
      )
      expect(images).toEqual([])
    },
    SLOW,
  )

  it('refuses a request that mixes a page with a spec’s drawing', async () => {
    const both = await renderScreen(context, { url: origin, spec: JSON.stringify(WIDE) })
    expect(both.answer.fatal).toBe('pass `spec` or `url`, not both: one call draws one screen.')

    const themed = await renderScreen(context, { url: origin, system: 'plain', data: {} })
    expect(themed.answer.fatal).toBe(
      "`system`, `data` describe a spec's drawing. A page at `url` is drawn as its server " +
        'serves it, in its own theme and with its own data.',
    )

    const neither = await renderScreen(context, {})
    expect(neither.answer.fatal).toContain('pass `spec`, a screen spec, or `url`')

    const file = await renderScreen(context, { url: 'file:///etc/hosts' })
    expect(file.answer.fatal).toBe('`url` is a file: address; a page is drawn from http or https.')
  })

  it(
    'draws the page light and dark in both windows, and measures it',
    async () => {
      const { answer, images } = await renderScreen(context, { url: `${origin}/` })

      expect(answer.fatal).toBeNull()
      expect(answer.url).toBe(`${origin}/`)
      expect(answer.states?.map((state) => state.state)).toEqual(['light', 'dark'])
      expect(answer.notes).toBeUndefined()
      expect(answer.errors).toBeUndefined()
      expect(images).toHaveLength(4)
      expect(sizeOf(images[0] as Buffer)).toEqual({ width: 750, height: 1624 })
      expect(sizeOf(images[1] as Buffer)).toEqual({ width: 1440, height: 900 })

      for (const state of answer.states ?? []) {
        const [phone, desktop] = state.views
        // On a phone the column is the measure of a control; across a desktop it stretches one.
        expect(phone?.faults, state.state).toEqual([])
        expect(
          desktop?.faults.map((fault) => [fault.kind, fault.element]),
          state.state,
        ).toEqual([['stretched-control', 'Button "Create key"']])
      }
      expect(answer.ok).toBe(false)
    },
    SLOW,
  )

  it(
    'says when the page has no mode to set, and what its server answered',
    async () => {
      const plain = await renderScreen(context, {
        url: `${origin}/no-mode`,
        mode: 'dark',
        viewports: ['phone'],
      })
      expect(plain.answer.states?.map((state) => state.state)).toEqual(['dark'])
      expect(plain.answer.notes).toEqual([
        'The page has no `data-mode` on <html>, so each state is the page as it answers the ' +
          'window’s preferred colour scheme.',
      ])

      const missing = await renderScreen(context, {
        url: `${origin}/missing`,
        viewports: ['phone'],
      })
      expect(missing.answer.errors).toEqual([`${origin}/missing answered 404.`])
      expect(missing.answer.ok).toBe(false)
    },
    SLOW,
  )

  it(
    'says nothing answers where no server listens, and draws another host when allowed',
    async () => {
      const closed = createServer()
      await new Promise<void>((listening) => closed.listen(0, '127.0.0.1', listening))
      const port = (closed.address() as AddressInfo).port
      await new Promise<void>((done) => closed.close(() => done()))

      const { answer } = await renderScreen(context, { url: `http://127.0.0.1:${String(port)}/` })
      expect(answer.fatal).toBe(
        `nothing answers at http://127.0.0.1:${String(port)}. Start the project's dev server, ` +
          'then call again with the address it prints.',
      )

      // The context the command line builds for `--any-host` lets another host through to the
      // browser, which finds nothing at a name that never resolves.
      const allowed = await renderScreen(
        { ...context, anyHost: true },
        { url: 'http://pages.polymorph.invalid/', viewports: ['phone'], mode: 'light' },
      )
      expect(allowed.answer.fatal).toContain('nothing answers at http://pages.polymorph.invalid')
    },
    SLOW,
  )
})

describe('the project’s pairing, when the call names no system', () => {
  const projectWith = (files: Record<string, string>): string => {
    const project = mkdtempSync(resolve(SCRATCH, 'project-'))
    for (const [path, contents] of Object.entries(files)) {
      mkdirSync(resolve(project, path, '..'), { recursive: true })
      writeFileSync(resolve(project, path), contents)
    }
    return project
  }

  it('asks for a system when the project names none', async () => {
    const { answer } = await renderScreen(
      { ...context, project: projectWith({ 'package.json': '{}' }) },
      { spec: JSON.stringify(WIDE) },
    )
    expect(answer.fatal).toBe(
      'name the system to draw in: `system`, a shipped system by name or the project’s own ' +
        'document. The project names none, in a Vite config’s `polymorphTheme` call or in ' +
        'polymorph.json.',
    )
  })

  it(
    'draws in the documents the Vite config names, and says where it read them',
    async () => {
      const project = projectWith({
        'vite.config.ts':
          "import { polymorphTheme } from '@polymorph/engine/vite'\n" +
          'export default { plugins: [polymorphTheme({\n' +
          "  systems: ['src/theme/ledgerly.json'],\n" +
          "  palettes: ['src/theme/ledgerly-violet.json'],\n" +
          '})] }\n',
        'src/theme/ledgerly.json': JSON.stringify(OWN_SYSTEM),
        'src/theme/ledgerly-violet.json': JSON.stringify(OWN_PALETTE),
      })
      const { answer } = await renderScreen(
        { ...context, project },
        { spec: JSON.stringify(WIDE), viewports: ['phone'] },
      )
      expect(answer.fatal).toBeNull()
      expect(answer.pairing).toEqual({
        system: 'ledgerly',
        palette: 'ledgerly-violet',
        mode: 'light',
      })
      expect(answer.notes?.[0]).toBe(
        'The pairing is the project’s own, as vite.config.ts names it.',
      )
    },
    SLOW,
  )

  it(
    'draws in the shipped pairing polymorph.json records',
    async () => {
      const project = projectWith({
        'polymorph.json': JSON.stringify({
          version: '1.0.0',
          dir: 'src/polymorph',
          components: [],
          systems: ['journal'],
          palettes: ['amethyst'],
          files: {},
        }),
      })
      const { answer } = await renderScreen(
        { ...context, project },
        { spec: JSON.stringify(WIDE), viewports: ['phone'] },
      )
      expect(answer.fatal).toBeNull()
      expect(answer.pairing).toMatchObject({ system: 'journal', palette: 'amethyst' })
      expect(answer.notes).toEqual([
        'The pairing is the project’s own, as polymorph.json names it.',
      ])
    },
    SLOW,
  )
})
