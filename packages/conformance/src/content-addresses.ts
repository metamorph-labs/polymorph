import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { contentAddress } from '@polymorph/engine'
import { RICH_TEXT_FORMAT } from '@polymorph/engine/rich-text'
import { installTestTheme } from '@polymorph/engine/testing'

import { CONTENT_PROPS, type ContentProp } from './address-props'
import type { MountAdapter, Mounted, Override } from './run'

/**
 * The law for the addresses content writes (`src/address-props.ts`), which every web shell's
 * `content-addresses.test` calls with its adapter. It draws every content prop with addresses the
 * engine's rule refuses (`contentAddress`): a script, a page of data, another host written as a
 * path, a bare name, and each of them hidden by a control character or a case. No drawn element
 * carries one in an attribute that names an address, a refused source draws no link, a routed
 * one never reaches `onNavigate`, a source shows the domain its link opens, and a picture
 * Markdown draws sends no referrer.
 */

export interface ContentAddressLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

/** Addresses the rule refuses. Each names `tracker.example.net` or a script. */
export const UNHELD = [
  'javascript:alert(document.cookie)',
  'JavaScript:alert(1)',
  ' javascript:alert(1)',
  'java\tscript:alert(1)',
  '\u0001javascript:alert(1)',
  'vbscript:msgbox(1)',
  'data:text/html,<script>alert(1)</script>',
  '//tracker.example.net/p?d=reply',
  '/\\tracker.example.net/p',
  '\\\\tracker.example.net/p',
  'tracker.example.net/p',
] as const

/** An address the rule allows, whose host is not the domain its source names. */
const HELD = 'https://docs.example.org/webhooks/retries'
const DISAGREEING = 'trusted.example.com'

/** HTML's attributes that hold an address, as a member could draw them. */
const ADDRESS_ATTRIBUTES = ['href', 'src', 'action', 'formaction', 'poster', 'xlink:href', 'ping']
const LIST_ATTRIBUTES = ['srcset', 'imagesrcset']

const WAIT = 3000

const ENTRY = {
  citation: 'a refused address — the number alone, as text',
  sources: 'three sources — title, host and the passage that answered',
  cited: 'citations — [n] becomes a Citation when the reply has sources',
  unheld: 'addresses content may not hold — each link its label, each picture its text',
  pictured: 'pictures from a named host — that host’s picture is drawn',
  prose: 'prose — every mark, a hard break and a link',
  input: 'with content — marks, a link, a list and a mention',
} as const

const describeElement = (element: Element) =>
  `<${element.localName}${element.id ? `#${element.id}` : ''}>`

/** Fails when an element under `root`, or `root` itself, carries an address the rule refuses. */
function expectHeld(root: Element): void {
  for (const element of [root, ...root.querySelectorAll('*')]) {
    for (const name of ADDRESS_ATTRIBUTES) {
      const value = element.getAttribute(name)
      if (value === null) continue
      expect(contentAddress(value), `${describeElement(element)} ${name}="${value}"`).not.toBeNull()
    }
    for (const name of LIST_ATTRIBUTES) {
      const value = element.getAttribute(name)
      if (value === null) continue
      expect(value, `${describeElement(element)} ${name}`).not.toMatch(/tracker|script|data:/i)
    }
  }
}

const source = (href: string, at = 1) => ({
  title: `Source ${at}`,
  href,
  domain: 'shown.example.org',
  snippet: 'The passage that answered.',
})

const linkText = (text: string, href: string) => ({
  type: 'text',
  text,
  marks: [{ type: 'link', href }],
})

/** A stored document whose links are every unheld address, then one held link. */
const DOCUMENT = {
  format: RICH_TEXT_FORMAT,
  blocks: [
    {
      type: 'paragraph',
      content: [
        ...UNHELD.flatMap((href, at) => [
          linkText(`label ${at}`, href),
          { type: 'text', text: ' ' },
        ]),
        linkText('the guide', HELD),
      ],
    },
  ],
}

export function contentAddressLaw(law: ContentAddressLaw): void {
  const { adapter, shell } = law
  let mounted: Mounted | undefined

  const open = async (
    member: string,
    state: string,
    overrides: Readonly<Record<string, Override>> = {},
  ): Promise<HTMLElement> => {
    mounted?.unmount()
    mounted = await adapter.mount(member, { state, overrides })
    return mounted.root
  }

  /** The anchors under `root` that carry an address. */
  const links = (root: Element) => [...root.querySelectorAll<HTMLAnchorElement>('a[href]')]

  const PROBES: Record<ContentProp, () => Promise<void>> = {
    async 'Citation.source'() {
      for (const href of UNHELD) {
        const onNavigate = vi.fn()
        const root = await open('Citation', ENTRY.citation, { source: source(href), onNavigate })
        const mark = root.querySelector<HTMLElement>('[data-member="citation"]')
        expect(mark, JSON.stringify(href)).not.toBeNull()
        expect(mark?.localName, JSON.stringify(href)).not.toBe('a')
        expect(mark?.textContent?.trim()).toBe('1')
        mark?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
        expect(onNavigate, JSON.stringify(href)).not.toHaveBeenCalled()
        expectHeld(root)
      }
      // A held address whose source names another domain: the preview shows the link's host.
      const root = await open('Citation', ENTRY.citation, {
        source: { ...source(HELD), domain: DISAGREEING },
      })
      const mark = root.querySelector<HTMLAnchorElement>('a[data-member="citation"]')
      expect(mark?.getAttribute('href')).toBe(HELD)
      mark?.focus()
      await vi.waitFor(() => expect(document.body.textContent).toContain('docs.example.org'), {
        timeout: WAIT,
      })
      expect(document.body.textContent).not.toContain(DISAGREEING)
    },

    async 'SourceList.sources'() {
      const sources = [
        ...UNHELD.map((href, at) => source(href, at + 1)),
        { ...source(HELD, UNHELD.length + 1), domain: DISAGREEING },
      ]
      const root = await open('SourceList', ENTRY.sources, { sources })
      expectHeld(root)
      expect(links(root).map((link) => link.getAttribute('href'))).toEqual([HELD])
      for (const { title } of sources) expect(root.textContent).toContain(title)
      expect(root.textContent).toContain('docs.example.org')
      expect(root.textContent).not.toContain(DISAGREEING)
    },

    async 'Markdown.sources'() {
      // The reply cites two sources, so the addresses are drawn two at a time.
      for (let at = 0; at < UNHELD.length; at += 2) {
        const pair = [source(UNHELD[at] ?? '', 1), source(UNHELD[at + 1] ?? UNHELD[0], 2)]
        const root = await open('Markdown', ENTRY.cited, { sources: pair })
        expectHeld(root)
        const marks = [...root.querySelectorAll('[data-member="citation"]')]
        expect(marks, JSON.stringify(pair)).toHaveLength(2)
        for (const mark of marks) expect(mark.localName).not.toBe('a')
      }
    },

    async 'Markdown.children'() {
      const root = await open('Markdown', ENTRY.unheld)
      expectHeld(root)
      expect(links(root)).toHaveLength(0)
      expect(root.querySelector('img')).toBeNull()
      for (const words of ['script', 'page', 'host', 'name', 'A picture from another host']) {
        expect(root.textContent).toContain(words)
      }
      const pictured = await open('Markdown', ENTRY.pictured)
      const pictures = [...pictured.querySelectorAll('img')]
      expect(pictures.length).toBeGreaterThan(0)
      for (const picture of pictures) {
        expect(picture.getAttribute('referrerpolicy')).toBe('no-referrer')
      }
    },

    async 'RichTextContent.value'() {
      const root = await open('RichTextContent', ENTRY.prose, { value: DOCUMENT })
      expectHeld(root)
      expect(links(root).map((link) => link.getAttribute('href'))).toEqual([HELD])
      expect(root.textContent).toContain(`label ${UNHELD.length - 1}`)
    },

    async 'RichTextInput.defaultValue'() {
      const root = await open('RichTextInput', ENTRY.input, { defaultValue: DOCUMENT })
      await vi.waitFor(() => expect(root.textContent).toContain('the guide'), { timeout: WAIT })
      expectHeld(root)
      expect(links(root).map((link) => link.getAttribute('href'))).toEqual([HELD])
    },

    async 'RichTextInput.value'() {
      const root = await open('RichTextInput', ENTRY.input, { value: DOCUMENT })
      await vi.waitFor(() => expect(root.textContent).toContain('the guide'), { timeout: WAIT })
      expectHeld(root)
      expect(links(root).map((link) => link.getAttribute('href'))).toEqual([HELD])
    },
  }

  describe(`the addresses content writes, in ${shell}`, () => {
    beforeAll(installTestTheme)
    afterEach(() => {
      mounted?.unmount()
      mounted = undefined
    })

    it('names every address it draws with the rule', () => {
      for (const href of UNHELD) expect(contentAddress(href), JSON.stringify(href)).toBeNull()
      expect(contentAddress(HELD)).toBe(HELD)
    })

    for (const prop of CONTENT_PROPS) {
      it(`draws no address the rule refuses from ${prop}`, async () => {
        await PROBES[prop]()
      })
    }
  })
}
