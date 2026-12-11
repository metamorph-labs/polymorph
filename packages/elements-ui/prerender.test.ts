import { resolve } from 'node:path'

import { parseFragment, serialize, type DefaultTreeAdapterTypes as Tree } from 'parse5'
import { createServer } from 'vite'
import solid from 'vite-plugin-solid'
import { afterAll, describe, expect, it } from 'vitest'

import { LAW_SERVER } from '@polymorph/conformance/server-render'

import { reachThroughPlugin } from './reach-through'
import type { PrerenderEntry, PrerenderOptions } from './src/prerender/types'

/**
 * The prerenderer (`src/prerender/`, which `polymorph prerender` runs) over
 * small pages: what it writes for each element, what it leaves as the page
 * wrote it and why, the faults it reports, and that a second run gives the
 * same page.
 *
 * It loads the source as the prerender build compiles it
 * (`vite.build.config.ts`, `--mode prerender`): Solid's server build, the
 * recipes through the reach-through transform, and `@polymorph/elements`
 * resolved to the stand-in whose `define` records each element. It is at the
 * package root, in the `logic` project, because it starts its own Vite
 * server. What a browser does with the markup is the static-page check's
 * (`scripts/gate-no-build.mjs`).
 */

const PACKAGE = import.meta.dirname

const server = await createServer({
  ...LAW_SERVER,
  root: PACKAGE,
  cacheDir: resolve(PACKAGE, 'node_modules/.cache/prerender'),
  plugins: [reachThroughPlugin(), solid({ ssr: true, hot: false, solid: { hydratable: false } })],
  resolve: {
    dedupe: ['solid-js'],
    alias: [
      {
        find: /^@polymorph\/elements$/,
        replacement: resolve(PACKAGE, 'src/prerender/foundation.ts'),
      },
    ],
  },
  ssr: { noExternal: [/^@polymorph\//] },
})
afterAll(() => server.close())

const { prerender } = (await server.ssrLoadModule('/src/prerender/index.ts')) as {
  prerender: (html: string, options?: PrerenderOptions) => Promise<string>
}

/** A page prerendered, with its report. */
async function run(html: string): Promise<{ out: string; report: PrerenderEntry[] }> {
  const report: PrerenderEntry[] = []
  const out = await prerender(html, { report: (entry) => report.push(entry) })
  return { out, report }
}

/** The markup a prerendered element holds, without the attributes that keep what the page wrote. */
const rendering = (out: string): string => out.replace(/ data-poly-authored="[^"]*"/g, '')

/** Every element of markup as a browser parses it, in document order. */
function* fragmentElements(html: string): Generator<Tree.Element> {
  function* walk(nodes: readonly Tree.ChildNode[]): Generator<Tree.Element> {
    for (const node of nodes) {
      if (!('tagName' in node)) continue
      yield node
      yield* walk(node.childNodes)
    }
  }
  yield* walk(parseFragment(html).childNodes)
}

/** The children the page wrote, as a prerendered element's attribute holds them. */
function authored(out: string, tag: string): string {
  const fragment = parseFragment(out)
  const element = fragment.childNodes.find((node) => 'tagName' in node && node.tagName === tag)
  if (element === undefined || !('attrs' in element)) throw new Error(`no <${tag}>`)
  return element.attrs.find((attribute) => attribute.name === 'data-poly-authored')?.value ?? ''
}

describe('the prerenderer', () => {
  it('renders an element and the elements in its slots, and keeps what the page wrote', async () => {
    const page = `<poly-card>
  <poly-stack gap="3">
    <poly-heading level="2">Plan</poly-heading>
    <poly-button variant="solid" label="Save"></poly-button>
  </poly-stack>
</poly-card>`
    const { out, report } = await run(page)
    expect(report).toEqual([{ kind: 'prerendered', tag: 'poly-card', line: 1 }])
    expect(out).toMatch(/^<poly-card data-poly-prerendered data-poly-authored="/)
    // A comment marks the children as the member's rendering, for a morph that brings them again.
    expect(out).toMatch(/^<poly-card [^>]*><!--poly-rendering--><div /)
    const drawn = rendering(out)
    expect(drawn).toContain('data-member="card"')
    expect(drawn).toContain('data-member="stack"')
    expect(drawn).toMatch(/<h2 [^>]*data-member="heading"[^>]*>Plan<\/h2>/)
    expect(drawn).toMatch(/<button [^>]*data-variant="solid"/)
    expect(drawn).toContain('Save')
    // An element in a slot renders in the element's place; the element is back once it renders.
    expect(drawn).not.toContain('<poly-button')
    expect(drawn).not.toContain('data-hk')
    expect(authored(out, 'poly-card')).toBe(serialize(parseFragment(page).childNodes[0] as never))
  })

  it('gives a field the id its label names, and each element on the page ids of its own', async () => {
    const page = `<poly-stack gap="3">
  <poly-form-field label="Name"><poly-input placeholder="Ada"></poly-input></poly-form-field>
  <poly-form-field label="Email"><poly-input type="email"></poly-input></poly-form-field>
</poly-stack>
<poly-form-field label="City"><poly-input></poly-input></poly-form-field>`
    const { out } = await run(page)
    const drawn = rendering(out)
    const labels = [...drawn.matchAll(/<label [^>]*for="([^"]+)"[^>]*>(\w+)<\/label>/g)]
    expect(labels.map(([, , text]) => text)).toEqual(['Name', 'Email', 'City'])
    for (const [, id] of labels) expect(drawn).toMatch(new RegExp(`<input [^>]*id="${id}"`))
    const ids = [...drawn.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('gives fragments prerendered apart ids of their own, and the ids a caller starts', async () => {
    const field = (label: string) =>
      `<poly-form-field label="${label}"><poly-input></poly-input></poly-form-field>`
    const ids = (out: string) =>
      [...fragmentElements(out)].flatMap(({ attrs }) =>
        attrs.filter(({ name }) => name === 'id').map(({ value }) => value),
      )
    const name = ids((await run(field('Name'))).out)
    const email = ids((await run(field('Email'))).out)
    expect(name.length).toBeGreaterThan(0)
    expect(email.filter((id) => name.includes(id))).toEqual([])
    // The same fragment placed twice in a page takes a prefix the server gives each.
    const first = await prerender(field('Name'), { idPrefix: 'order-7-' })
    const second = await prerender(field('Name'), { idPrefix: 'order-8-' })
    expect(ids(first).every((id) => id.startsWith('order-7-'))).toBe(true)
    expect(ids(second).filter((id) => ids(first).includes(id))).toEqual([])
    expect(await prerender(first, { idPrefix: 'order-7-' })).toBe(first)
    await expect(prerender(field('Name'), { idPrefix: 'two words' })).rejects.toThrow(/idPrefix/)
  })

  it('renders a structural part’s root in its place, with the attributes it copies to it', async () => {
    const { out } = await run(`<poly-list label="Recent">
  <poly-list-item title="Invoices" data-testid="first"></poly-list-item>
  <poly-list-item title="Receipts" class="mine"></poly-list-item>
</poly-list>`)
    const drawn = rendering(out)
    expect(drawn).toMatch(/<li [^>]*data-testid="first"/)
    // `class` is the part's own, which its root never takes.
    expect(drawn).not.toContain('mine')
    expect(drawn).toContain('Invoices')
    expect(drawn).toContain('Receipts')
    expect(drawn).not.toContain('poly-part')
  })

  it('writes text a page escaped as text, wherever its member draws it', async () => {
    // A string the page's server escaped, in a prop its member writes into an attribute, holding
    // the comment the prerenderer once marked a part's root with and the markup after it.
    const text = '<!--poly-part:0--><x> <img src="x" onerror="alert(1)"> & <!--poly-part:1-->'
    const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
    const { out } = await run(`<poly-stack gap="3">
  <poly-input aria-label="Search" placeholder="${escaped}"></poly-input>
  <poly-list label="Recent">
    <poly-list-item title="Invoices" data-testid="first"></poly-list-item>
    <poly-list-item title="Receipts" data-note='a"b <c> &amp; d'></poly-list-item>
  </poly-list>
</poly-stack>`)
    const elements = [...fragmentElements(out)]
    expect(
      elements.filter((element) => element.tagName === 'img' || element.tagName === 'x'),
    ).toEqual([])
    const input = elements.find((element) => element.tagName === 'input')
    expect(input?.attrs.find((attribute) => attribute.name === 'placeholder')?.value).toBe(text)
    // The attributes a part copies to its root keep their quotes, brackets and ampersands.
    const items = elements.filter((element) => element.tagName === 'li')
    expect(
      items.map((item) => item.attrs.find(({ name }) => name === 'data-testid')?.value),
    ).toEqual(['first', undefined])
    expect(items[1]?.attrs.find(({ name }) => name === 'data-note')?.value).toBe('a"b <c> & d')
  })

  it('writes no bracket inside the attributes of a start tag it writes', async () => {
    const { out } = await run(
      `<poly-card data-note="1 < 2 > 0"><poly-badge title='"x" <y>'>One</poly-badge></poly-card>`,
    )
    const start = out.slice(0, out.indexOf('>') + 1)
    expect(start).toMatch(/^<poly-card [^<]*data-poly-authored="[^"<]*"[^<]*>$/)
    expect(start).toContain('data-note="1 &lt; 2 &gt; 0"')
    const card = [...fragmentElements(out)][0]
    expect(card?.attrs.find(({ name }) => name === 'data-note')?.value).toBe('1 < 2 > 0')
  })

  it('renders the tab a set of tabs opens on, inside the tabs', async () => {
    const { out } =
      await run(`<poly-tabs tabs='[{"value":"open","label":"Open"},{"value":"solved","label":"Solved"}]'>
  <poly-tabs-content value="open"><p>Waiting on a reply.</p></poly-tabs-content>
  <poly-tabs-content value="solved"><p>Closed this month.</p></poly-tabs-content>
</poly-tabs>`)
    const drawn = rendering(out)
    expect(drawn).toContain('role="tablist"')
    expect(drawn).toContain('Waiting on a reply.')
    expect(drawn).not.toContain('Closed this month.')
  })

  it('keeps the attributes a member takes off its element beside the rendering', async () => {
    const { out } = await run('<poly-input aria-label="Search" id="q"></poly-input>')
    const host = /^<poly-input[^>]*>/.exec(out)?.[0] ?? ''
    expect(host).not.toMatch(/ (aria-label|id)=/)
    expect(host).toContain('data-poly-held-aria-label="Search"')
    expect(host).toContain('data-poly-held-id="q"')
    expect(rendering(out)).toMatch(
      /<input [^>]*id="q"[^>]*aria-label="Search"|<input [^>]*aria-label="Search"[^>]*id="q"/,
    )
  })

  it('keeps a tag around an element in a slot whose own attributes draw it', async () => {
    const { out } = await run(
      '<poly-card><poly-badge hidden>Draft</poly-badge><poly-badge>Open</poly-badge></poly-card>',
    )
    const drawn = rendering(out)
    expect(drawn).toMatch(/<poly-badge hidden data-poly-prerendered><span [^>]*>Draft/)
    expect(drawn).not.toMatch(/<poly-badge data-poly-prerendered>/)
  })

  it('leaves what renders in the browser alone, and says why', async () => {
    const page = `<poly-dialog title="Hello">Body</poly-dialog>
<poly-table-row></poly-table-row>
<poly-alert></poly-alert>
<poly-screen></poly-screen>`
    const { out, report } = await run(page)
    expect(out).toBe(page)
    expect(report.map((entry) => [entry.kind, 'tag' in entry ? entry.tag : ''])).toEqual([
      ['left', 'poly-dialog'],
      ['left', 'poly-table-row'],
      ['left', 'poly-alert'],
      ['left', 'poly-screen'],
    ])
    expect(report[1]).toMatchObject({ reason: expect.stringContaining('<poly-table>') })
  })

  it('reports a tag no element holds and an attribute its prop cannot read, and leaves both', async () => {
    const page = `<poly-nope></poly-nope>
<poly-progress value="abc"></poly-progress>
<poly-card><poly-also-nope></poly-also-nope></poly-card>`
    const { out, report } = await run(page)
    expect(out).toBe(page)
    expect(report).toEqual([
      { kind: 'fault', tag: 'poly-nope', line: 1, message: expect.stringContaining('<poly-nope>') },
      {
        kind: 'fault',
        tag: 'poly-progress',
        line: 2,
        message: expect.stringContaining('<poly-progress value>'),
      },
      {
        kind: 'fault',
        tag: 'poly-card',
        line: 3,
        message: expect.stringContaining('<poly-also-nope>'),
      },
    ])
  })

  it('leaves the rest of a document as it was, and says what it lacks to paint themed', async () => {
    const head =
      '<!doctype html>\n<html lang="en">\n  <head>\n    <title>T</title>\n  </head>\n  <body>\n    '
    const tail = '\n    <p>After &amp; more</p>\n  </body>\n</html>\n'
    const { out, report } = await run(`${head}<poly-button label="Go"></poly-button>${tail}`)
    expect(out.startsWith(head)).toBe(true)
    expect(out.endsWith(tail)).toBe(true)
    const warnings = report
      .filter((entry) => entry.kind === 'warning')
      .map((entry) => entry.message)
    expect(warnings).toEqual([
      expect.stringContaining('polymorph.css'),
      expect.stringContaining('theme sheet'),
      expect.stringContaining('prepaint.js'),
    ])
    const themed = await run(
      `<!doctype html><html><head><script src="polymorph/prepaint.js"></script>` +
        `<link rel="stylesheet" href="polymorph/polymorph.css"><link rel="stylesheet" href="theme.css">` +
        `</head><body><poly-button label="Go"></poly-button></body></html>`,
    )
    expect(themed.report.filter((entry) => entry.kind === 'warning')).toEqual([])
  })

  it('writes the same page when it prerenders a prerendered page', async () => {
    const page = `<!doctype html><html><head></head><body>
<poly-card>
  <poly-stack gap="3">
    <poly-form-field label="Name"><poly-input aria-describedby="hint"></poly-input></poly-form-field>
    <poly-list><poly-list-item title="One" data-x="1"></poly-list-item></poly-list>
    <poly-badge hidden>Draft</poly-badge>
    <poly-accordion keep-mounted items='[{"value":"a","label":"First","content":"One &amp; two"}]'></poly-accordion>
  </poly-stack>
</poly-card>
<poly-input aria-label="Search"></poly-input>
<poly-dialog>Kept</poly-dialog>
</body></html>`
    const once = await run(page)
    const twice = await run(once.out)
    expect(twice.out).toBe(once.out)
    expect(twice.report).toEqual(once.report)
  })
})
